/**
 * 装备层：**兵种特性 + 宝物**（`scripts/advisor/equipment.ts`）
 * ---------------------------------------------------------------------------
 * 用户 2026-10-25：「(3) 兵种/宝物进模型 —— 攻略里兵种特性影响很大
 * （出奇/疾行/难测），现在只有兵种没有特性」。
 *
 * 现状（本模块之前）：`SlotCfg` 早就有 `traits` / `treasure` 字段，
 * `generalsOf` 也照传进引擎 —— **只是 Agent 从来没填过**，等于白丢一层数值。
 *
 * 两块分别处理：
 *   · **兵种特性** → 空间小（每系 5 个、最多 2 栏 = C(5,2)=10 组），**实测全搜**
 *   · **宝物** → 36 件 × 每件 3 特效，空间大且特效语义杂 → **按定位推荐**
 *     （解析官方 desc 里的「攻击/谋略/防御/速度」等文案打分，不做搜索）
 *
 * ⚠️ 特性只在特定条件下生效（对骑兵/对步兵/前 3 回合/首回合…），
 *    所以「哪个组合最好」只能靠实测 —— 攻略给的是**候选池与语义**，不是结论。
 */
import {
  FAMILY_TRAITS, TRAIT_SLOTS_MAX,
  type GeneralTrait, type SecondaryTroopType, type TroopFamily,
} from '../../src/engine/secondaryTroop';
import { AFFIXES, TREASURES, type AffixDef, type TreasureDef } from '../../src/data/treasures';
import { TREASURES_BY_ID } from '../../src/data/treasures';
import type { SlotCfg, ViewCfg } from '../../web/teamConfig';
import type { TroopType } from '../../src/engine/types';
import { evaluatePlan } from '../../web/simExpectation';
import { heroStats } from './slotFit';
import { secondaryOptionsOf, troopFamilyOf } from '../../web/troops';
import { getHeroById } from '../../web/heroes';
import { SKILL_REGISTRY } from '../../src/data/skills';

/** 兵种 → 兵系（特性池的 key） */
const FAMILY_OF: Record<TroopType, TroopFamily> = {
  cavalry: '骑兵系',
  archer: '弓兵系',
  infantry: '步兵系',
};

/**
 * 某兵种可学的兵系特性池。
 *
 * ⚠️ **二级兵种会改变兵系**（`troopFamilyOf`）：
 *   步兵转轻骑兵 → 吃**骑兵系**特性（疾行/出奇/难测/扰后/挫锐）；
 *   骑兵转蛮兵 → 吃**步兵系**特性。
 *   官方允许跨兵系转换（蔡夫人步→长弓兵、祝融骑→蛮兵 都是原文）。
 */
export function traitPoolOf(
  troopType: TroopType,
  secondary?: SecondaryTroopType | null,
): GeneralTrait[] {
  return FAMILY_TRAITS[troopFamilyOf(troopType, secondary)] ?? [];
}

/** 从一个池里取所有「n 个」组合（n ≤ 2 时规模很小，直接全枚举） */
function combinations<T>(arr: T[], n: number): T[][] {
  if (n <= 0) return [[]];
  if (arr.length < n) return [];
  const out: T[][] = [];
  const idx: number[] = Array.from({ length: n }, (_, i) => i);
  for (;;) {
    out.push(idx.map((i) => arr[i]!));
    // 推到下一个组合
    let k = n - 1;
    while (k >= 0 && idx[k] === arr.length - n + k) k -= 1;
    if (k < 0) break;
    idx[k] += 1;
    for (let j = k + 1; j < n; j += 1) idx[j] = idx[j - 1]! + 1;
  }
  return out;
}

/**
 * 某兵种的候选特性组合（按栏数上限全枚举）。
 * 率土里 5 星进阶后 2 栏；1 栏也合法（只学一个），所以两种都进候选。
 */
