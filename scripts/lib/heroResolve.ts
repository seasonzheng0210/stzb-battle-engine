/**
 * 武将名归一：把攻略原文里的「general」原始名 → heroId。
 * ---------------------------------------------------------------------------
 * 背景：guide_reg（_out_cbg/guide_reg/*.json）里每格武将的 `general` 字段是
 *   攻略原文的原始写法，形态五花八门：
 *     · 净名          「孙策」「刘备」「甘宁」
 *     · 带括号阵营    「司马炎(晋)」「貂蝉(群)」「弓诸葛(诸葛亮·弓)」
 *     · 带括号别名    「吕布(群·鬼吕)」
 *     · 前缀简称      「骑吕布」「群貂蝉」「SP赵云」「XP陆逊」「鬼吕」
 *     · 二选一        「群貂蝉 或 曹操」「赵云(普通赵云优先，sp赵云亦可)」
 *     · 组合名        「张机/刘备/甘宁」「关兴&张苞」
 *     · 空/队友未指明 「（队友未指明，克马超/张辽为核心爆发菜刀队）」
 *
 * 判据：以 heroId 为黄金标准（语料 slot 100% 有 heroIds，且同名多阵营/SP 卡
 *   都靠 id 区分）。归一失败不硬猜，标记 unresolved，交由上层人工裁定。
 */

import heroes from '../../web/data/heroes.json';
import heroAliases from '../../web/data/guides/hero_aliases.json';
import verifiedTeams from '../../web/data/guides/verified_teams.json';

interface Hero {
  id: string;
  name: string;
  uniqueName?: string;
  faction?: string;
  season?: string;
  troopType?: string;
}

const HEROES: Hero[] = (Array.isArray(heroes)
  ? heroes
  : ((heroes as any).heroes || (heroes as any).data || Object.values(heroes))) as Hero[];

const ALIASES: Record<string, { alias: string; heroId: string }[]> =
  (heroAliases as any).aliases ?? {};

/** 别名扁平表：alias → heroId（精确匹配用） */
const ALIAS_MAP: Map<string, string> = new Map();
for (const list of Object.values(ALIASES)) {
  for (const a of list) {
    if (a.alias && a.heroId) ALIAS_MAP.set(a.alias, a.heroId);
  }
}

/** 净名 → Hero[]（同名多阵营会有多条） */
const BY_NAME: Map<string, Hero[]> = new Map();
for (const h of HEROES) {
  if (!h.name) continue;
  if (!BY_NAME.has(h.name)) BY_NAME.set(h.name, []);
  BY_NAME.get(h.name)!.push(h);
}

/** uniqueName → Hero[]（SP/XP 卡可能和普通卡共用 uniqueName） */
const BY_UNIQUE: Map<string, Hero[]> = new Map();
for (const h of HEROES) {
  if (!h.uniqueName) continue;
  if (!BY_UNIQUE.has(h.uniqueName)) BY_UNIQUE.set(h.uniqueName, []);
  BY_UNIQUE.get(h.uniqueName)!.push(h);
}

/** 阵营 → heroId（净名 + 阵营消歧用） */
const FACTION: Record<string, string> = {
  '汉': '汉', '蜀': '蜀', '群': '群', '吴': '吴', '晋': '晋', '魏': '魏',
};

/**
 * 语料已用 heroId 映射：净名 → 语料里实际解析到的 heroId 集合。
 * 这是归一的「黄金参照」——语料早把每个武将名解析成了确定 heroId，
 * 同名多卡时跟着语料走（语料默认用主流普通卡），不自己猜。
 */
