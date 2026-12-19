/**
 * 攻略知识库检索核心（零依赖 BM25）
 * ---------------------------------------------------------------------------
 * 被 CLI（kb_query.mjs）与验收（kb_eval.mjs）共用；将来 agent 页走 /api/knowledge 也是同一套。
 *
 * 设计要点：
 *   · 中文 unigram + bigram（单字保证「刀」这种单字查询也能召回）
 *   · 别名归一：最长优先替换（流氓队→流氓、关妹→关银屏）
 *   · 停用词：什么/怎么/如何… 直接删，否则 BM25 会被虚词拉偏
 *   · 实体命中：查询里出现卡名 → +8（L1 直查），别名 → +6
 *     没有这一步，「关羽带什么战法」会被文本更长、关羽出现次数更多的「五虎体系」卡压过去
 *   · 类型偏好：按疑问句式给 lineu/system/hero/skill 加权
 */
import fs from 'node:fs';
import path from 'node:path';

const CARDS_PATH = (root = process.cwd()) => path.join(root, 'web/data/guides/cards.json');

export function loadKb(root = process.cwd()) {
  const p = CARDS_PATH(root);
  if (!fs.existsSync(p)) throw new Error('缺少 cards.json，先跑: npm run kb:build');
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

const CJK = /[\u4e00-\u9fa5]/;

/** 中文：单字 + 相邻二字；英文/数字：成词。 */
export function tokenize(s) {
  const out = [];
  const t = String(s).toLowerCase();
  let buf = '';
  const flush = () => {
    if (buf) {
      out.push(buf);
      buf = '';
    }
  };
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (CJK.test(ch)) {
      flush();
      out.push(ch);
      if (i + 1 < t.length && CJK.test(t[i + 1])) out.push(ch + t[i + 1]);
    } else if (/[a-z0-9]/.test(ch)) {
      buf += ch;
    } else {
      flush();
    }
  }
  flush();
  return out;
}

const STOP = ['什么', '怎么', '如何', '哪些', '哪个', '请问', '帮我', '一下', '推荐', '知道', '吗', '呢', '啊', '能不能', '可以'];

function typeBoost(q) {
  const b = { system: 0, hero: 0, lineup: 0, skill: 0, mechanic: 0, scene: 0 };
  if (/阵容|队伍|怎么组|配队|组队|主城|五队|搭配|组一队/.test(q)) {
    b.lineup += 0.8;
    b.system += 0.4;
  }
  // 「带什么 / 给谁带 / 谁带 / 携带」＝问战法携带者，问的是战法本身，
  // 战法卡要压过把该战法名当别名的 L0 机制长文（始计给谁带 / 攻其不备谁带）。
  if (/战法|技能|携带|带什么|带哪些|带啥|给谁带|谁来带|谁带|给谁/.test(q)) {
    b.skill += 0.5;
    b.hero += 0.8;
  }
  if (/体系|流氓|法刀|克制/.test(q)) b.system += 0.6;
  if (/怎么玩|定位|面板|加点|强度|厉害|好用/.test(q)) b.hero += 0.4;
  // L0 机制卡：问「为什么/规则/判定」时要压过具体将卡（机制卡文本更短，不给权重会被埋）
  if (/机制|原理|为什么|冲突|叠加|不叠加|免疫|判定|生效|优先|顺序|结算|区别|能不能|会不会|受不受|无视|洞察|解控|控制|状态|触发/.test(q)) {
    b.mechanic += 0.9;
  }
  // L3 场景卡：剧本专属规则
  if (/剧本|赛季规则|铁城|英雄纵横|八阵图|强征军|军士/.test(q)) b.scene += 0.9;
  return b;
}

export class KnowledgeBase {
  constructor(db) {
    this.db = db;
    this.cards = db.cards;
    this.N = this.cards.length;
    this.aliasIndex = db.aliasIndex ?? {};
    this.aliasKeys = Object.keys(this.aliasIndex).sort((a, b) => b.length - a.length);

    this.docTokens = this.cards.map((c) => tokenize(c.text + ' ' + c.name + ' ' + c.aliases.join(' ')));
    this.docLen = this.docTokens.map((t) => t.length);
    this.avgdl = this.docLen.reduce((a, b) => a + b, 0) / this.N;
    this.df = new Map();
    this.tf = this.docTokens.map((toks) => {
      const m = new Map();
      for (const t of toks) m.set(t, (m.get(t) ?? 0) + 1);
      for (const t of m.keys()) this.df.set(t, (this.df.get(t) ?? 0) + 1);
      return m;
    });
  }