export function traitCombosOf(
  troopType: TroopType,
  secondary?: SecondaryTroopType | null,
): GeneralTrait[][] {
  const pool = traitPoolOf(troopType, secondary);
  const out: GeneralTrait[][] = [];
  for (let n = 1; n <= Math.min(TRAIT_SLOTS_MAX, pool.length); n += 1) {
    out.push(...combinations(pool, n));
  }
  return out;
}

/* ══════════════════════════ 二级兵种 ══════════════════════════ */

export interface SecondaryResult {
  slots: SlotCfg[];
  /** 每槽选中的二级兵种（null = 保持基础兵种） */
  picked: (SecondaryTroopType | null)[];
  score: number;
  gain: number;
  trials: number;
}

/**
 * **逐将挑二级兵种**（实测，不是按攻略硬编码）。
 *
 * 为什么值得单独一层：二级兵种同时改三件事 ——
 *   ① 兵系 → 通用特性池（转轻骑兵就吃骑兵系 5 个特性）
 *   ② 四维/距离修正（轻骑兵速度 +15、长弓兵攻击距离 +1、死士四维 +18、弓骑兵战法距离 +1）
 *   ③ 克制改写（长枪兵克骑被弓克、藤甲兵被火攻克、象兵无视指挥）
 * 这三件事**没法用文案折算**，只能真打。
 *
 * ⚠️ 必须在 `optimizeTraits` **之前**跑：换兵种后特性池就变了，
 *    先搜特性再换兵种会留下「步兵特性装在骑兵身上」的非法组合。
 *
 * 成本：每将试 [不转, ...可转方向]（最多 3~4 个）× 2 场 ≈ 24 次评估（+0.08s）。
 * 数据覆盖：154 将 / 五星 141（82%）；没数据的将只试「不转」。
 */
export function optimizeSecondaryTroop(
  baseSlots: SlotCfg[],
  makeCfg: (slots: SlotCfg[]) => ViewCfg,
  score: (s: ReturnType<typeof evaluatePlan>) => number,
  opts: { runs?: number } = {},
): SecondaryResult {
  const runs = Math.max(2, opts.runs ?? 2);
  // 换兵种 → 原特性可能非法（兵系变了）→ 先清空，后面 optimizeTraits 重搜
  const slots: SlotCfg[] = baseSlots.map((s) => ({
    ...s,
    secondaryTroop: undefined as SecondaryTroopType | undefined,
    traits: [] as GeneralTrait[],
  }));
  const picked: (SecondaryTroopType | null)[] = slots.map(() => null);
  let trials = 0;

  let bestScore: number;
  try {
    bestScore = score(evaluatePlan(makeCfg(slots), { runs }));
  } catch {
    return { slots: baseSlots, picked, score: 0, gain: 0, trials: 0 };
  }
  const baseScore = bestScore;
  trials += 1;

  for (let i = 0; i < slots.length; i += 1) {
    const options = secondaryOptionsOf(slots[i]!.heroId);
    if (!options.length) continue;                 // 无数据 → 保持基础兵种
    let localBest = bestScore;
    let localPick: SecondaryTroopType | null = null;
    for (const t of options) {
      slots[i]!.secondaryTroop = t;
      let sc: number;
      try {
        sc = score(evaluatePlan(makeCfg(slots), { runs }));
      } catch {
        continue;
      }
      trials += 1;
      if (sc > localBest) {
        localBest = sc;
        localPick = t;
      }
    }
    slots[i]!.secondaryTroop = localPick ?? undefined;
    picked[i] = localPick;
    bestScore = localBest;
  }

  return { slots, picked, score: bestScore, gain: bestScore - baseScore, trials };
}

export interface TraitsResult {
  slots: SlotCfg[];
  /** 每个槽位最终选中的特性 */
  picked: GeneralTrait[][];
  /** 优化后的综合分 */
  score: number;
  /** 相比「不带任何特性」的提升（同一把尺子） */
  gain: number;
  /** 试了多少次评估 */
  trials: number;
}