const CORPUS_NAME_TO_IDS: Map<string, Set<string>> = new Map();
/** 净名 → 语料里各 heroId 出现次数（用于「频次碾压才默认」） */
const CORPUS_ID_COUNT: Map<string, number> = new Map();
{
  const teams = (verifiedTeams as any).teams as any[];
  for (const v of teams) {
    for (const s of v.slots ?? []) {
      const id = s.heroIds?.[0];
      if (!id) continue;
      const nm = String(s.heroName ?? '').split(/[(（]/)[0].trim();
      if (!nm) continue;
      if (!CORPUS_NAME_TO_IDS.has(nm)) CORPUS_NAME_TO_IDS.set(nm, new Set());
      CORPUS_NAME_TO_IDS.get(nm)!.add(id);
      CORPUS_ID_COUNT.set(id, (CORPUS_ID_COUNT.get(id) ?? 0) + 1);
    }
  }
}

/**
 * 「频次碾压才默认」：净名多 id 时，若主流卡次数 ≥ 10 且是次高卡的 ≥ 10 倍，
 * 返回该主流 heroId；否则返回 null（不猜，保持 unresolved）。
 */
function defaultDominantId(ids: Set<string>): string | null {
  const arr = [...ids];
  if (arr.length < 2) return null;
  const sorted = arr
    .map((id) => ({ id, n: CORPUS_ID_COUNT.get(id) ?? 0 }))
    .sort((a, b) => b.n - a.n);
  const top = sorted[0];
  const second = sorted[1];
  if (top.n >= 10 && second.n > 0 && top.n >= second.n * 10) return top.id;
  return null;
}

export interface ResolveResult {
  /** 归一到的 heroId；unresolved 时为 null */
  heroId: string | null;
  /** 归一后的净名（展示用） */
  heroName: string;
  /** 归一依据（审计用） */
  reason: string;
}

/** 从括号里提取阵营（「司马炎(晋)」→「晋」；「吕布(群·鬼吕)」→「群」） */
function factionInParen(raw: string): string | null {
  const m = raw.match(/[（(]\s*([汉蜀群吴晋魏])/);
  return m ? m[1] : null;
}

/**
 * 从「连字符/中点前的阵营字」提取阵营（「群-荀彧」「汉.荀彧」「群 荀彧」→ 群）。
 * 用于剥装饰后的同名双卡消歧 —— 原文常把阵营写在名字前面当分隔用。
 */
function factionPrefixOf(raw: string): string | null {
  const m = raw.match(/^([汉蜀群吴晋魏])\s*[-·・.、\s]/);
  return m ? m[1] : null;
}

/**
 * 去掉括号及括号内杂注、去掉「或/二选一」后缀，得到候选净名
 */
function stripToName(raw: string): string {
  let s = raw;
  // 去掉括号内容（含全角半角）
  s = s.replace(/[（(].*?[）)]/g, '');
  // 二选一/组合：只取「或/、/,」之前的第一段
  s = s.split(/[或、/，,]/)[0];
  s = s.trim();
  return s;
}

/**
 * ★ 装饰词剥离（2026-12-13 新增）
 *
 * 从原文切块拿到的武将名常带前后缀噪声，直接查表必然落空：
 *   「武将袁绍主战法」  → 前缀「武将」+ 后缀「主战法」
 *   「-荀彧」/「孙权~」  → 前后标点
 *   「步·诸葛亮」       → 兵种前缀 + 中点
 *   「携带战法：袁绍」  → 说明词前缀
 * 这些都是**同一个武将**，剥掉噪声后仍应能归一 —— 属于「可修」而非「不可判」。
 *
 * ⚠️ 只剥**已知噪声词表**，不做启发式猜测；剥完仍查不到就照旧 unresolved。
 */
const NAME_PREFIX_NOISE = [
  '武将', '主将', '副将', '携带战法', '搭配', '推荐', '配置', '参考',
  '建议', '核心', '输出', '工具人', '辅助', '副将位',
];
const NAME_SUFFIX_NOISE = [
  '主战法', '战法', '携带战法', '推荐', '配置', '搭配', '玩法', '攻略', '配队',
];
/** 兵种/形态前缀（「步·诸葛亮」「骑吕布」里的 步/骑 —— 但「骑」有专门分支，别在这里剥） */
const TROOP_PREFIX = ['步', '骑', '弓', '盾', '枪'];

/**
 * 剥装饰词：返回若干候选净名（按可信度从高到低）。
 * 例：「武将袁绍主战法」→ ['袁绍']；「步·诸葛亮」→ ['诸葛亮']；「-荀彧」→ ['荀彧']
 */
function peelDecorations(raw: string): string[] {
  const out: string[] = [];
  const push = (s: string) => {
    const t = s.trim();
    if (t && !out.includes(t)) out.push(t);
  };

  let s = raw.trim();
  // ① 前后标点噪声
  s = s.replace(/^[\s\-–—~·・*•]+/, '').replace(/[\s\-–—~·・*•]+$/, '');
  // ② ★ 反复迭代剥离「前缀噪声」与「后缀噪声」，直到稳定
  //   「武将袁绍主战法」：先剥前缀「武将」→ 「袁绍主战法」→ 再剥后缀「主战法」→ 「袁绍」
  //   单趟剥离会因前后缀互相遮挡而漏掉，必须迭代到不动点。
  for (let round = 0; round < 4; round += 1) {
    const before = s;
    // 后缀噪声（长词优先，避免「战法」先于「主战法」被剥）
    for (const suf of NAME_SUFFIX_NOISE) {
      if (s.length > suf.length && s.endsWith(suf)) {
        s = s.slice(0, -suf.length).trim();
        break;
      }
    }
    // 前缀噪声
    for (const pre of NAME_PREFIX_NOISE) {
      if (s.length > pre.length && s.startsWith(pre)) {
        s = s.slice(pre.length).trim();
        break;
      }
    }
    if (s === before) break;
  }
  // ③ 兵种前缀 + 中点（「步·诸葛亮」「弓·周瑜」）
  for (const tp of TROOP_PREFIX) {
    if (s.length > tp.length + 1 && s.startsWith(tp) && /[·・:：\/]/.test(s[tp.length])) {
      s = s.slice(tp.length).replace(/^[·・:：\/\s]+/, '').trim();
      break;
    }
  }
  push(s);
  // ④ 说明词在前、名字在后（「携带战法：袁绍」→ 冒号后段）
  const colon = raw.split(/[:：]/).map((x) => x.trim()).filter(Boolean);
  if (colon.length > 1) {
    for (const g of colon.slice(1)) {
      let t = g;
      for (const suf of NAME_SUFFIX_NOISE) if (t.length > suf.length && t.endsWith(suf)) t = t.slice(0, -suf.length).trim();
      push(t);
    }
  }
  // ⑤ 中点分隔的多段（「步·诸葛亮」的第二段）
  const seg = raw.split(/[·・]/).map((x) => x.trim()).filter(Boolean);
  if (seg.length > 1) {
    for (const g of seg) {
      let t = g;
      for (const suf of NAME_SUFFIX_NOISE) if (t.length > suf.length && t.endsWith(suf)) t = t.slice(0, -suf.length).trim();
      push(t);
    }
  }
  return out;
}

/**
 * ★ 组合名检测（2026-12-13 新增，**安全闸**）
 *
 * 原文里「颜良文丑」「荀彧＆荀攸」这类**两个武将连写**的组合名，
 * 若当成单将去查表，轻则落空、重则**误配成另一个真武将**（如「颜良文丑」不含「颜良」全名时，
 * 前缀截断可能命中「颜良」→ 把双将队错记成单将队）。
 *
 * 判据：净名里能否切出 **≥2 个完整武将名**（连写或用 ＆/、/＆ 分隔）。
 * 命中 → 强制 unresolved（这类必须人工/规则裁定，不猜）。
 */
const COMBO_SPLIT_RE = /[＆&、,，/／+＋]/;
/** 组合名里常见的「连写」对（语料/别名里出现过的双将） */
function detectComboName(raw: string): string | null {
  const s = raw.trim();
  // 显式分隔符：任一侧能独立归一成武将 → 是组合名
  if (COMBO_SPLIT_RE.test(s)) {
    const parts = s.split(COMBO_SPLIT_RE).map((x) => x.trim()).filter(Boolean);
    const resolvable = parts.filter((p) => BY_NAME.has(stripToName(p)) || ALIAS_MAP.has(p));
    if (resolvable.length >= 2) return parts.join('/');
  }
  // 连写：「颜良文丑」= 「颜良」+「文丑」两个完整名
  const cands = [...BY_NAME.keys(), ...ALIAS_MAP.keys()].filter((n) => n.length >= 2);
  for (let i = 0; i < cands.length; i += 1) {
    const a = cands[i];
    if (!s.startsWith(a) || s.length <= a.length) continue;
    const rest = s.slice(a.length);
    if (BY_NAME.has(rest) || ALIAS_MAP.has(rest)) return `${a}/${rest}`;
    // 连写后可能还带兵种/阵营后缀（「颜良文丑骑」）
    for (const b of cands) {
      if (rest.startsWith(b) && b.length >= 2) return `${a}/${b}`;
    }
  }
  return null;
}

/**
 * 归一一个 general 原始名 → heroId。
 * 顺序：
 *   ① 别名表精确匹配（鬼吕/弓诸葛/春华/木鹿…）
 *   ② uniqueName 精确匹配（「吕布-汉-骑」）
 *   ③ 净名精确匹配：
 *        · 唯一 → 直接用
 *        · 多义 → 用括号阵营消歧；仍消不掉 → 标记 unresolved
 *   ④ 二选一/组合/空 → unresolved
 */
export function resolveHero(raw: string): ResolveResult {
  const trimmed = raw.trim();
  if (!trimmed) return { heroId: null, heroName: '', reason: '空' };

  // ★ 组合名安全闸（2026-12-13）：「颜良文丑」「荀彧＆荀攸」这类双将连写
  //   必须拦在最前面 —— 否则后面任何"前缀截断"分支都可能误配成单将。
  const combo = detectComboName(trimmed);
  if (combo) {
    return { heroId: null, heroName: combo, reason: `组合名(多将):${trimmed}` };
  }

  // ① 别名表精确匹配（鬼吕/弓诸葛/春华/木鹿/关妹…）
  if (ALIAS_MAP.has(trimmed)) {
    const id = ALIAS_MAP.get(trimmed)!;
    const h = HEROES.find((x) => x.id === id);
    return { heroId: id, heroName: h?.name ?? trimmed, reason: `别名表:${trimmed}` };
  }
  // ①b 别名带括号：先 strip 括号再查别名表（「弓诸葛(诸葛亮·弓)」→「弓诸葛」）
  {
    const bare = stripToName(trimmed);
    if (bare !== trimmed && ALIAS_MAP.has(bare)) {
      const id = ALIAS_MAP.get(bare)!;
      const h = HEROES.find((x) => x.id === id);
      return { heroId: id, heroName: h?.name ?? bare, reason: `别名(去括号):${bare}` };
    }
  }

  // ② uniqueName 精确匹配（「吕布-汉-骑」）
  if (BY_UNIQUE.has(trimmed) && BY_UNIQUE.get(trimmed)!.length === 1) {
    const h = BY_UNIQUE.get(trimmed)![0];
    return { heroId: h.id, heroName: h.name, reason: `uniqueName:${trimmed}` };
  }

  // ③ 语料已用 heroId 映射（黄金参照：跟着语料的既有解析走）
  const clean = stripToName(trimmed);
  if (clean && CORPUS_NAME_TO_IDS.has(clean)) {
    const ids = CORPUS_NAME_TO_IDS.get(clean)!;
    if (ids.size === 1) {
      const id = [...ids][0];
      const h = HEROES.find((x) => x.id === id);
      return { heroId: id, heroName: h?.name ?? clean, reason: `语料已用:${clean}` };
    }
    // 语料里同名多 id（真双版本）→ 用括号阵营消歧
    const fac = factionInParen(trimmed);
    if (fac) {
      const hit = [...ids].map((id) => HEROES.find((x) => x.id === id)).find((h) => h?.faction === fac);
      if (hit) return { heroId: hit.id, heroName: hit.name, reason: `语料+阵营:${clean}(${fac})` };
    }
    // 频次碾压才默认（主流卡 ≥10 且 ≥10 倍次高）
    const dom = defaultDominantId(ids);
    if (dom) {
      const h = HEROES.find((x) => x.id === dom);
      return { heroId: dom, heroName: h?.name ?? clean, reason: `频次碾压默认:${clean}` };
    }
    return {
      heroId: null,
      heroName: clean,
      reason: `语料多义未消歧:${clean}(${[...ids].join('/')})`,
    };
  }

  // ④ heroes 净名精确匹配（语料没收录的卡，兜底）
  if (clean && BY_NAME.has(clean)) {
    const list = BY_NAME.get(clean)!;
    if (list.length === 1) {
      return { heroId: list[0].id, heroName: list[0].name, reason: `净名唯一:${clean}` };
    }
    const fac = factionInParen(trimmed);
    if (fac) {
      const hit = list.find((h) => h.faction === fac);
      if (hit) return { heroId: hit.id, heroName: hit.name, reason: `净名+阵营:${clean}(${fac})` };
    }
    return {
      heroId: null,
      heroName: clean,
      reason: `净名多义未消歧:${clean}(${list.map((h) => h.id).join('/')})`,
    };
  }

  // ⑤ 前缀归一：骑吕布/群貂蝉/汉吕布 → 阵营前缀 + 净名
  const pref = trimmed.match(/^(骑|群|汉|蜀|魏|晋|吴)(.+)$/);
  if (pref) {
    const fac = pref[1];
    // 2026-12-16：前缀后的余串也要先剥括号/二选一（「群貂蝉(网红)」「群貂蝉/妲己」→ 貂蝉）
    const nm = stripToName(pref[2]) || pref[2].trim();
    // 「骑」是兵种不是阵营：骑吕布 → 骑兵吕布（h3 汉·骑 / h10 群·骑），优先语料频次
    if (fac === '骑') {
      if (BY_NAME.has(nm)) {
        const list = BY_NAME.get(nm)!;
        // 只认「已上线」骑兵卡：h10(群·鬼吕) isRelease=false 未上线，排除后骑吕布唯一对应 h3
        const cav = list.filter((h) => h && (h as any).troopType === 'cavalry' && (h as any).isRelease !== false);
        if (cav.length === 1) return { heroId: cav[0].id, heroName: cav[0].name, reason: `骑前缀(兵种唯一):${trimmed}` };
        // 多张骑兵：按语料频次选主流
        if (cav.length > 1) {
          const dom = [...new Set(cav.map((h) => h.id))];
          const d = defaultDominantId(new Set(dom));
          if (d) { const h = HEROES.find((x) => x.id === d); return { heroId: d, heroName: h?.name ?? nm, reason: `骑前缀(频次):${trimmed}` }; }
        }
      }
    }
    if (CORPUS_NAME_TO_IDS.has(nm)) {
      const ids = CORPUS_NAME_TO_IDS.get(nm)!;
      const hit = [...ids].map((id) => HEROES.find((x) => x.id === id)).find((h) => h?.faction === fac);
      if (hit) return { heroId: hit.id, heroName: hit.name, reason: `前缀阵营:${trimmed}` };
    }
    if (BY_NAME.has(nm)) {
      const list = BY_NAME.get(nm)!;
      const hit = list.find((h) => h.faction === fac);
      if (hit) return { heroId: hit.id, heroName: hit.name, reason: `前缀阵营:${trimmed}` };
      if (list.length === 1) return { heroId: list[0].id, heroName: list[0].name, reason: `前缀(唯一):${trimmed}` };
    }
  }

  // ⑤b 连字符/中点分隔的阵营前缀（「群-荀彧」「群.荀彧」「蜀·张飞」）
  {
    const sep = trimmed.match(/^([汉蜀群吴晋魏])\s*[-–—·・.、/／]\s*(.+)$/);
    if (sep) {
      const fac = sep[1];
      const nm = sep[2].trim();
      if (CORPUS_NAME_TO_IDS.has(nm)) {
        const ids = CORPUS_NAME_TO_IDS.get(nm)!;
        const hit = [...ids].map((id) => HEROES.find((x) => x.id === id)).find((h) => h?.faction === fac);
        if (hit) return { heroId: hit.id, heroName: hit.name, reason: `分隔阵营:${trimmed}` };
      }
      if (BY_NAME.has(nm)) {
        const list = BY_NAME.get(nm)!;
        const hit = list.find((h) => h.faction === fac);
        if (hit) return { heroId: hit.id, heroName: hit.name, reason: `分隔阵营:${trimmed}` };
      }
    }
  }

  // ⑥ SP/XP 前缀卡精确（SP赵云/XP陆逊 → name 精确匹配）
  if (/^(SP|XP|sp|xp)/.test(trimmed) && BY_NAME.has(trimmed)) {
    const list = BY_NAME.get(trimmed)!;
    if (list.length === 1) return { heroId: list[0].id, heroName: list[0].name, reason: `SP/XP卡:${trimmed}` };
  }

  // ⑦ XP/SP 前缀卡响应净名（「马良」→ XP马良，若净名唯一对应）
  if (clean && !BY_NAME.has(clean)) {
    const xp = BY_NAME.get('XP' + clean) ?? BY_NAME.get('SP' + clean);
    if (xp && xp.length === 1) {
      return { heroId: xp[0].id, heroName: xp[0].name, reason: `XP/SP净名:${clean}` };
    }
  }

  // ⑧ ★ 装饰词剥离后重试（2026-12-13 新增）
  //   「武将袁绍主战法」/「-荀彧」/「步·诸葛亮」/「携带战法：袁绍」
  //   —— 剥掉前后缀噪声后仍是同一个武将，属于「可修」而非「不可判」。
  //   逐个候选重试完整匹配链（别名 → 语料 → 净名 → 前缀），命中即返回。
  for (const cand of peelDecorations(trimmed)) {
    if (!cand || cand === trimmed || cand === clean) continue;
    // 组合名候选直接跳过（不能靠剥噪声把双将拆成单将）
    if (detectComboName(cand)) continue;
    if (ALIAS_MAP.has(cand)) {
      const id = ALIAS_MAP.get(cand)!;
      const h = HEROES.find((x) => x.id === id);
      return { heroId: id, heroName: h?.name ?? cand, reason: `剥装饰+别名:${cand}` };
    }
    if (CORPUS_NAME_TO_IDS.has(cand)) {
      const ids = CORPUS_NAME_TO_IDS.get(cand)!;
      if (ids.size === 1) {
        const id = [...ids][0];
        const h = HEROES.find((x) => x.id === id);
        return { heroId: id, heroName: h?.name ?? cand, reason: `剥装饰+语料:${cand}` };
      }
      const fac = factionInParen(trimmed);
      if (fac) {
        const hit = [...ids].map((id) => HEROES.find((x) => x.id === id)).find((h) => h?.faction === fac);
        if (hit) return { heroId: hit.id, heroName: hit.name, reason: `剥装饰+语料阵营:${cand}(${fac})` };
      }
    }
    if (BY_NAME.has(cand)) {
      const list = BY_NAME.get(cand)!;
      if (list.length === 1) {
        return { heroId: list[0].id, heroName: list[0].name, reason: `剥装饰+净名唯一:${cand}` };
      }
      // 同名双卡：装饰词里可能带阵营线索（「群-荀彧」「汉荀彧」）——用它消歧
      const fac = factionInParen(trimmed) ?? factionPrefixOf(trimmed) ?? factionPrefixOf(cand);
      if (fac) {
        const hit = list.find((h) => h.faction === fac);
        if (hit) return { heroId: hit.id, heroName: hit.name, reason: `剥装饰+净名阵营:${cand}(${fac})` };
      }
      // 语料频次碾压
      const dom = defaultDominantId(new Set(list.map((h) => h.id)));
      if (dom) {
        const h = HEROES.find((x) => x.id === dom);
        return { heroId: dom, heroName: h?.name ?? cand, reason: `剥装饰+频次碾压:${cand}` };
      }
    }
  }

  return { heroId: null, heroName: clean || trimmed, reason: `未知:${trimmed}` };
}
