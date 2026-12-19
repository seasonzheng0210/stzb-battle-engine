/**
 * 攻略知识库「卡化」脚本（P1）
 * ---------------------------------------------------------------------------
 * 输入（都是已有产物，本脚本不重复造数据）：
 *   · web/data/guides/hero_guides.json    武将 ×72
 *   · web/data/guides/lineup_shortlist.json 队伍证据（url/原句）
 *   · scripts/advisor/lineups.ts          OFFICIAL_LINEUPS 队伍 ×87（含战法/站位）
 *   · src/data/skills.ts                  SKILL_REGISTRY 全量战法（id/type/tags/output）
 *   · web/data/guides/articles.json + ds_articles.json  原文语料（抽 evidence）
 *
 * 输出：web/data/guides/cards.json —— 四层实体卡（system/hero/lineup/skill）。
 *
 * ⚠️ cards.json 是**派生物**：改数据应改提取器（systems.mjs / hero_guides.mjs / extract.mjs），
 *    不要手改 cards.json（下次重跑会被覆盖）。
 *
 * 用法：npm run kb:build（= tsx scripts/guides/build_cards.mts）
 */
import fs from 'node:fs';
import path from 'node:path';
import { OFFICIAL_LINEUPS } from '../advisor/lineups';
import { SKILL_REGISTRY } from '../../src/data/skills';
import { TAG_LABEL } from '../advisor/intent';
import { HEROES } from '../../web/heroes';

const ROOT = process.cwd();
const G = (f: string) => path.join(ROOT, 'web/data/guides', f);
/**
 * ★ 在 `.mts` 里 `<T>(...)` 这种箭头泛型写法是**保留语法**（TS 把它当 JSX 歧义），
 *   必须写成 `function` 形式或给参数加约束（2026-10-29 类型检查时报 TS7060）。
 */
/**
 * 攻略阵容条目里的一格（只声明本脚本用到的字段）。
 *
 * `lineups.ts` 的 `LineupSlot` 字段更多（notes/fallbacks 等），
 * 这里用局部结构描述，避免为了类型而改动生产代码。
 */
interface LineupSlotLike {
  position?: string;
  name?: string;
  hero?: string;
  heroIds?: string[];
  skills?: string[][];
  points?: string;
  fallbacks?: Array<{ name?: string }>;
}

/** 攻略候选表里的一条（共现记录） */
interface GuideTeamLike {
  heroes: string[];
  skills: string[][];
}

const read = function read<T>(f: string): T {
  return JSON.parse(fs.readFileSync(G(f), 'utf8')) as T;
};

export interface Evidence {
  title: string;
  url: string;
  source: '官网' | '大神' | '知乎';
  snippet: string;
}
export interface Card {
  id: string;
  type: 'system' | 'hero' | 'lineup' | 'skill' | 'mechanic' | 'scene';
  name: string;
  aliases: string[];
  fields: Record<string, unknown>;
  text: string;
  evidence: Evidence[];
}

/* ------------------------------------------------------------------ 语料 */

interface Doc {
  title: string;
  url: string;
  source: '官网' | '大神';
  text: string;
}

function splitSentences(text: string): string[] {
  return text
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .split(/[\n\r。！？!?；;…]+/)
    .map((s) => s.replace(/[\s　]+/g, ' ').trim())
    .filter((s) => s.length >= 8 && s.length <= 220);
}

function loadCorpus(): Doc[] {
  const docs: Doc[] = [];
  const push = (o: Record<string, any>, source: '官网' | '大神') => {
    for (const [k, v] of Object.entries(o ?? {})) {
      if (!v || typeof v !== 'object') continue;
      const a = v as any;
      if (a.status && a.status !== 'ok') continue;
      if (!a.text) continue;
      docs.push({
        title: (a.title || '').trim(),
        url: a.url || k,
        source,
        text: String(a.text),
      });
    }
  };
  push((read<any>('articles.json').articles ?? {}) as Record<string, any>, '官网');
  push((read<any>('ds_articles.json').articles ?? {}) as Record<string, any>, '大神');
  return docs;
}

/**
 * 实体 → 证据句 的索引。
 * 只扫一遍语料：句子 × 实体名 做 indexOf（约 12M 次，秒级）。
 * 同一篇最多留 2 句，避免一个作者刷屏。
 */
class EvidenceIndex {
  private map = new Map<string, { doc: Doc; sent: string; hits: number }[]>();
  private counts = new Map<string, number>();

  constructor(
    docs: Doc[],
    private entities: string[],
  ) {
    const ents = entities.filter((e) => e && e.length >= 2);
    for (const d of docs) {
      const sents = splitSentences(d.text);
      const perDoc = new Map<string, number>();
      for (const s of sents) {
        for (const e of ents) {
          if (!s.includes(e)) continue;
          this.counts.set(e, (this.counts.get(e) ?? 0) + 1);
          const n = perDoc.get(e) ?? 0;
          if (n >= 2) continue;
          perDoc.set(e, n + 1);
          const arr = this.map.get(e) ?? [];
          arr.push({ doc: d, sent: s, hits: 1 });
          this.map.set(e, arr);
        }
      }
    }
  }

  mentions(e: string): number {
    return this.counts.get(e) ?? 0;
  }

