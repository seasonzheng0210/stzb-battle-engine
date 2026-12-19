/**
 * 干净块抽取（2026-12-13）—— 从攻略原文直接产出「可入库的候选队」
 * ---------------------------------------------------------------------------
 * 起因：语料里的 `gt-` 队（约 431 支）来自 `_out_cbg/guide_reg/*.json`，
 * 而那些文件是 **LLM 解析代理**的产物：它把一篇攻略里所有槽位**平铺**成一个数组，
 * **丢掉了「哪三格是一套阵容」的边界**，战法也常被脑补/漏标。后果：
 *   · 42 支「跨段落拼队」坏数据（玩家组不出来）
 *   · 38 个站位（pos）为空 —— 站位未知就没法落盘
 *   · 31.4% 的战法带脏标注（`(自带)`/`(替代)`/「另一格建议」混在 priority 里）
 *
 * 本模块的路线不同：**不经过 LLM**，用**纯规则**从原文切块（`guideBlocks.ts`），
 * 再做归一 + 清洗 + 硬闸，得到结构自洽、每条可回溯到原文片段的候选队。
 * 三条数据质量由此从「LLM 说了算」变成「规则说了算」。
 *
 * 硬闸（任一不满足即丢弃，不猜）：
 *   · 三格齐全 + **站位齐全**（大营/中军/前锋各一）—— 站位缺失无法落盘
 *   · 三将**互不相同**且都能归一到**唯一 heroId**
 *   · 组合名（`颜良文丑`/`荀彧＆荀攸`）直接拒绝 —— 一格里塞多将
 *   · 每格**至少 1 本**战法，且战法名都在 `skills.ts` 注册表内
 *   · 队内**无重复战法**（同一本被两格同时要求 = 玩家组不出来）
 *   · 总统率 ≤ 10C
 */

import fs from 'node:fs';
import path from 'node:path';
import { parseTeamBlocks, type TeamBlock } from './guideBlocks';
import { resolveHero } from './heroResolve';
import { checkTeamSanity } from './dataSanity';

export interface CleanSlot {
  pos: string;
  heroId: string;
  heroName: string;
  /** 主战法链（顺序敏感 = 配法的一部分） */
  priority: string[];
  /** 备选替换：from=被替代战法，to=替代战法 */
  alternatives: Array<{ from: string; to: string[] }>;
  /**
   * 注册表外的战法名 —— 通常是**武将自带战法**（如李儒自带「逆反毒杀」），
   * 自带战法不进 priority（不是配的），但要留痕，否则看起来像数据丢了。
   */
  builtin: string[];
  /** 原文该格整行（留证） */
  raw: string;
}

export interface CleanTeam {
  /** 三将 heroId（按 pos 排序：大营/中军/前锋） */
  heroIds: string[];
  heroNames: string[];
  slots: CleanSlot[];
  source: { title: string; url: string; site: string; articleId: string };
  /** 块在原文中的偏移（可回溯） */
  blockStart: number;
  blockEnd: number;
  /** 块原文片段 */
  evidence: string;
  /** 块前一行（小标题） */
  heading: string;
}

