/**
 * 配将 Agent · 意图解析（Intent Parsing）
 * ---------------------------------------------------------------------------
 * 把一句自然语言（"我要一套高爆发主动队" / "给我配个能打菜的骑兵阵容"）
 * 解析成**结构化约束**，供候选生成与仿真评分使用。
 *
 * 设计原则（与 web/advisor 的 LLM Agent 互补，不是替代）：
 *   · 这里的解析是**确定性**的（同一句话永远同一结果），可单测、可复现；
 *   · LLM 版本在页面里（web/advisor），需要用户自填模型；
 *   · 本模块让「不配模型也能配将」成立 —— 零外部依赖、零 API key。
 *
 * 约束字段：
 *   - `archetype`  队伍原型（爆发/控制/续航/坦反/均衡）
 *   - `skillTags`  期望的战法机制标签（用于筛战法）
 *   - `troopTypes` 期望兵种（缺省不限）
 *   - `factions`   期望阵营（缺省不限）
 *   - `preferCore` 期望核心将（用户点名要的将）
 *   - `avoid`      排除的机制（用户不想要的）
 *   - `metric`     评分主指标（总伤 / 爆发 / 胜率）
 */
import type { TroopType } from '../../src/engine/types';
import { matchLineupAliases, isNegatedAt } from './lineupAlias';

/** 队伍原型 —— 决定用哪些战法标签加权、评分看哪个指标 */
export type Archetype = 'burst' | 'control' | 'sustain' | 'tank' | 'balanced';

/** 一个意图：解析结果 */
export interface Intent {
  /** 原话（回显用） */
  raw: string;
  archetype: Archetype;
  /** 期望的战法机制标签（命中则候选战法加分） */
  skillTags: string[];
  /** 排除的机制标签（命中则候选战法减分） */
  avoidTags: string[];
  troopTypes: TroopType[];
  factions: string[];
  /** 用户点名的将（必须进方案） */
  preferHeroes: string[];
  /**
   * 用户明确说**没有 / 不要**的将（绝不能出现在方案里）。
   *
   * 2026-10-27 加：用户说「我说我没有吕布，他还是给我配了吕布」——
   * 原来只做了 `text.includes(name)`，把「没有吕布」也当成点名，方向完全反了。
   */
  excludeHeroes: string[];
  /**
   * 用户点名的**成型体系**（`lineups.ts` 里的 id，如 `guilv_liumang` = 流氓队）。
   * 空数组 = 没点名。
   *
   * 2026-10-27 加：用户问「流氓队」，引擎却把 11 支官方队统统当起点跑、谁分高出谁，
   * 拿到的可能完全不是流氓队。点名了就必须**只出这套**（见 `eligibleLineups`）。
   */
  lineups: string[];
  /** 明确不要的机制关键词（用于「不要控制」这类否定表达） */
  negated: string[];
  /** 评分主指标 */
  metric: 'total' | 'burst' | 'balance';
  /** 命中的规则（可解释性：告诉用户「为什么这么理解」） */
  matched: string[];
}

/** 原型 → 机制标签偏好（核心机制命中则加分） */
const ARCHETYPE_TAGS: Record<Archetype, string[]> = {
  // 爆发：主动伤害 + 增伤 + 追击
  burst: ['damage', 'damage_boost', 'combo', 'trigger_boost', 'split', 'ignore_def'],
  // 控制：控制类 + 减伤（拖时间）
  control: ['confusion', 'hesitation', 'cowardice', 'rampage', 'siege', 'damage_reduce', 'panic', 'burning', 'unrest', 'sorcery'],
  // 续航：恢复 + 持续 + 洞察
  sustain: ['heal', 'first_aid', 'rest', 'insight', 'immunity', 'evasion', 'cover', 'counter'],
  // 坦反：防御 + 援护 + 嘲讽 + 减伤
  tank: ['defense_buff', 'buff_defense', 'cover', 'taunt', 'damage_reduce', 'retaliate', 'unrest'],
  // 均衡：什么都一点
  balanced: ['damage', 'damage_boost', 'damage_reduce', 'heal', 'buff_attack', 'buff_defense', 'buff_strategy'],
};