  /** 取证据：多词共现的句子优先（更能说明关系），其次单词。 */
  pick(names: string[], limit: number, maxLen = 150): Evidence[] {
    const seen = new Set<string>();
    const out: Evidence[] = [];
    const push = (e: { doc: Doc; sent: string }) => {
      const key = e.doc.url + '|' + e.sent;
      if (seen.has(key)) return;
      seen.add(key);
      out.push({
        title: e.doc.title,
        url: e.doc.url,
        source: e.doc.source,
        snippet: e.sent.length > maxLen ? e.sent.slice(0, maxLen) + '…' : e.sent,
      });
    };
    // 1) 全部实体同句命中
    if (names.length > 1) {
      const all = (this.map.get(names[0]) ?? []).filter((x) => names.every((n) => x.sent.includes(n)));
      for (const x of all) if (out.length < limit) push(x);
    }
    // 2) 逐个补齐
    for (const n of names) {
      for (const x of this.map.get(n) ?? []) {
        if (out.length >= limit) break;
        push(x);
      }
      if (out.length >= limit) break;
    }
    return out;
  }
}

/* ------------------------------------------------------------------ 工具 */

const heroNameById = new Map<string, string>(HEROES.map((h: any) => [h.id, h.name] as const));
const heroById = new Map<string, any>(HEROES.map((h: any) => [h.id, h] as const));

/**
 * ★ **lineup 主选 id 按战法兵种限定反推**（2026-11-12 用户抓出 吕布·形兵 写成汉吕布）：
 * 手写的 heroIds 顺序不可靠 —— 该队大营带【万箭齐发】（弓限定），汉吕布 h3（骑）根本带不了，只能是群吕布 h479。
 * 规则：在候选里挑**第一个「该位所有战法都合法」**的版本；没有一个满足才回退原第一项（并保留原顺序）。
 */
const resolveLineupHeroId = (s: any): string => {
  const ids: string[] = (s.heroIds ?? []).map((x: string) => String(x));
  if (ids.length <= 1) return ids[0] ?? '';
  const skillIds: string[] = ((s.skills ?? []) as string[][]).flat().map((x) => String(x));
  const fits = (hid: string): boolean =>
    skillIds.every((sid) => skillAllowedForTroop(sid, String(heroById.get(hid)?.troopType ?? '')));
  return ids.find(fits) ?? ids[0] ?? '';
};
/**
 * 官方 `is_release=0` = 未对玩家开放（NPC 专用）。映射规则 `h{hero_id-100000}`（h3↔100003 实测吻合）。
 * 卡里写到这些 id 必须带标注，否则模型会把它当成能上场的将 —— 实测就栽在 h10（神吕布）上。
 */