  idf(t) {
    const d = this.df.get(t) ?? 0;
    return Math.log(1 + (this.N - d + 0.5) / (d + 0.5));
  }

  /** 别名归一（最长优先） */
  normalize(q) {
    let out = q;
    const applied = [];
    for (const a of this.aliasKeys) {
      if (!out.includes(a)) continue;
      const canon = this.aliasIndex[a];
      if (canon === a) continue;
      out = out.split(a).join(canon);
      applied.push(`${a}→${canon}`);
    }
    return { q: out, applied };
  }

  /**
   * 查询里的实体命中（L1 直查的兜底加权）
   *
   * 三档，避免「孙权跟谁搭」被 XP孙权 抢走、「嘟嘟队」找不到都督：
   *   · 卡名/别名**完整**出现在查询里，且是最长的那个实体 → 满权重（14 / 别名 8）
   *     ⚠️ 14 而不是 10：机制卡把战法名当别名（始计 / 浑水摸鱼 / 规避），
   *        其千字正文的 BM25 累计会反超只有百字的战法卡；只认卡名精确命中能压住。
   *   · 完整出现但不是最长（查询里还有更具体的实体）→ 6 / 5
   *   · 只是**更长的卡名里含有**查询实体（XP孙权 含 孙权）→ 2，算弱相关
   */
  entityBoost(q) {
    const names = new Set();
    for (const c of this.cards) {
      names.add(c.name);
      for (const a of c.aliases) names.add(a);
    }
    const S = [...names].filter((e) => e.length >= 2 && q.includes(e));
    if (!S.length) return new Map();
    const Lmax = Math.max(...S.map((e) => e.length));
    const m = new Map();
    for (const c of this.cards) {
      let s = 0;
      if (S.includes(c.name)) s = c.name.length === Lmax ? 14 : 6;
      const ah = c.aliases.filter((a) => S.includes(a));
      if (ah.length) {
        const best = Math.max(...ah.map((a) => a.length));
        s = Math.max(s, best === Lmax ? 8 : 5);
      }
      // XP孙权 / SP赵云 这类衍生卡：玩家说「孙权」时他多半指的不是 XP 版，压下去
      if (!/^(XP|SP)/.test(q) && /^(XP|SP)/.test(c.name)) s -= 3;
      if (s) m.set(c.id, s);
    }
    return m;
  }

  /**
   * @param {string} query
   * @param {{top?:number, types?:string[]}} opts
   */
  search(query, opts = {}) {
    const top = opts.top ?? 5;
    const types = opts.types ?? [];
    const { q: NQ, applied } = this.normalize(query);
    let qtext = NQ;
    for (const w of STOP) qtext = qtext.split(w).join('');
    const qTokens = tokenize(qtext);
    const tb = typeBoost(NQ);
    const eb = this.entityBoost(NQ);

    const K1 = 1.5;
    const B = 0.75;
    const scored = [];
    for (let i = 0; i < this.N; i++) {
      const c = this.cards[i];
      if (types.length && !types.includes(c.type)) continue;
      let s = eb.get(c.id) ?? 0;
      const seen = new Set();
      for (const t of qTokens) {
        if (seen.has(t)) continue;
        seen.add(t);
        const f = this.tf[i].get(t) ?? 0;
        if (!f) continue;
        const dl = this.docLen[i];
        s += (this.idf(t) * (f * (K1 + 1))) / (f + K1 * (1 - B + (B * dl) / this.avgdl));
      }
      if (s <= 0) continue;
      s += tb[c.type] ?? 0;
      scored.push({ card: c, score: s });
    }
    scored.sort((a, b) => b.score - a.score);
    return {
      query,
      normalized: NQ,
      aliasApplied: applied,
      total: this.N,
      matched: scored.length,
      hits: scored.slice(0, top).map(({ card, score }) => ({ card, score: Number(score.toFixed(3)) })),
    };
  }

  /** 精确实取：给 L1 直查用（问「关羽」就只要关羽那张卡） */
  get(idOrName) {
    return (
      this.cards.find((c) => c.id === idOrName) ??
      this.cards.find((c) => c.name === idOrName) ??
      this.cards.find((c) => c.aliases.includes(idOrName)) ??
      null
    );
  }
}