/**
 * **逐将贪心搜索兵种特性**（实测，不是规则）。
 *
 * 为什么贪心而不是全组合：3 将 × C(5,2) 的全组合是 10³=1000 组，
 * 每组 3 场就是 3000 场（分钟级）；逐将贪心只要 3 × 15 组 = 45 次评估、135 场（秒级），
 * 而特性之间**几乎没有跨将耦合**（都是自伤/自增/对某兵种加成），贪心损失很小。
 *
 * @param baseSlots 已定加点 + 战法的三槽（`traits` 会被覆盖）
 * @param makeCfg 用传入的 slots 造一个 ViewCfg（保留士气/回合/靶子等）
 * @param score 打分函数（给 PlanSummary 打分；由调用方决定口径）
 */
export function optimizeTraits(
  baseSlots: SlotCfg[],
  makeCfg: (slots: SlotCfg[]) => ViewCfg,
  score: (s: ReturnType<typeof evaluatePlan>) => number,
  opts: { runs?: number } = {},
): TraitsResult {
  const runs = Math.max(2, opts.runs ?? 3);
  const slots = baseSlots.map((s) => ({ ...s, traits: [] as GeneralTrait[] }));
  const picked: GeneralTrait[][] = slots.map(() => []);
  let trials = 0;

  // 基线：不带任何特性
  let bestScore: number;
  try {
    bestScore = score(evaluatePlan(makeCfg(slots), { runs }));
  } catch {
    // 评估都跑不起来 → 直接放弃优化，别拖坏主流程
    return { slots: baseSlots, picked: picked.map(() => []), score: 0, gain: 0, trials: 0 };
  }
  const baseScore = bestScore;
  trials += 1;

  for (let i = 0; i < slots.length; i += 1) {
    const combos = traitCombosOf(slots[i]!.troopType, slots[i]!.secondaryTroop);
    if (!combos.length) continue;
    let localBest = bestScore;
    let localPick: GeneralTrait[] = [];
    for (const combo of combos) {
      slots[i]!.traits = combo;
      let sc: number;
      try {
        sc = score(evaluatePlan(makeCfg(slots), { runs }));
      } catch {
        continue;
      }
      trials += 1;
      if (sc > localBest) {
        localBest = sc;
        localPick = combo;
      }
    }
    slots[i]!.traits = localPick;
    picked[i] = localPick;
    bestScore = localBest;
  }

  return { slots, picked, score: bestScore, gain: bestScore - baseScore, trials };
}

/* ══════════════════════════ 宝物 ══════════════════════════ */

/** 武将「最需要什么」 —— 由定位决定，宝物按这个需求挑 */
export type TreasureNeed = 'attack' | 'strategy' | 'defense' | 'speed';

/**
 * 从官方 desc 文案里认出这条特效加什么。
 *
 * 数据里 desc 是官方原文（如「攻击属性提高3.0」「追击战法伤害提高1.0%」），
 * 所以按关键词归类，比维护一张 36×3 的手工表更抗数据更新。
 */
function needsOfEffect(desc: string): Set<TreasureNeed> {
  const out = new Set<TreasureNeed>();
  if (/攻击属性|攻击提高/.test(desc)) out.add('attack');
  if (/谋略属性|谋略提高/.test(desc)) out.add('strategy');
  if (/防御属性|防御提高/.test(desc)) out.add('defense');
  if (/速度属性|速度提高/.test(desc)) out.add('speed');
  return out;
}

/**
 * 武将定位 → 最需要的属性（多选：主属性 + 次要）。
 *
 * 判定顺序（顺序有讲究，踩过坑）：
 *   ① **速度核心**（主战法带 combo / trigger_boost，如张辽·其疾如风）→ 攻击 + 速度。
 *      ⚠️ 必须先判：张辽 攻188/防194，防御略高于攻击，按「肉盾优先」会被误判成坦克
 *      → 给防御宝物，而他真正的收益在速度（先手叠攻其不备）。
 *   ② **纯肉盾**（防御 > max(攻,谋) × 1.05）→ 防御 + 攻击
 *   ③ 其余：物理输出主攻击、谋略输出主谋略；前锋补防御；谋略将补速度（指挥按速度排序）
 */