const NPC_ONLY = new Set<string>(
  (JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/_official_hero.json'), 'utf8')) as any[])
    .filter((o) => Number(o.is_release) === 0)
    .map((o) => `h${Number(o.hero_id) - 100000}`),
);
const skillNameById = new Map<string, string>(
  Object.values(SKILL_REGISTRY).map((s: any) => [s.id ?? '', s.name] as const),
);
import { skillAllowedForTroop } from '../../src/data/skillTroopTypes';
const skillByName = new Map<string, any>(
  Object.values(SKILL_REGISTRY).map((s: any) => [s.name, s] as const),
);

const TYPE_LABEL: Record<string, string> = {
  active: '主动',
  chase: '追击',
  command: '指挥',
  passive: '被动',
};

const clean = (s: unknown) => String(s ?? '').replace(/\s+/g, ' ').trim();
const srcOf = (url: string): '官网' | '大神' => (url.includes('ds.163.com') ? '大神' : '官网');
/** 合并两路证据（前者优先），按 url+snippet 去重 */
function mergeEvidence(...lists: (Evidence[] | number)[]): Evidence[] {
  const limit = typeof lists[lists.length - 1] === 'number' ? (lists.pop() as number) : 5;
  const seen = new Set<string>();
  const out: Evidence[] = [];
  for (const l of lists as Evidence[][]) {
    for (const e of l) {
      const k = e.url + '|' + e.snippet;
      if (seen.has(k) || !e.snippet) continue;
      seen.add(k);
      out.push(e);
      if (out.length >= limit) return out;
    }
  }
  return out;
}

/** hero_guides.json 的 quotes 本身就是 {title,url,snippet} */
const asEvidence = (arr: any[], limit: number, maxLen = 150): Evidence[] =>
  (arr ?? [])
    .filter((x) => x && typeof x === 'object' && x.snippet)
    .slice(0, limit)
    .map((x) => ({
      title: String(x.title ?? ''),
      url: String(x.url ?? ''),
      source: srcOf(String(x.url ?? '')),
      snippet: clean(x.snippet).slice(0, maxLen),
    }));

function skillGloss(s: any): string {
  if (!s) return '';
  const bits: string[] = [];
  bits.push(TYPE_LABEL[s.type] ?? s.type ?? '战法');
  if (s.prepare) bits.push('需准备');
  if (typeof s.range === 'number') bits.push(`距离${s.range}`);
  if (typeof s.triggerRate === 'number') bits.push(`发动率${Math.round(s.triggerRate * 100)}%`);
  const tags: string[] = (s.tags ?? []).map((t: string) => TAG_LABEL[t] ?? t).filter(Boolean);
  if (tags.length) bits.push(tags.join('/'));
  const out = Array.isArray(s.output) ? s.output : [];
  const dmg = out.find((o: any) => typeof o?.rate === 'number' && String(o.kind).includes('damage'));
  if (dmg) bits.push(`伤害率${dmg.rate}%`);
  const heal = out.find((o: any) => o?.kind === 'heal' || o?.kind === 'recover');
  if (heal && typeof heal.rate === 'number') bits.push(`恢复率${heal.rate}%`);
  return bits.join('，');
}

/* --------------------------------------------------------------- 建卡：体系 */

/* --------------------------------------------------------------- 建卡：武将 */

function heroCards(ev: EvidenceIndex): Card[] {
  const data = read<any>('hero_guides.json');
  /**
   * **玩家俗称 → heroId**（手写的源数据，不是派生物）。
   *
   * 为什么必须有：卡是按**名字**合并的（`hero:吕布` 同时含 h3/h479），
   * 只说「吕布」模型分不出是哪张 —— 实测问答里它把「鬼吕」当成 h10（未上线的神吕布）算了，
   * 最后还反过来问用户「你说的鬼吕是骑还是弓」。把对照表写进 text 才能断掉这个循环。
   */
  const NAME_ALIASES = (read<any>('hero_aliases.json').aliases ?? {}) as Record<
    string,
    Array<{ alias: string; heroId: string; why: string }>
  >;
  return (data.heroes ?? []).map((h: any) => {
    const name: string = h.hero;
    const commonSkills = (h.commonSkills ?? []).slice(0, 8).map((x: any) => `${x.name}(${x.n})`);
    const mates = (h.commonTeammates ?? []).slice(0, 8).map((x: any) => `${x.name}(${x.n})`);
    const teams = (h.teams ?? []).slice(0, 5).map((t: any) => {
      const heroes: string[] = t.heroes ?? [];
      const skills = (t.best?.skills ?? []).flat().filter(Boolean);
      return { heroes, skills: skills.slice(0, 6), count: t.count };
    });
    const quotes = ((h.quotes ?? []) as any[]).slice(0, 3).map((q) => clean(q?.snippet).slice(0, 140));

    // **同名多版本必须逐条写清**（2026-10-28）：只说「吕布 自带战法天下无双」会让模型
    // 把鬼吕（h479，辕门射戟）和神吕布（h10，天下无双，is_release=0 玩家拿不到）混为一谈。
    const variants = (h.variants ?? []) as Array<{ id: string; faction: string; troop: string; cost: number; mainSkill: string }>;
    const variantText = variants.length > 1
      ? `同名 ${variants.length} 个版本：${variants
          .map((v) => `${v.id}（${v.faction}·${v.troop}·${v.cost}C·${v.mainSkill || '无'}）`)
          .join('、')}。`
      : '';

    const nameAliases = NAME_ALIASES[name] ?? [];
    const aliasText = nameAliases.length
      ? `俗称对照：${nameAliases
          .map((a) => `${a.alias}=${a.heroId}${NPC_ONLY.has(a.heroId) ? '（未上线，NPC 专用，玩家拿不到）' : ''}`)
          .join('，')}。`
      : '';

    const text = [
      `武将 ${name}（${(h.heroIds ?? []).join('/')}）。`,
      variantText,
      aliasText,
      h.mainSkill ? `自带战法：${h.mainSkill}。` : '',
      commonSkills.length ? `常带战法：${commonSkills.join('、')}。` : '',
      mates.length ? `常见队友：${mates.join('、')}。` : '',
      teams.length
        ? `代表队伍：${teams
            .map((t: GuideTeamLike) => t.heroes.join('+') + (t.skills.length ? `（${t.skills.join('、')}）` : ''))
            .join('；')}。`
        : '',
      quotes.length ? `攻略金句：${quotes.join(' ')}` : '',
      `语料 ${h.mentionDocs} 篇提及。`,
    ]
      .filter(Boolean)
      .join(' ');

    return {
      id: `hero:${name}`,
      type: 'hero',
      name,
      // 俗称（鬼吕/群吕布/汉吕布/神吕布）挂到卡上，保证「鬼吕流氓」这类查询能进这张卡
      aliases: nameAliases.map((a) => a.alias),
      fields: {
        heroIds: h.heroIds ?? [],
        mainSkill: h.mainSkill ?? '',
        ...(variants.length > 1 ? { variants } : {}),
        ...(nameAliases.length ? { nameAliases } : {}),
        mentionDocs: h.mentionDocs,
        commonSkills: h.commonSkills ?? [],
        commonTeammates: h.commonTeammates ?? [],
        teams,
        quotes,
      },
      text,
      evidence: mergeEvidence(asEvidence(h.quotes, 3), ev.pick([name], 4), 4),
    } satisfies Card;
  });
}

/* --------------------------------------------------------------- 建卡：队伍 */

function lineupCards(ev: EvidenceIndex): Card[] {
  const shortlist = read<any>('lineup_shortlist.json');
  const byHeroes = new Map<string, any>();
  for (const t of (shortlist.teams ?? []) as any[]) {
    const k = [...(t.heroes ?? [])].sort().join('+');
    if (!byHeroes.has(k)) byHeroes.set(k, t);
  }

  // 攻略抽取的队伍默认叫「灵帝队」这种首将+队的名，8 支重名没法看也没法引 —— 重名的补三将后缀
  const nameCount = new Map<string, number>();
  for (const l of OFFICIAL_LINEUPS) nameCount.set(l.name, (nameCount.get(l.name) ?? 0) + 1);

  return OFFICIAL_LINEUPS.map((l: any) => {
    const heroes = (l.slots ?? []).map((s: any) => s.name);
    const displayName = (nameCount.get(l.name) ?? 0) > 1 ? `${l.name}·${heroes.join('+')}` : l.name;
    const heroIds = (l.slots ?? []).map((s: any) => (s.heroIds ?? []).map((i: string) => heroNameById.get(i) ?? i));
    const slots: Array<{
      position: string;
      hero: string;
      heroId: string;
      skills: string[];
      points: string;
      fallbacks: string[];
    }> = (l.slots ?? []).map((s: LineupSlotLike, i: number) => ({
      position: ['大营', '中军', '前锋'][i] ?? '',
      hero: s.name,
      /**
       * **主选 id 必须写出来**（2026-10-28）：`heroIds` 第一项就是 `resolveLineup` 挑的那个。
       * 只写名字「鬼吕」，模型根本不知道是 h479 还是 h3/h10 ——
       * 实测问答里它就按 h10（未上线的神吕布）算了，还反过来问用户「鬼吕是骑还是弓」。
       */
      heroId: resolveLineupHeroId(s),
      skills: (s.skills ?? []).map((grp: string[]) => grp.map((id: string) => skillNameById.get(id) ?? id).join('/')).filter(Boolean),
      points: s.points ?? '',
      fallbacks: (s.fallbacks ?? []).map((f: any) => f.name),
    }));
    const src = byHeroes.get([...heroes].sort().join('+'));

    const text = [
      `队伍 ${displayName}。`,
      `阵容：${slots.map((s) => `${s.hero}${s.heroId ? `(${s.heroId})` : ''}[${s.skills.join('、') || '战法未写'}]`).join(' + ')}。`,
      `站位：${slots.map((s) => `${s.position}=${s.hero}`).join('，')}。`,
      slots.some((s) => s.fallbacks.length)
        ? `下替：${slots
            .filter((s) => s.fallbacks.length)
            .map((s) => `${s.hero}→${s.fallbacks.join('/')}`)
            .join('，')}。`
        : '',
      (l.notes ?? []).length ? `备注：${(l.notes as string[]).map((n) => clean(n)).join(' ')}` : '',
      `来源：${l.source}。`,
    ]
      .filter(Boolean)
      .join(' ');

    const evidence: Evidence[] = [];
    const line = ((src?.best?.lines ?? []) as string[]).map((s) => clean(s).slice(0, 150))[0] ?? '';
    if (src?.best?.url && line) {
      evidence.push({
        title: src.best.title || '',
        url: src.best.url,
        source: String(src.sources?.[0] ?? '').startsWith('官网') ? '官网' : '大神',
        snippet: line,
      });
    }
    for (const e of ev.pick(heroes, 4)) if (e.snippet) evidence.push(e);

    return {
      id: `lineup:${l.id}`,
      type: 'lineup',
      name: displayName,
      aliases: [],
      fields: {
        lineupId: l.id,
        source: l.source,
        heroes,
        heroIds,
        slots,
        notes: l.notes ?? [],
        inferred: l.inferred ?? [],
      },
      text,
      evidence: evidence.slice(0, 4),
    } satisfies Card;
  });
}

/* --------------------------------------------------------------- 建卡：战法 */

function skillCards(ev: EvidenceIndex): Card[] {
  // 「谁带得多」：从武将画像的 commonSkills 反查
  const carriers = new Map<string, { name: string; n: number }[]>();
  const hg = read<any>('hero_guides.json');
  for (const h of (hg.heroes ?? []) as any[]) {
    for (const s of (h.commonSkills ?? []) as any[]) {
      const arr = carriers.get(s.name) ?? [];
      arr.push({ name: h.hero, n: s.n });
      carriers.set(s.name, arr);
    }
  }
  const cards: Card[] = [];
  for (const s of Object.values(SKILL_REGISTRY) as any[]) {
    const name: string = s.name;
    if (!name) continue;
    const n = ev.mentions(name);
    if (n < 2) continue; // 语料里几乎没提的不建卡，避免噪声
    const top = (carriers.get(name) ?? []).sort((a, b) => b.n - a.n).slice(0, 8);
    const tags: string[] = (s.tags ?? []).map((t: string) => TAG_LABEL[t] ?? t).filter(Boolean);

    const text = [
      `战法 ${name}（${s.id}）。`,
      `${skillGloss(s)}。`,
      top.length ? `常见携带者：${top.map((c) => `${c.name}(${c.n})`).join('、')}。` : '',
      `语料 ${n} 次提及。`,
    ]
      .filter(Boolean)
      .join(' ');

    cards.push({
      id: `skill:${s.id}`,
      type: 'skill',
      name,
      aliases: [],
      fields: {
        skillId: s.id,
        type: s.type,
        typeLabel: TYPE_LABEL[s.type] ?? s.type,
        prepare: !!s.prepare,
        range: s.range,
        triggerRate: s.triggerRate,
        tags: s.tags ?? [],
        tagLabels: tags,
        gloss: skillGloss(s),
        topCarriers: top,
        mentions: n,
      },
      text,
      evidence: ev.pick([name], 3),
    } satisfies Card);
  }
  return cards;
}

/* ------------------------------------------------------------------- 别名 */

const ALIAS_PATCH: Record<string, string> = {
  关妹: '关银屏',
  大狗: '荀彧',
  二乔: '小乔＆大乔',
  鬼吕: '吕布',
  狗货: '荀彧',
  王美人: '王异',
  臭鱼: '周瑜',
  大都督: '周瑜',
  香香: '孙尚香',
  马妹: '马云禄',
  先帝: '刘备',
  奸雄: '曹操',
  卧龙: '诸葛亮',
  凤雏: '庞统',
  虎痴: '许褚',
  小张: '张辽',
  辽神: '张辽',
};

/* ------------------------------------------------- 知乎攻略：L0 机制 / L3 场景 */

/**
 * ★ 知乎语料**不进** `loadCorpus()`。
 *
 * 原因：现有 system/hero/lineup/skill 四类卡全部按「主语料句子命中率」生成，
 * 混入 85 篇 2018–2020 的知乎文本会改变证据排序、动摇 348.5 / 323.1 这些评分基线，
 * 而且老文章会压新结论。所以知乎只走**独立的生成路径**，只产出 mechanic / scene 两类新卡。
 * 想核验「旧卡没被影响」：重跑前后对比 cards.json 里前四类卡的 id 集合即可。
 */
interface ZhihuDoc {
  id: string;
  url: string;
  title: string;
  time: string;
  cat: string;
  tier: string;
  era?: string;
  chars: number;
  text: string;
}

function loadZhihu(): ZhihuDoc[] {
  const p = G('zhihu_articles.json');
  if (!fs.existsSync(p)) return [];
  const d = JSON.parse(fs.readFileSync(p, 'utf8')) as { items?: ZhihuDoc[] };
  return d.items ?? [];
}

/** 发文年份（老攻略要能按版本降权，所以每张卡都带 era） */
function eraOf(doc: ZhihuDoc): string {
  const m = /(20\d{2})/.exec(doc.time || '') ?? /(20\d{2})/.exec(doc.title || '');
  return m ? m[1] : '2019';
}

/** 规则句：编号列表项，或含机制关键词的句子 */
const MECH_WORDS =
  /冲突|叠加|不叠加|免疫|判定|生效|优先|触发|无法|不能|不会|不应|不要|禁止|才能|才可|必须|机制|顺序|结算|注意|记住|影响|无视|不可|解除|持续|替换|覆盖|自身重复|刷新/;

/**
 * 句子信息密度打分 —— 卡片的 `text` 前半段会被检索结果直接展示，
 * 所以要把「不冲突/不能/才生效」这类硬结论排在前面，别让「本文首发于…」占位。
 */
function ruleScore(l: string): number {
  let s = 0;
  if (/不冲突|不叠加|没有冲突|并不会|无法|不能|不可|必须|才能|才可|仅|只/.test(l)) s += 3;
  if (/冲突|叠加|免疫|判定|顺序|生效|结算|触发|优先级/.test(l)) s += 2;
  if (/总结|结论|注意|记住|重点|总之|因此|简而言之/.test(l)) s += 2;
  if (/^\d+[.、)）]|^[（(]\d+[)）]/.test(l)) s += 1;
  if (l.length >= 18 && l.length <= 130) s += 1;
  // 元信息与客套话直接压到底
  if (/本文|首发|原载|公众号|关注|点赞|转载|下期|预告|私信|水群|QQ/.test(l)) s -= 6;
  return s;
}