/** 原型 → 评分主指标 */
const ARCHETYPE_METRIC: Record<Archetype, 'total' | 'burst' | 'balance'> = {
  burst: 'burst',
  control: 'total',
  sustain: 'total',
  tank: 'balance',
  balanced: 'total',
};

/** 关键词 → 原型（顺序即优先级：先匹配到的原型胜出，但会累积标签） */
const ARCHETYPE_KEYWORDS: Array<{ arch: Archetype; words: string[] }> = [
  { arch: 'burst', words: ['爆发', '高伤', '输出', '秒杀', '速攻', '爆发力', '一刀', '秒'] },
  { arch: 'control', words: ['控制', '控制队', '眩晕', '混乱', '犹豫', '怯战', '暴走', '封锁', '禁锢', '缴械', '沉默', '拖延'] },
  { arch: 'sustain', words: ['续航', '回复', '恢复', '奶', '持久', '消耗战', '肉', '苟', '洞察', '免疫'] },
  { arch: 'tank', words: ['坦', '肉盾', '嘲讽', '援护', '反伤', '反击', '扛', '硬度', '前排'] },
];

/** 关键词 → 机制标签（用户点名某类机制时用） */
const TAG_KEYWORDS: Array<{ tag: string; words: string[] }> = [
  { tag: 'damage', words: ['伤害', '输出', '打伤害', '砍'] },
  { tag: 'damage_boost', words: ['增伤', '伤害提高', '输出提高'] },
  { tag: 'damage_reduce', words: ['减伤', '降伤', '免伤', '抗伤', '伤害降低'] },
  { tag: 'heal', words: ['治疗', '恢复', '回复', '奶'] },
  { tag: 'confusion', words: ['混乱'] },
  { tag: 'hesitation', words: ['犹豫'] },
  { tag: 'cowardice', words: ['怯战'] },
  { tag: 'rampage', words: ['暴走'] },
  { tag: 'siege', words: ['围困', '禁锢'] },
  { tag: 'evasion', words: ['规避', '闪避'] },
  { tag: 'insight', words: ['洞察'] },
  { tag: 'immunity', words: ['免疫', '净化', '驱散'] },
  { tag: 'cover', words: ['援护'] },
  { tag: 'taunt', words: ['嘲讽'] },
  { tag: 'counter', words: ['反击'] },
  { tag: 'combo', words: ['连击'] },
  { tag: 'split', words: ['分兵'] },
  { tag: 'trigger_boost', words: ['连携', '触发'] },
  { tag: 'buff_attack', words: ['加攻', '攻击提高', '攻击力'] },
  { tag: 'buff_defense', words: ['加防', '防御提高', '防御力'] },
  { tag: 'buff_strategy', words: ['加谋', '谋略提高', '谋略'] },
  { tag: 'speed_buff', words: ['加速', '速度提高', '抢先手'] },
  { tag: 'range_buff', words: ['距离', '攻击距离'] },
  { tag: 'rest', words: ['休整', '回血'] },
  { tag: 'panic', words: ['恐慌'] },
  { tag: 'burning', words: ['燃烧', '火攻'] },
  { tag: 'unrest', words: ['动摇', '逃兵'] },
];

/**
 * 「总词」→ 一组机制标签。
 * 「不要控制」里的"控制"是总词，要能同时命中混乱/犹豫/怯战/暴走/围困这些子标签，
 * 否则否定判定只对子词生效、总词漏掉（踩过的坑）。
 */