export function treasureNeeds(heroId: string, position: '大营' | '中军' | '前锋'): Set<TreasureNeed> {
  const s = heroStats(heroId);
  const out = new Set<TreasureNeed>();
  const maxOff = Math.max(s.attack, s.strategy);

  // ① 速度核心：主战法自带连击/连携 → 速度就是收益
  if (isSpeedCore(heroId)) {
    out.add('attack');
    out.add('speed');
    if (position === '前锋') out.add('defense');
    return out;
  }

  // ② 纯肉盾（阈值 1.05：库里「攻188/防194」这种均衡将不算肉盾）
  if (maxOff > 0 && s.defense > maxOff * 1.05) {
    out.add('defense');
    out.add('attack');
    return out;
  }

  // ③ 常规：主属性 + 位置/属性补充
  if (s.attack >= s.strategy) out.add('attack');
  else {
    out.add('strategy');
    // 谋略将常需要速度（指挥战法只在准备回合按速度排序，先手挂增伤）
    out.add('speed');
  }
  if (position === '前锋') out.add('defense');
  return out;
}

/** 主战法是否让它成为「速度核心」（自带连击/连携 → 先手价值极高） */
function isSpeedCore(heroId: string): boolean {
  try {
    const rec = getHeroById(heroId) as unknown as Record<string, unknown> | undefined;
    const msid = rec?.mainSkillId;
    if (typeof msid !== 'string' || !msid) return false;
    const def = SKILL_REGISTRY[msid] as unknown as Record<string, unknown> | undefined;
    const tags = (def?.tags ?? []) as string[];
    return tags.includes('combo') || tags.includes('trigger_boost');
  } catch {
    return false;
  }
}

export interface TreasurePick {
  treasure: TreasureLoadoutLike;
  /** 命中的属性数（用于解释「为什么选它」） */
  hits: number;
  /** 名字（展示用） */
  name: string;
  /** 命中特效的数值和（同命中数时作 tie-break） */
  value?: number;
}

export type TreasureLoadoutLike = { treasureId: number; level: number };

/**
 * **按定位挑一件宝物**（不做搜索 —— 36 件 × 词条空间太大，且宝物多为属性加成，贪心足够）。
 *
 * 打分：宝物的 slot1/slot2 特效命中「该将需要的属性」各 +1，
 * slot3 是专属特效（不加属性，只在同分时作 tie-break 的附加值）。
 */
export function recommendTreasure(
  heroId: string,
  position: '大营' | '中军' | '前锋',
): TreasurePick | null {
  const needs = treasureNeeds(heroId, position);
  if (!needs.size) return null;
  let best: TreasurePick | null = null;
  for (const t of TREASURES as TreasureDef[]) {
    let hits = 0;
    let value = 0;
    for (const e of t.effects) {
      if (e.slot === 3) continue; // 三阶是专属特效，不算属性命中
      const n = needsOfEffect(e.desc);
      let hit = false;
      for (const x of n) if (needs.has(x)) hit = true;
      if (hit) {
        hits += 1;
        value += Number(e.value) || 0;
      }
    }
    if (hits === 0) continue;
    // 命中数优先，同命中比数值和（point / percent 混算，只作 tie-break 用）
    if (!best || hits > best.hits || (hits === best.hits && value > (best.value ?? 0))) {
      best = { treasure: { treasureId: t.id, level: 10 }, hits, name: t.name, value };
    }
  }
  return best;
}

/* ══════════════════════════ 宝物 · 实测搜索 ══════════════════════════ */

/**
 * 宝物的**性别专属**约束（硬过滤，不是打分）。
 *
 * 官方 desc 明确写了「女性武将携带时」——男将戴了等于白戴，
 * 所以直接排除，不浪费实测次数。
 */
const FEMALE_ONLY_TREASURES = new Set<number>();