function ruleLines(text: string, cap = 16): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of String(text).split(/\n/)) {
    const l = raw.replace(/\s+/g, ' ').trim();
    if (l.length < 12 || l.length > 280) continue;
    const isList = /^\d+[.、)）]/.test(l) || /^[（(]\d+[)）]/.test(l);
    if (!isList && !MECH_WORDS.test(l)) continue;
    const k = l.replace(/\s/g, '');
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(l);
    if (out.length >= 80) break;
  }
  // 稳定排序：分数高的在前，同分保持原文顺序
  return out
    .map((l, i) => ({ l, i, s: ruleScore(l) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .filter((x) => x.s > -5)
    .slice(0, cap)
    .map((x) => x.l);
}

/**
 * 机制主题表（人工编排）
 * 一篇文章可跨主题；`engineKeys` 指向 `statusCatalog.ts` 里已实现的状态，
 * 用来把「攻略说法」和「引擎真值」挂在一起 —— 冲突时以引擎为准。
 */
const MECHANIC_TOPICS: {
  id: string;
  name: string;
  aliases: string[];
  branch: string;
  engineKeys: string[];
  zhihuIds: string[];
  /** 人工口径（写进 text，防止后续误判） */
  note?: string;
}[] = [
  {
    id: 'attr-damage',
    name: '四大属性与伤害结算',
    aliases: ['四大属性', '属性加点', '物理伤害', '策略伤害', '谋略伤害', '攻击防御谋略速度'],
    branch: '属性与伤害结算',
    engineKeys: ['attack_buff', 'strategy_buff', 'defense_buff', 'speed_buff', 'ignore_def'],
    zhihuIds: ['76498486', '60666291'],
  },
  {
    id: 'troop-trait',
    name: '兵种与兵种特性',
    aliases: ['兵种', '兵种特性', '骑兵特性', '步兵特性', '弓兵特性', '兵种克制'],
    branch: '兵种与特性',
    engineKeys: [],
    zhihuIds: ['72242489'],
  },
  {
    id: 'bonus-conflict',
    name: '加成来源与加成冲突',
    aliases: ['加成冲突', '伤害加成', '加成叠加', '兵种加成', '战法加成'],
    branch: '加成来源总账',
    engineKeys: ['damage_boost', 'damage_reduce', 'strategy_flux'],
    zhihuIds: ['60181221'],
  },
  {
    id: 'skill-conflict',
    name: '战法冲突规则',
    aliases: ['战法冲突', '同类不叠加', '冲突规则', '战法重复', '桃园垒实冲突'],
    branch: '战法类型与发动',
    engineKeys: [],
    zhihuIds: ['61462825', '136543857'],
  },
  {
    id: 'command-skill',
    name: '指挥战法分类与判定顺序',
    aliases: ['指挥战法', '一类指挥', '二类指挥', '指挥判定', '战法顺序', '战法学习顺序'],
    branch: '战法类型与发动',
    engineKeys: ['priority'],
    zhihuIds: ['60176261', '60176505'],
  },
  {
    id: 'jizhan-insight',
    name: '始计与洞察的触发条件',
    aliases: ['始计', '洞察', '洞察触发', '始计先手', '始计加速度'],
    branch: '控制链与解控',
    engineKeys: ['insight', 'control_immune'],
    zhihuIds: ['60185207', '64671605'],
  },
  {
    id: 'hanshui-control',
    name: '浑水摸鱼与犹豫控制',
    aliases: ['浑水摸鱼', '犹豫', '控制时长', '控制回合'],
    branch: '控制链与解控',
    engineKeys: ['hesitation', 'confusion', 'control_extend'],
    zhihuIds: ['60177035'],
  },
  {
    id: 'cleanse',
    name: '解控、免疫与洞察的区别',
    aliases: ['解控', '免疫', '净化', '解除控制', '疾战免疫战必', '安抚军心', '九锡黄龙'],
    branch: '控制链与解控',
    engineKeys: ['control_immune', 'insight', 'avoid_charge', 'cowardice_immune'],
    zhihuIds: ['60177220', '138154216'],
  },
  {
    id: 'skill-grade',
    name: '战法品级与四星战法适用性',
    aliases: ['四星战法', '战法品级', '低品战法', 'B级战法', 'C级战法', '战法星级', '四星战法盘点'],
    branch: '战法类型与发动',
    engineKeys: [],
    zhihuIds: ['108289204'],
    note:
      '★ 口径（2026-11-10 用户确认）：战法不按星级绑定，四星档（B/C）战法五星武将照带；' +
      '「四星及以下不进配将池」这条只约束武将，不约束战法。' +
      '实证：用户的 42 将 box 里 73 本战法中 B/C/D 占 38 本（52%），' +
      '含胜兵求战(B)、长兵方阵(B)、形兵之极(B)、安抚军心(B)、火积(B)、温酒斩将(B) 等主力战法。' +
      '所以配将搜索里 B/C 不是凑数兜底，而是正常候选，禁止按星级过滤战法池。',
  },
  {
    id: 'survive',
    name: '队伍生存与减伤链',
    aliases: ['减伤', '生存', '续航', '护盾', '规避', '怎么活下去'],
    branch: '恢复与减伤',
    engineKeys: ['damage_reduce', 'evasion', 'heal_boost', 'first_aid', 'rest'],
    zhihuIds: ['70273086'],
  },
  {
    id: 'alloc-system',
    name: '顶尖盟配将体系总纲',
    aliases: ['配将体系', '配将思路', '组队原则', '盟配将'],
    branch: '元决策',
    engineKeys: [],
    zhihuIds: ['141871888'],
  },
  {
    id: 'misc',
    name: '机制冷知识与细节杂项',
    aliases: ['冷知识', '私货', '机制细节', 'G老'],
    branch: '元决策',
    engineKeys: [],
    zhihuIds: ['138171383', '138339550', '140933272'],
  },
];

const SCENE_TOPICS: { id: string; name: string; aliases: string[]; zhihuIds: string[] }[] = [
  {
    id: 'tiecheng',
    name: '铁城雄兵剧本',
    aliases: ['铁城', '铁城雄兵', '强征军', '军士战法', '剧本军士'],
    zhihuIds: ['94714725', '98105266'],
  },
  {
    id: 'yingxiong-zongheng',
    name: '英雄纵横剧本',
    aliases: ['英雄纵横', '剧本特性', '纵横'],
    zhihuIds: ['100757955'],
  },
  {
    id: 'bazhentu',
    name: '八阵图剧本',
    aliases: ['八阵图', '瞎嫖', '八阵图瞎嫖'],
    zhihuIds: ['79894309'],
  },
];

/** 从引擎 statusCatalog 解析已实现的状态（真值来源） */
function loadEngineStatuses(): { key: string; name: string; kind: string }[] {
  const p = path.join(ROOT, 'src/engine/action/statusCatalog.ts');
  if (!fs.existsSync(p)) return [];
  const src = fs.readFileSync(p, 'utf8');
  const out: { key: string; name: string; kind: string }[] = [];
  const re = /^ {2}([a-z_]+):\s*\{([\s\S]*?)^ {2}\},\s*$/gm;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    const nm = /name:\s*'([^']+)'/.exec(m[2]);
    const kd = /kind:\s*'([^']+)'/.exec(m[2]);
    if (nm && kd) out.push({ key: m[1], name: nm[1], kind: kd[1] });
  }
  return out;
}