const UMBRELLA_WORDS: Array<{ words: string[]; tags: string[] }> = [
  { words: ['控制', '封锁', '禁锢', '缴械', '沉默'], tags: ['confusion', 'hesitation', 'cowardice', 'rampage', 'siege'] },
  { words: ['恢复', '治疗', '回复', '奶'], tags: ['heal', 'first_aid', 'rest'] },
  { words: ['输出', '伤害', '爆发'], tags: ['damage', 'damage_boost'] },
  { words: ['减伤', '抗伤', '免伤'], tags: ['damage_reduce'] },
  { words: ['嘲讽', '拉怪'], tags: ['taunt'] },
  { words: ['援护', '保护队友'], tags: ['cover'] },
  { words: ['反击', '反伤'], tags: ['counter', 'retaliate'] },
  { words: ['加速', '抢先手', '速度'], tags: ['speed_buff'] },
  { words: ['加攻', '攻击力'], tags: ['buff_attack'] },
  { words: ['加防', '防御力'], tags: ['buff_defense'] },
  { words: ['加谋', '谋略'], tags: ['buff_strategy'] },
];

/** 兵种关键词 */
const TROOP_KEYWORDS: Array<{ t: TroopType; words: string[] }> = [
  { t: 'cavalry', words: ['骑兵', '骑', '马'] },
  { t: 'archer', words: ['弓兵', '弓', '射手', '远程'] },
  { t: 'infantry', words: ['步兵', '步', '盾'] },
];

/** 阵营关键词（中文简称） */
const FACTION_KEYWORDS: Array<{ f: string; words: string[] }> = [
  { f: '蜀', words: ['蜀'] },
  { f: '魏', words: ['魏'] },
  { f: '吴', words: ['吴'] },
  { f: '群', words: ['群'] },
  { f: '汉', words: ['汉'] },
  { f: '晋', words: ['晋'] },
];

/**
 * 否定词 / 分句否定判定统一放在 `lineupAlias.ts`（体系名、武将名、机制词共用一套）。
 * 2026-10-27 补「没有 / 没 / 缺 / 少」：用户原话「我说我没有吕布，他还是给我配了吕布」
 * —— 原来「没有吕布」里的「吕布」被当成**点名**，而「没有」又不在否定词表里，两头都错。
 */

/**
 * 解析一句自然语言 → Intent。
 *
 * @param raw 用户原话
 * @param knownHeroNames 已实现武将名集合（用于识别"点名要某个将"）
 */