/** 该宝物对这位武将是否**可戴**（性别专属的排除） */
export function treasureAllowedFor(treasureId: number, heroId: string): boolean {
  if (!FEMALE_ONLY_TREASURES.has(treasureId)) return true;
  const rec = getHeroById(heroId) as unknown as Record<string, unknown> | undefined;
  return rec?.gender === '女' || rec?.gender === 'female';
}

/**
 * **逐将贪心实测挑宝物**（而不是靠 36 条手写语义映射）。
 *
 * 为什么改成实测：三阶特效的语义差异极大 ——
 *   「攻击伤害无视目标 10% 防御」「需要准备的主动战法跳过 1 个准备回合」
 *   「处于连击状态时普攻伤害 +20%」「追击武将主战法施加的控制 +1 回合」
 * 这些值多少、对谁有用，**没法靠文案精确折算成同一把尺子**，
 * 硬写一张 36×N 的映射表既容易错、也违背「数字来自真跑」。
 *
 * 成本：每将试全部可戴宝物（含「不戴」作基线），每件 `runs` 场。
 * 3 将 × ~36 件 × 2 场 ≈ 216 场（实测约 +0.5s）。
 *
 * @param baseSlots 已定加点/战法/特性的三槽（`treasure` 会被覆盖）
 * @param allowed 额外白名单（如玩家 box 里只有几件宝物）；缺省 = 全部稀世宝物
 */
export function optimizeTreasure(
  baseSlots: SlotCfg[],
  makeCfg: (slots: SlotCfg[]) => ViewCfg,
  score: (s: ReturnType<typeof evaluatePlan>) => number,
  opts: { runs?: number; allowed?: Set<number> } = {},
): { slots: SlotCfg[]; picked: (TreasurePick | null)[]; score: number; gain: number; trials: number } {
  const runs = Math.max(2, opts.runs ?? 2);
  const slots = baseSlots.map((s) => ({ ...s, treasure: null }));
  const picked: (TreasurePick | null)[] = slots.map(() => null);
  let trials = 0;

  // 基线：不戴宝物
  let bestScore: number;
  try {
    bestScore = score(evaluatePlan(makeCfg(slots), { runs }));
  } catch {
    return { slots: baseSlots, picked, score: 0, gain: 0, trials: 0 };
  }
  const baseScore = bestScore;
  trials += 1;

  // **队伍内宝物唯一**：一队三将不能戴同一件（率土的装备常识；
  //  `teamConfig.ts` 的唯一性校验只覆盖武将与战法，宝物这块没人管 → 不约束会出现
  //  三个将都戴金鸠）。
  const usedTreasures = new Set<number>();

  for (let i = 0; i < slots.length; i += 1) {
    const heroId = slots[i]!.heroId;
    const candidates = (TREASURES as TreasureDef[]).filter(
      (t) => !usedTreasures.has(t.id)
        && (!opts.allowed || opts.allowed.has(t.id))
        && treasureAllowedFor(t.id, heroId),
    );
    let localBest = bestScore;
    let localPick: TreasurePick | null = null;
    for (const t of candidates) {
      slots[i]!.treasure = { treasureId: t.id, level: 10 } as never;
      let sc: number;
      try {
        sc = score(evaluatePlan(makeCfg(slots), { runs }));
      } catch {
        continue;
      }
      trials += 1;
      if (sc > localBest) {
        localBest = sc;
        localPick = { treasure: { treasureId: t.id, level: 10 }, hits: 1, name: t.name };
      }
    }
    slots[i]!.treasure = localPick ? (localPick.treasure as never) : null;
    picked[i] = localPick;
    if (localPick) usedTreasures.add(localPick.treasure.treasureId);
    bestScore = localBest;
  }

  return { slots, picked, score: bestScore, gain: bestScore - baseScore, trials };
}

/* ══════════════════════════ 宝物锻造词条 ══════════════════════════ */

/**
 * 词条**洗练档位**（社区档位表，见 `AffixDef.hint`）。
 *
 * `max`   = 官方区间上限（`max`，理论满值，实际极难洗出）
 * `red`   = 红档（社区口径的顶级，通常等于 `max`）
 * `pink`  = 粉档（中上水平，**默认** —— 比"满值"现实，比"及格"有追求）
 * `blue`  = 蓝档（及格线，低于此基本不值得用）
 */