/** 战法名 → 注册表（只认真战法，不认「携带战法」「主战法」这类说明词） */
let SKILL_SET: Set<string> | null = null;
function skillSet(): Set<string> {
  if (SKILL_SET) return SKILL_SET;
  const src = fs.readFileSync(path.resolve(process.cwd(), 'src/data/skills.ts'), 'utf8');
  SKILL_SET = new Set([...src.matchAll(/name:\s*'([^']+)'/g)].map((m) => m[1]));
  return SKILL_SET;
}

/** 战法原文里的说明词（不是战法名） */
const SKILL_NOISE = new Set([
  '携带战法', '主战法', '战法', '自带', '辅助', '备选', '参考', '推荐', '配置',
  '学习', '特性', '加点', '全加攻击', '全加谋略', '全加防御', '全加统率',
  '全堆攻击', '全堆谋略', '全堆防御', '全堆统率', '兵种', '宝物', '特技',
  '学习战法', '核心战法', '主要战法', '副战法',
]);

/** 前缀噪声（同 heroResolve 的口径，这里独立一份避免耦合正式模块） */
const SKILL_PREFIX_NOISE = ['学习', '携带', '主战法', '搭配', '推荐'];

/**
 * 清洗一格的战法列表 → { priority, alternatives }
 *
 * 语义规则（与 `_apply_same_team.mts` 的实现一致，但此处独立以免依赖一次性脚本）：
 *   · `X(自带)`            → 丢弃（武将天生自带，不是配的战法）
 *   · `X(替代)`            → alternatives，from 推断为同格最后一个主战法
 *   · `X(YY替代)`          → alternatives，from=YY（明确标注）
 *   · `X(另一格建议)`      → 丢弃（属于另一格）
 *   · `X(典藏)`            → 主战法（典藏是主战法变体）
 *   · `X 或 Y（注释）`      → X 主战法，Y 进 alternatives
 *   · `（纯注释，无战法名）` → 丢弃
 *   · 不在 skills 注册表里的词 → 丢弃（说明词，不是战法）
 */
export function cleanSkillList(raw: string[]): { priority: string[]; alternatives: Array<{ from: string; to: string[] }>; builtin: string[] } {
  const VALID = skillSet();
  const priority: string[] = [];
  const altNotes: Array<{ name: string; fromExplicit?: string }> = [];
  /** 注册表外的战法名（大概率是武将自带战法） */
  const builtin: string[] = [];

  /** 判定「这是一个像战法名的词」（2~8 字、无标点），注册表外则记为 builtin */
  const asSkillName = (raw2: string): string | null => {
    const nm = raw2.replace(/[（(].*$/, '').trim();
    if (!nm || nm.length < 2 || nm.length > 8) return null;
    if (/[！？。；;!?~～…]/.test(nm)) return null;
    if (SKILL_NOISE.has(nm)) return null;
    if (VALID.has(nm)) return nm;
    if (!builtin.includes(nm)) builtin.push(nm);
    return null;
  };

  for (const rawSkill of raw) {
    let s = String(rawSkill ?? '').trim();
    if (!s) continue;

    // 纯注释（整段在括号里，无战法名）
    if (/^[（(]/.test(s) && /[）)]$/.test(s)) continue;

    // 二选一「X 或 Y」
    if (s.includes(' 或 ')) {
      const [a, b] = s.split(' 或 ');
      const A = asSkillName(a);
      const B = asSkillName(b);
      if (A) priority.push(A);
      if (B) altNotes.push({ name: B, fromExplicit: A ?? undefined });
      continue;
    }

    // 带括号标注
    const m = s.match(/^(.*?)[（(]([^）)]*)[）)]$/);
    if (m) {
      const name = m[1].trim();
      const tag = m[2].trim();
      if (!name) continue;
      if (tag === '自带') {
        // 明确标注自带 → 是武将天生战法，不进 priority，但要留痕
        const bn = asSkillName(name);
        if (bn && !builtin.includes(bn)) builtin.push(bn);
        continue;
      }
      if (tag === '另一格建议') continue;
      if (tag === '典藏') {
        const nm = asSkillName(name);
        if (nm) priority.push(nm);
        continue;
      }
      // 「X(YY替代)」：YY 是被替代战法
      const explicit = tag.match(/^(.+?)(替代|下替)$/);
      if (explicit) {
        const fe = explicit[1].replace(/(平民|白板|低配|无)$/, '').trim();
        if (fe) altNotes.push({ name, fromExplicit: fe });
        else altNotes.push({ name });
        continue;
      }
      if (/替代|下替/.test(tag)) {
        altNotes.push({ name });
        continue;
      }
      // 其余括号是说明注释 → 剥括号进主战法
      const nm = asSkillName(name);
      if (nm) priority.push(nm);
      continue;
    }

    // 无括号：剥前缀噪声后查注册表
    let name = s;
    for (const pre of SKILL_PREFIX_NOISE) {
      if (name.length > pre.length && name.startsWith(pre)) {
        name = name.slice(pre.length).trim();
        break;
      }
    }
    const nm = asSkillName(name);
    if (nm) priority.push(nm);
  }

  // 主战法去重（保序）
  const seen = new Set<string>();
  const dedup = priority.filter((x) => {
    if (seen.has(x)) return false;
    seen.add(x);
    return true;
  });

  // 组装 alternatives（from 缺失时取同格最后一个主战法）
  const alternatives: Array<{ from: string; to: string[] }> = [];
  for (const note of altNotes) {
    if (!VALID.has(note.name) || SKILL_NOISE.has(note.name)) continue;
    const from = note.fromExplicit ?? dedup[dedup.length - 1];
    if (!from || from === note.name) continue;
    const hit = alternatives.find((a) => a.from === from);
    if (hit) {
      if (!hit.to.includes(note.name)) hit.to.push(note.name);
    } else {
      alternatives.push({ from, to: [note.name] });
    }
  }

  return { priority: dedup, alternatives, builtin };
}

/** 站位标准化 */
function normPos(p: string | null): string | null {
  if (!p) return null;
  if (p.includes('大营')) return '大营';
  if (p.includes('中军')) return '中军';
  if (p.includes('前锋')) return '前锋';
  return null;
}

/**
 * 把一个切出来的块转成候选队；不满足硬闸返回 null。
 */
export function blockToTeam(block: TeamBlock, meta: { title: string; url: string; site: string; articleId: string }): CleanTeam | null {
  if (block.slots.length !== 3) return null;

  const slots: CleanSlot[] = [];
  const heroIds: string[] = [];
  const heroNames: string[] = [];

  for (const raw of block.slots) {
    const pos = normPos(raw.pos);
    if (!pos) return null; // 站位缺失 → 硬闸拦下

    const r = resolveHero(raw.hero);
    if (!r.heroId) return null; // 组合名 / 同名多卡未消歧 / 未知 → 硬闸拦下

    const { priority, alternatives, builtin } = cleanSkillList(raw.skills);
    if (!priority.length) return null; // 无有效战法 → 硬闸拦下

    heroIds.push(r.heroId);
    heroNames.push(r.heroName);
    slots.push({ pos, heroId: r.heroId, heroName: r.heroName, priority, alternatives, builtin, raw: raw.raw });
  }

  // 三将互不相同
  if (new Set(heroIds).size !== 3) return null;

  // 队内战法不重复（同一本被两格同时要求 = 组不出来）
  const skillOwner = new Map<string, string>();
  for (const s of slots) {
    for (const sk of s.priority) {
      const owner = skillOwner.get(sk);
      if (owner && owner !== s.heroId) return null;
      skillOwner.set(sk, s.heroId);
    }
  }

  // 统率 ≤ 10C（用卡表统率，不信语料里的陈旧 cost）
  const problems = checkTeamSanity(
    slots.map((s) => ({ pos: s.pos, heroIds: [s.heroId], priority: s.priority })) as any,
    { costOf: (id: string) => costMap().get(id) ?? 0 },
  );
  if (problems.some((p) => p.code === 'OVER_COST')) return null;

  return {
    heroIds,
    heroNames,
    slots,
    source: meta,
    blockStart: block.start,
    blockEnd: block.end,
    evidence: block.evidence,
    heading: block.heading,
  };
}

/** 卡表统率（英雄 cost 字段） */
let COST_MAP: Map<string, number> | null = null;
function costMap(): Map<string, number> {
  if (COST_MAP) return COST_MAP;
  const raw = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'web/data/heroes.json'), 'utf8'));
  const arr: any[] = Array.isArray(raw) ? raw : raw.heroes ?? [];
  COST_MAP = new Map(arr.map((h: any) => [String(h.id), Number(h.cost ?? 0)]));
  return COST_MAP;
}