/** 战法品级分布（引擎真值 `web/data/skill_grades.json`，438 条） */
function skillGradeFacts(): string {
  const p = path.join(ROOT, 'web/data/skill_grades.json');
  if (!fs.existsSync(p)) return '';
  const g = JSON.parse(fs.readFileSync(p, 'utf8')) as Record<string, unknown>;
  const by: Record<string, number> = {};
  for (const k of Object.keys(g)) {
    const v = g[k];
    const q = typeof v === 'string' ? v : ((v as { grade?: string })?.grade ?? '?');
    by[q] = (by[q] ?? 0) + 1;
  }
  const parts = ['S', 'A', 'B', 'C', 'D'].filter((k) => by[k]).map((k) => `${k} ${by[k]}`).join(' / ');
  return `引擎收录战法 ${Object.keys(g).length} 本，品级分布 ${parts}。`;
}

/** 引擎状态词典卡：真值 100% 来自 `statusCatalog.ts`，人工无法编造 */
function engineCatalogCards(): Card[] {
  const st = loadEngineStatuses();
  if (!st.length) return [];
  const groups = [
    { kind: '减益', name: '控制与减益状态词典', aliases: ['控制状态', '减益状态', '状态词典', 'debuff'] },
    { kind: '增益', name: '增益状态词典', aliases: ['增益状态', 'buff', '增伤减伤'] },
    { kind: '中性', name: '中性状态与特殊标记', aliases: ['中性状态', '特殊状态', '标记状态'] },
  ];
  return groups
    .map((g) => {
      const list = st.filter((s) => s.kind === g.kind);
      if (!list.length) return null;
      const names = list.map((s) => s.name);
      return {
        id: `mechanic:engine-${g.kind}`,
        type: 'mechanic' as const,
        name: g.name,
        aliases: g.aliases,
        fields: {
          layer: 'L0',
          branch: '控制与状态',
          authority: 'engine',
          engineFile: 'src/engine/action/statusCatalog.ts',
          era: 'engine',
          count: list.length,
          statuses: list,
        },
        text:
          `${g.name}。战斗引擎 statusCatalog 已实现的${g.kind}状态共 ${list.length} 个：` +
          `${names.join('、')}。这些是引擎真值定义（含四维影响与有益性判定），攻略文本与之冲突时以引擎为准。`,
        evidence: [],
      } as Card;
    })
    .filter((x): x is Card => !!x);
}