export function parseIntent(raw: string, knownHeroNames: Set<string> = new Set()): Intent {
  const text = raw.trim();
  const lower = text.toLowerCase();
  const matched: string[] = [];
  const negated: string[] = [];

  // ① 否定词检测：把出现在否定词之后（同一分句内）的机制关键词标为 negated
  const isNegated = (pos: number): boolean => isNegatedAt(text, pos);

  // ② 原型（**被否定的词不算** —— 「不要控制」不该被判成控制原型）
  let archetype: Archetype = 'balanced';
  const archHits: Array<{ arch: Archetype; word: string }> = [];
  for (const { arch, words } of ARCHETYPE_KEYWORDS) {
    for (const w of words) {
      const pos = lower.indexOf(w.toLowerCase());
      if (pos >= 0 && !isNegated(pos)) archHits.push({ arch, word: w });
    }
  }
  if (archHits.length > 0) {
    // 命中最多关键词的原型胜出；同数则按 ARCHETYPE_KEYWORDS 的顺序
    const tally = new Map<Archetype, number>();
    for (const h of archHits) tally.set(h.arch, (tally.get(h.arch) || 0) + 1);
    let best: Archetype = archHits[0].arch;
    let bestN = 0;
    for (const [a, n] of tally) {
      if (n > bestN) { best = a; bestN = n; }
    }
    archetype = best;
    matched.push(`原型「${ARCHETYPE_LABEL[archetype]}」（命中 ${archHits.filter((h) => h.arch === archetype).map((h) => h.word).join('/')}）`);
  }

  // ③ 机制标签（子词 + 总词）
  const tagHits: Array<{ tag: string; word: string; neg: boolean }> = [];
  for (const { tag, words } of TAG_KEYWORDS) {
    for (const w of words) {
      const pos = lower.indexOf(w.toLowerCase());
      if (pos >= 0) tagHits.push({ tag, word: w, neg: isNegated(pos) });
    }
  }
  // 总词：「控制」这类词同时命中它涵盖的子标签
  for (const { words, tags } of UMBRELLA_WORDS) {
    for (const w of words) {
      const pos = lower.indexOf(w.toLowerCase());
      if (pos < 0) continue;
      const neg = isNegated(pos);
      for (const t of tags) tagHits.push({ tag: t, word: w, neg });
    }
  }
  const skillTags: string[] = [];
  const avoidTags: string[] = [];
  for (const h of tagHits) {
    if (h.neg) {
      if (!avoidTags.includes(h.tag)) avoidTags.push(h.tag);
      if (!negated.includes(h.word)) negated.push(h.word);
    } else if (!skillTags.includes(h.tag)) {
      skillTags.push(h.tag);
    }
  }
  if (skillTags.length) matched.push(`期望机制 ${tagLabels(skillTags, 99).join('/')}`);
  if (avoidTags.length) matched.push(`排除机制 ${tagLabels(avoidTags, 99).join('/')}`);

  // ④ 兵种 / 阵营
  const troopTypes: TroopType[] = [];
  for (const { t, words } of TROOP_KEYWORDS) {
    if (words.some((w) => lower.includes(w.toLowerCase()))) troopTypes.push(t);
  }
  if (troopTypes.length) matched.push(`兵种 ${troopTypes.map((t) => TROOP_LABEL[t] ?? t).join('/')}`);

  const factions: string[] = [];
  for (const { f, words } of FACTION_KEYWORDS) {
    if (words.some((w) => lower.includes(w))) factions.push(f);
  }
  if (factions.length) matched.push(`阵营 ${factions.join('/')}`);

  // ⑤ 武将：区分「点名要」和「我没有 / 不要」
  //    ⚠️ 只看 `text.includes(name)` 会把「没有吕布」读成点名 —— 方向正好反了。
  const preferHeroes: string[] = [];
  const excludeHeroes: string[] = [];
  for (const name of knownHeroNames) {
    if (name.length < 2) continue;
    // 同一句话里可能多次提到（「不要吕布，但吕布的队友可以」）—— 任一位置被否定就算排除
    let pos = text.indexOf(name);
    let anyPositive = false;
    let anyNegative = false;
    while (pos >= 0) {
      if (isNegatedAt(text, pos)) anyNegative = true;
      else anyPositive = true;
      pos = text.indexOf(name, pos + name.length);
    }
    if (!anyPositive && !anyNegative) continue;
    if (anyPositive) preferHeroes.push(name);
    else excludeHeroes.push(name);
  }
  // 既点了名又说没有 → 以「没有」为准（用户否定意图更强）
  for (const n of excludeHeroes) {
    const i = preferHeroes.indexOf(n);
    if (i >= 0) preferHeroes.splice(i, 1);
  }
  if (preferHeroes.length) matched.push(`点名武将 ${preferHeroes.join('/')}`);
  if (excludeHeroes.length) matched.push(`排除武将 ${excludeHeroes.join('/')}（你说没有）`);

  // ⑤.5 点名的成型体系（黑话）：「流氓队」→ guilv_liumang
  //      这一步必须早于指标/标签补全 —— 点名了体系，引擎就只出这套队。
  const lineupHits = matchLineupAliases(text);
  const lineups = lineupHits.filter((h) => !h.negated).map((h) => h.id);
  if (lineups.length) {
    matched.push(`点名体系「${lineupHits.filter((h) => !h.negated).map((h) => h.alias).join('/')}」`);
  }
  const negatedLineups = lineupHits.filter((h) => h.negated);
  if (negatedLineups.length) {
    matched.push(`排除体系「${negatedLineups.map((h) => h.alias).join('/')}」`);
  }

  // ⑥ 指标：用户明说「爆发/总伤/均衡」时覆盖原型默认
  let metric = ARCHETYPE_METRIC[archetype];
  if (/均衡|全面|都行|随便/.test(text)) metric = 'balance';
  else if (/爆发|秒|速/.test(text)) metric = 'burst';

  // ⑦ 原型标签并入（用户没点名任何机制时才补；被否定的标签不进）
  if (skillTags.length === 0) {
    for (const t of ARCHETYPE_TAGS[archetype]) {
      if (!avoidTags.includes(t)) skillTags.push(t);
    }
  }
  // ⑧ 原型自己被否定了（"不要控制"）→ 不把它的标签当期望
  if (avoidTags.length > 0 && skillTags.length === 0) {
    for (const t of ARCHETYPE_TAGS[archetype]) {
      if (!avoidTags.includes(t) && t !== 'balanced') skillTags.push(t);
    }
    if (!skillTags.length) skillTags.push('damage');
  }

  return { raw: text, archetype, skillTags, avoidTags, troopTypes, factions, preferHeroes, excludeHeroes, lineups, negated, metric, matched };
}

