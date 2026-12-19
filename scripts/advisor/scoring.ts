/**
 * **评分工具**（本次从 @deprecated 的 `engine.ts` 抽出）
 * ---------------------------------------------------------------------------
 * 2026-12-12 用户口径：「我不需要什么预设不预设，整个语料库都是两两互打，引擎只是一个评分工具」
 * 以及「配将 Agent 那套方案早就废弃了，怎么还存在」→ 把 `engine.ts`（2124 行）整个拆掉。
 *
 * engine.ts 里混着两种完全不同的东西：
 *   · **搜索漏斗**（searchPlansGen / searchPlans / heroCandidates / buildSkillPool / assignSkills /
 *     eligibleLineups / renderPlan / pickBenchEnemy …）—— 给「配将 Agent」自由组队搜方案用，已废弃；
 *   · **评分基础件**（本文件）—— 循环赛跑批与语料生产线全靠它，必须留。
 *
 * 本文件只保留后者的最小集合，**一个字节都没改逻辑**，全部原样搬自 engine.ts：
 *   · `allocatePoints`   加点自动分配（语料跑批的兜底口径）
 *   · `makeCfg`          构造 ViewCfg（进引擎的入口）
 *   · `skillNameOf` / `heroCost` / `teamCost` / `withinCostLimit`  工具函数
 *
 * 调用方（全部是评分侧，无一涉及配将搜索）：
 *   scripts/score_cross400.mts / round_robin.mts / score_verified_teams(.full).mts /
 *   score_recipes.mts / guides/build_opponent_pool2.mts
 */
import { SKILL_REGISTRY } from '../../src/data/skills';
import { getHeroById, freePointBudget, DEFAULT_POINT_STAT } from '../../web/heroes';
import { TEAM_COST_LIMIT } from '../../web/advisor/gate';
import type { ViewCfg, SlotCfg } from '../../web/teamConfig';
import type { Intent } from './intent';

/** 战法标签（从注册表读） */
function skillTagsOf(skillId: string): string[] {
  const s = SKILL_REGISTRY[skillId];
  if (!s) return [];
  return (s.tags ?? []) as string[];
}

/** 战法名 */
export function skillNameOf(skillId: string): string {
  return SKILL_REGISTRY[skillId]?.name ?? skillId;
}

/**
 * 队伍成本上限（**率土核心规则：配将最多 10 统率**）。
 * 库内 cost 单位是「C」（3.5 = 3.5 统率），三个槽位之和不得超过 10。
 * 单一真源在 `web/advisor/gate.ts`（LLM 版顾问的校验闸也用它）。
 */
export const COST_LIMIT = TEAM_COST_LIMIT;

/** 武将 cost（库内单位） */
export function heroCost(heroId: string): number {
  return getHeroById(heroId)?.cost ?? 0;
}

/** 三将总 cost */
export function teamCost(heroIds: string[]): number {
  return heroIds.reduce((s, id) => s + heroCost(id), 0);
}

/** 队伍是否满足 10C 上限 */
export function withinCostLimit(heroIds: string[]): boolean {
  return teamCost(heroIds) <= COST_LIMIT + 1e-9;
}

/**
 * **自由属性点自动分配**（2026-10-25 用户反馈「武将的速度兵种这些考虑进去了吗」）。
 *
 * 之前 `slotOf` 把 addAttack / addStrategy 全设 0 → 武将**裸跑**：
 *   · 满级 50 级男将本该有 **50 点**自由属性（`freePointBudget`：每 10 级 10 点，男/女 15 点），
 *     女将 75 点 —— 全部浪费，模拟结果与真实配将严重不符；
 *   · 速度也一并浪费：速度直接决定**出手顺序**（`buildTurnOrder` 用 `effectiveStat(a,'speed')`），
 *     先手与否在率土是实打实的强弱差。
 *
 * 分配优先级：
 *   ① `DEFAULT_POINT_STAT`（仓库已有的官方口径名单，10 个将）→ 直接照用
 *   ② 按**主战法机制**推断（读主战法的 tags）
 *   ③ 按**意图**微调（控制队偏谋略、爆发队偏攻击、坦克队偏防御）
 *   ④ 兜底：攻击
 */