function zhihuEvidence(d: ZhihuDoc, lines: string[]): Evidence {
  return {
    title: d.title,
    url: d.url,
    source: '知乎',
    snippet: (lines[0] ?? d.text.slice(0, 140)).slice(0, 200),
  };
}

function mechanicCards(zdocs: ZhihuDoc[]): Card[] {
  const byId = new Map(zdocs.filter((d) => d.cat).map((d) => [d.id, d]));
  const cards: Card[] = [];
  for (const t of MECHANIC_TOPICS) {
    const docs = t.zhihuIds.map((id) => byId.get(id)).filter((d): d is ZhihuDoc => !!d);
    const rules: string[] = [];
    const ev: Evidence[] = [];
    for (const d of docs) {
      const lines = ruleLines(d.text);
      rules.push(...lines);
      ev.push(zhihuEvidence(d, lines));
    }
    if (!docs.length) continue;
    const seen = new Set<string>();
    const keep: string[] = [];
    for (const r of rules) {
      const k = r.replace(/\s/g, '');
      if (seen.has(k)) continue;
      seen.add(k);
      keep.push(r);
      if (keep.length >= 18) break;
    }
    const eras = [...new Set(docs.map(eraOf))].sort();
    cards.push({
      id: `mechanic:${t.id}`,
      type: 'mechanic',
      name: t.name,
      aliases: t.aliases,
      fields: {
        layer: 'L0',
        branch: t.branch,
        authority: 'engine-first',
        engineKeys: t.engineKeys,
        era: eras.join('/'),
        author: 'GLavcc',
        docs: docs.length,
        ruleCount: keep.length,
        sourceIndex: 'https://zhuanlan.zhihu.com/p/142741425',
      },
      text:
        `${t.name}。${t.aliases.join('、')}。所属层级 L0 ${t.branch}。` +
        (t.id === 'skill-grade' ? `${skillGradeFacts()} ` : '') +
        `规则要点：${keep.join(' ')}` +
        (t.engineKeys.length ? `　关联引擎状态：${t.engineKeys.join('、')}。` : '') +
        (t.note ? `　${t.note}` : ''),
      evidence: ev,
    });
  }
  return cards;
}