/** 原型的中文标签 */
export const ARCHETYPE_LABEL: Record<Archetype, string> = {
  burst: '爆发输出',
  control: '控制封锁',
  sustain: '续航恢复',
  tank: '坦反嘲讽',
  balanced: '均衡通用',
};

/** 机制标签 → 中文（给知识检索用；rate-rag 文档里是中文词） */
/** 兵种中文（matched 文案用，不让内部枚举值裸露） */
export const TROOP_LABEL: Record<string, string> = {
  cavalry: '骑兵',
  archer: '弓兵',
  infantry: '步兵',
};

/** 评分主指标中文（网页 / CLI 展示用） */
export const METRIC_LABEL: Record<string, string> = {
  total: '总伤',
  burst: '爆发',
  balance: '均衡',
};

export const TAG_LABEL: Record<string, string> = {
  damage: '伤害',
  damage_boost: '增伤',
  damage_reduce: '减伤',
  heal: '恢复',
  confusion: '混乱',
  hesitation: '犹豫',
  cowardice: '怯战',
  rampage: '暴走',
  siege: '围困',
  evasion: '规避',
  insight: '洞察',
  immunity: '免疫',
  cover: '援护',
  taunt: '嘲讽',
  counter: '反击',
  combo: '连击',
  split: '分兵',
  trigger_boost: '连携',
  buff_attack: '加攻',
  buff_defense: '加防',
  buff_strategy: '加谋',
  speed_buff: '加速',
  range_buff: '距离',
  rest: '休整',
  panic: '恐慌',
  burning: '燃烧',
  unrest: '动摇',
  first_aid: '急救',
  sorcery: '妖术',
  // ── 2026-10-25 补：全库扫描发现 14 个 tag 没有中文映射，
  //    导致方案卡上直接显示 `curse` / `ignite` 这类内部标识（用户视角=bug）
  attack_buff: '加攻',
  defense_buff: '加防',
  strategy_buff: '加谋',
  buff_speed: '加速',
  debuff_attack: '减攻',
  debuff_defense: '减防',
  debuff_strategy: '减谋',
  debuff_speed: '减速',
  cowardice_immune: '免怯',
  no_attack: '禁攻',
  skill_range_buff: '加距离',
  curse: '诅咒',
  ignite: '点燃',
  morale_boost: '士气',
  ignore_def: '无视防御',
  split_guard: '分兵',
  retaliate: '反击',
  siege_attack: '攻城',
};

/** 把 tag 列表转成中文标签列表（去重、限长） */
export function tagLabels(tags: string[], limit = 5): string[] {
  const out: string[] = [];
  for (const t of tags) {
    const label = TAG_LABEL[t] ?? t;
    if (!out.includes(label)) out.push(label);
    if (out.length >= limit) break;
  }
  return out;
}