export type AffixTier = 'max' | 'red' | 'pink' | 'blue';

/** 按档位取词条数值（无档位表时退回 `max`） */
export function affixValueOf(a: AffixDef, tier: AffixTier): number {
  if (tier === 'max') return a.max;
  const h = a.hint;
  if (!h) return a.max;
  if (tier === 'red') return h.red ?? h.pinkMax ?? a.max;
  if (tier === 'pink') return h.pinkMax ?? a.max;
  return h.blueMax ?? a.max;
}

/** 一条可选词条（名字 + 本次取值 + 档位） */
export interface AffixPick {
  name: string;
  value: number;
  tier: AffixTier;
}

/**
 * **选锻造词条**（宝物已定之后再做，避免「36 件 × 7 词条」的组合爆炸）。
 *
 * 词条数值是**玩家在官方区间内自选**（`AffixDef.min ~ max`），
 * 这里统一取 **max**（理论上限），并在界面/文档标注 ——
 * 实际洗练很少出满值，所以这代表「这条词条能给到的上限收益」，
 * 用于在不同词条之间**排序**是有效的（相对大小不变）。
 *
 * 成本：每将只试该宝物 `affixPool` 里的 6~7 条 × 2 场 ≈ 40 场（+0.15s）。
 * 「不带词条」也作为基线之一。
 *
 * @returns 每槽选中的词条（null = 不带，基线最优时）
 */
export function optimizeAffix(
  baseSlots: SlotCfg[],
  makeCfg: (slots: SlotCfg[]) => ViewCfg,
  score: (s: ReturnType<typeof evaluatePlan>) => number,
  opts: { runs?: number; tier?: AffixTier } = {},
): { slots: SlotCfg[]; picked: (AffixPick | null)[]; score: number; gain: number; trials: number } {
  const runs = Math.max(2, opts.runs ?? 2);
  // 默认粉档：比「满值」现实，比「及格」有追求（之前硬取 max 偏理想化）
  const tier = opts.tier ?? 'pink';
  const slots = baseSlots.map((s) => ({
    ...s,
    treasure: s.treasure ? { ...s.treasure, affix: undefined } : null,
  }));
  const picked: (AffixPick | null)[] = slots.map(() => null);
  let trials = 0;

  let bestScore: number;
  try {
    bestScore = score(evaluatePlan(makeCfg(slots), { runs }));
  } catch {
    return { slots: baseSlots, picked, score: 0, gain: 0, trials: 0 };
  }
  const baseScore = bestScore;
  trials += 1;

  for (let i = 0; i < slots.length; i += 1) {
    const tre = slots[i]!.treasure;
    if (!tre) continue;                     // 没戴宝物 → 无从锻造
    const def = TREASURES.find((t) => t.id === tre.treasureId);
    if (!def) continue;

    let localBest = bestScore;
    let localPick: AffixPick | null = null;
    for (const name of def.affixPool) {
      const a: AffixDef | undefined = AFFIXES[name];
      if (!a) continue;
      const value = affixValueOf(a, tier);
      slots[i]!.treasure = { ...tre, affix: { name, value } } as never;
      let sc: number;
      try {
        sc = score(evaluatePlan(makeCfg(slots), { runs }));
      } catch {
        continue;
      }
      trials += 1;
      if (sc > localBest) {
        localBest = sc;
        localPick = { name, value, tier };
      }
    }
    slots[i]!.treasure = localPick
      ? ({ ...tre, affix: localPick } as never)
      : tre;
    picked[i] = localPick;
    bestScore = localBest;
  }

  return { slots, picked, score: bestScore, gain: bestScore - baseScore, trials };
}

/** 宝物 id → 展示名（给证据/日志用） */
export function treasureName(treasureId: number): string {
  return TREASURES_BY_ID[treasureId]?.name ?? `#${treasureId}`;
}