function sceneCards(zdocs: ZhihuDoc[]): Card[] {
  const byId = new Map(zdocs.map((d) => [d.id, d]));
  const cards: Card[] = [];
  for (const t of SCENE_TOPICS) {
    const docs = t.zhihuIds.map((id) => byId.get(id)).filter((d): d is ZhihuDoc => !!d);
    if (!docs.length) continue;
    const rules: string[] = [];
    const ev: Evidence[] = [];
    for (const d of docs) {
      const lines = ruleLines(d.text, 20);
      rules.push(...lines);
      ev.push(zhihuEvidence(d, lines));
    }
    const seen = new Set<string>();
    const keep: string[] = [];
    for (const r of rules) {
      const k = r.replace(/\s/g, '');
      if (seen.has(k)) continue;
      seen.add(k);
      keep.push(r);
      if (keep.length >= 20) break;
    }
    const eras = [...new Set(docs.map(eraOf))].sort();
    cards.push({
      id: `scene:${t.id}`,
      type: 'scene',
      name: t.name,
      aliases: t.aliases,
      fields: {
        layer: 'L3',
        branch: '剧本特殊规则',
        era: eras.join('/'),
        author: 'GLavcc',
        docs: docs.length,
        sourceIndex: 'https://zhuanlan.zhihu.com/p/142741425',
      },
      text: `${t.name}。剧本专属规则与配将要点。${t.aliases.join('、')}。要点：${keep.join(' ')}`,
      evidence: ev,
    });
  }
  return cards;
}