export function allocatePoints(
  heroId: string,
  intent: Intent,
  level = 45,
  /** 武将红度（0~5）：每红 **+10 点**自由属性（`freePointBudget`），影响最优分配 */
  redness = 0,
): { attack: number; defense: number; strategy: number; speed: number } {
  const budget = freePointBudget(heroId, redness, level);
  const pts = { attack: 0, defense: 0, strategy: 0, speed: 0 };
  if (budget <= 0) return pts;

  // ① 官方名单优先
  const listed = DEFAULT_POINT_STAT[heroId];
  if (listed) {
    pts[listed] = budget;
    return pts;
  }

  // ② 按主战法机制推断
  const rec = getHeroById(heroId);
  const tags = new Set(rec?.mainSkillId ? skillTagsOf(rec.mainSkillId) : []);
  const has = (...t: string[]): boolean => t.some((x) => tags.has(x));

  let stat: 'attack' | 'defense' | 'strategy' | 'speed';
  if (has('speed_buff', 'range_buff', 'trigger_boost', 'combo')) {
    // 速度型（先手 / 连携 / 分兵）—— 速度直接换出手顺序，收益明确
    stat = 'speed';
  } else if (has('confusion', 'hesitation', 'sorcery', 'panic', 'burning', 'unrest', 'cowardice', 'rampage', 'siege')) {
    // 谋略型控制 —— 谋略属性决定控制命中与谋略伤害
    stat = 'strategy';
  } else if (has('damage_reduce', 'cover', 'taunt', 'retaliate', 'counter', 'cowardice_immune')) {
    // 防守型 —— 防御属性换减伤与援护收益
    stat = 'defense';
  } else if (isStrategyScaled(rec?.skillDesc)) {
    /**
     * 主战法**两个效果都写明「受谋略属性影响」、且没写「受攻击属性影响」** → 谋略工具人，加谋略。
     *
     * ★ 2026-11-29 补：这条之前不存在，上面三个分支都没命中时一律落 `'attack'`，
     *   于是**38 个五星谋略将加了全攻** —— 程昱（谋略成长 2.21 / 攻击 0.94，审时定计
     *   「受到所有伤害提升 30%（受谋略属性影响）并恢复兵力（恢复率 65%，受谋略属性影响）」）、
     *   荀彧（汉）、贾诩、貂蝉、蔡文姬、小乔、沮授、陆抗……全是这一类。
     *   缨宁号实测：程昱「全攻」的魏智队白白少了一大截收益。
     *
     * 用「主战法描述」判断而不是加一堆机制标签，是因为描述是**官方原文**，
     * 新武将入库就自动生效，不用逐个维护名单。
     */
    stat = 'strategy';
  } else {
    // ③ 意图微调
    if (intent.archetype === 'control') stat = 'strategy';
    else if (intent.archetype === 'tank') stat = 'defense';
    else if (intent.archetype === 'sustain') stat = 'strategy';
    else stat = 'attack';
  }
  // ④ **速度：只给"速度是卖点"的角色**，不是一律分 10~20 点
  //    （2026-10-25 复核多篇攻略后的修正：我先前"普遍给 10-20 点速度"是过度反应）
  //
  //    攻略实测口径：
  //    · 神赏携带者 → **高谋略 + 高速度**（《新手启蒙》：「速度为王，必须由高谋略、高速度武将携带」）
  //    · 速度核心（带攻其不备/张辽类）→ **全速度**（《螃蟹队》：「徐晃带攻其不备建议全加速度」）
  //    · 洞察型（始计携带者）→ **不要加速度**（《一夫+樊渊》：「带【始计】的武将最好不要加速度，
  //      确保轮到该武将行动时已经受到过伤害」）
  //    · 其余 → **全加主属性**（多篇攻略一致：谋略工具人全谋 / 物理输出全攻 / 坦克全防）
  if (needsLowSpeed(heroId)) {
    // 洞察型：全加主属性，速度为 0（出手要晚）
    pts[stat] = budget;
    return pts;
  }
  if (stat === 'speed' || wantsSpeed(heroId)) {
    // 速度核心：全速度（速度是这将的卖点）
    pts.speed = budget;
    return pts;
  }
  pts[stat] = budget;
  return pts;
}

/**
 * 主战法是不是**纯谋略缩放**：描述里写了「受谋略属性影响」、且没写「受攻击属性影响」。
 *
 * 用于加点兜底（见 `allocatePoints` 第 ②.5 步）。用官方描述当判据，新武将不用维护名单。
 */
function isStrategyScaled(desc: unknown): boolean {
  const s = typeof desc === 'string' ? desc : '';
  return s.includes('受谋略属性影响') && !s.includes('受攻击属性影响');
}

/**
 * 该将是否**速度是卖点**（带攻其不备 / 张辽类速度核心）。
 * 依据：《夏侯渊兄弟螃蟹队》「如果徐晃带攻其不备建议全加速度」——
 * 带攻其不备的将要**先手叠层**，速度就是核心收益。
 */
function wantsSpeed(heroId: string): boolean {
  const rec = getHeroById(heroId);
  const msid = rec?.mainSkillId;
  if (typeof msid !== 'string' || !msid) return false;
  const tags = skillTagsOf(msid);
  // 主战法自带连击/先手类 → 速度核心（张辽·其疾如风、曹纯·先声夺人系）
  if (tags.includes('combo') || tags.includes('trigger_boost')) return true;
  return false;
}

/**
 * 该将是否**应该压速度**（主战法靠挨打拿洞察 → 出手要晚，才能保证已挨过打）。
 * 依据：网易大神《一夫+樊渊的超一线输出》
 * 「带【始计】的武将如果有先手，会显著提升无法洞察的概率…最好不要加速度」
 */
function needsLowSpeed(heroId: string): boolean {
  const rec = getHeroById(heroId);
  const msid = rec?.mainSkillId;
  if (typeof msid !== 'string' || !msid) return false;
  const def = SKILL_REGISTRY[msid] as unknown as Record<string, unknown> | undefined;
  if (!def?.onHurt) return false;
  return /"type"\s*:\s*"insight"/.test(JSON.stringify(def.onHurt));
}

/** 构造 ViewCfg */
export function makeCfg(slots: SlotCfg[]): ViewCfg {
  return {
    slots,
    morale: 120,
    enemy: { defense: 60, strategy: 60, troopType: 'infantry' },
    rounds: 8,
    manual: { boostCaused: 0, boostTaken: 0, reduce: 0 },
  };
}