/** 站位排序（大营→中军→前锋），保证配法链顺序稳定 */
export function sortSlots(slots: CleanSlot[]): CleanSlot[] {
  const order = ['大营', '中军', '前锋'];
  return [...slots].sort((a, b) => order.indexOf(a.pos) - order.indexOf(b.pos));
}

/** 配法键：武将组合（按 heroId 排序）+ 每格战法链（按 pos 排序） */
export function buildKey(t: CleanTeam): string {
  const ids = [...t.heroIds].sort().join('·');
  const chains = sortSlots(t.slots)
    .map((s) => `${s.heroId}:${s.priority.join('+')}`)
    .join('/');
  return `${ids}::${chains}`;
}

/**
 * 遍历一个文章库，抽出所有干净队。
 * @param articles 形如 `{ [id]: { title, url, text, status } }`
 */
export function extractCleanTeams(
  articles: Record<string, any>,
  site: string,
): { teams: CleanTeam[]; stats: { articles: number; blocks: number; teams: number; rejected: Record<string, number> } } {
  const teams: CleanTeam[] = [];
  const rejected: Record<string, number> = {};
  const bump = (k: string) => {
    rejected[k] = (rejected[k] ?? 0) + 1;
  };

  let articleCount = 0;
  let blockCount = 0;

  for (const [id, a] of Object.entries(articles)) {
    if (!a || a.status !== 'ok' || typeof a.text !== 'string' || a.text.length < 100) continue;
    articleCount += 1;
    const blocks = parseTeamBlocks(a.text, { maxSpan: 400, allowNoPos: true });
    blockCount += blocks.length;
    for (const b of blocks) {
      const t = blockToTeam(b, { title: a.title ?? '', url: a.url ?? '', site, articleId: id });
      if (!t) {
        // 统计拒绝原因（粗粒度够用）
        if (b.slots.length !== 3) bump('非三格');
        else if (!b.slots.every((s) => normPos(s.pos))) bump('站位缺失');
        else if (b.slots.some((s) => !resolveHero(s.hero).heroId)) bump('武将未消歧');
        else bump('战法或结构不合规');
        continue;
      }
      teams.push(t);
    }
  }

  return {
    teams,
    stats: { articles: articleCount, blocks: blockCount, teams: teams.length, rejected },
  };
}