/* --------------------------------------------------------------------- main */

function main() {
  const t0 = Date.now();
  const docs = loadCorpus();
  console.log(`[cards] 语料 ${docs.length} 篇`);

  const hg = read<any>('hero_guides.json');
  const entities = new Set<string>();
  for (const h of (hg.heroes ?? []) as any[]) entities.add(h.hero);
  for (const s of Object.values(SKILL_REGISTRY) as any[]) if (s?.name) entities.add(s.name);
  console.log(`[cards] 实体名 ${entities.size} 个，开始扫语料抽证据…`);

  const ev = new EvidenceIndex(docs, Array.from(entities));

  // ★ 前四类卡的生成路径保持不变（知乎语料不参与，见 loadZhihu 注释）
  const baseCards: Card[] = [...heroCards(ev), ...lineupCards(ev), ...skillCards(ev)];

  const zdocs = loadZhihu();
  const zhCards: Card[] = [...engineCatalogCards(), ...mechanicCards(zdocs), ...sceneCards(zdocs)];
  console.log(
    `[cards] 知乎语料 ${zdocs.length} 篇 → L0/L3 新卡 ${zhCards.length} 张` +
      (zdocs.length ? '' : '（缺 zhihu_articles.json，跳过；跑 node scripts/guides/zhihu_fetch.mjs 抓取）'),
  );

  const cards: Card[] = [...baseCards, ...zhCards];

  // 别名归一索引：卡名/别名/手工补丁 → 规范名
  // ⚠️ 只收前四类卡。mechanic/scene 的别名含「控制」「兵种」「属性加点」这类通用词，
  //    一旦进 normalize() 会把「控制队怎么组」改写成「控制与减益状态词典队怎么组」，检索直接崩。
  //    新卡靠 BM25 + entityBoost 命中，不需要进改写索引。
  const aliasIndex: Record<string, string> = {};
  for (const c of baseCards) {
    aliasIndex[c.name] = c.name;
    for (const a of c.aliases) aliasIndex[a] = c.name;
  }
  for (const [a, n] of Object.entries(ALIAS_PATCH)) {
    const target = baseCards.find((c) => c.name === n);
    if (target) {
      aliasIndex[a] = n;
      if (!target.aliases.includes(a)) target.aliases.push(a);
    }
  }
  // 玩家常省掉前缀字：「嘟嘟」指的是别名「大嘟嘟」。3 字以上别名补一个去首字变体（只进索引，不污染展示）
  for (const c of baseCards) {
    for (const a of [...c.aliases]) {
      if (a.length < 3) continue;
      const short = a.slice(1);
      if (short.length < 2) continue;
      if (!(short in aliasIndex)) aliasIndex[short] = c.name;
    }
  }

  const byType: Record<string, number> = {};
  for (const c of cards) byType[c.type] = (byType[c.type] ?? 0) + 1;
  const withEvidence = cards.filter((c) => c.evidence.length > 0).length;

  const out = {
    generatedAt: new Date().toISOString(),
    source: {
      docs: docs.length,
      heroes: read<any>('hero_guides.json').total,
      lineups: OFFICIAL_LINEUPS.length,
      skills: Object.keys(SKILL_REGISTRY).length,
      zhihu: zdocs.length,
    },
    total: cards.length,
    byType,
    withEvidence,
    aliasIndex,
    cards,
  };
  fs.writeFileSync(G('cards.json'), JSON.stringify(out, null, 1), 'utf8');
  console.log(
    `[cards] 输出 ${cards.length} 张（${Object.entries(byType)
      .map(([k, v]) => k + ':' + v)
      .join(' / ')}），有证据 ${withEvidence} 张，别名 ${Object.keys(aliasIndex).length} 条 → web/data/guides/cards.json`,
  );
  console.log(`[cards] 耗时 ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}

main();
