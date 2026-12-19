/**
 * 基元层：常量 / 类型 / 上下文 / 队伍判定 / 士气与发动率 / 属性取值
 * ---------------------------------------------------------------------------
 * 由 `scripts/tmp_split_action.mjs` 从 `engine/action.ts` 按**依赖层级**自动切出（P0-2 纯移动）。
 * 本层 102 个块 / 1724 行，块文本逐字节照搬，未改写。
 */
import { STATUS_CATALOG } from './statusCatalog';
import type {
  BattleEvent,
  CommandSkill,
  CreateStatus,
  DamageBreakdown,
  DamageType,
  DotType,
  OnHealConfig,
  OnHurtConfig,
  PendingRoundOutput,
  Position,
  Skill,
  SkillOutput,
  SkillType,
  Status,
  StatusType,
  TroopType,
  TroopRatioCond,
  UnitState,
  WoundedMortalityConfig,
} from '../types';
import type {
  Rng,
} from '../rng';
import {
  roundRate,
  sumRates,
  moraleRate,
  applyIgnoreDef,
} from '../formulas';
import {
  troopCounterReduceOf as secondaryCounterReduceOf,
  effectiveTroopLine,
} from '../secondaryTroop';
import {
  TREASURES_BY_ID,
} from '../../data/treasures';
import type {
  TreasureType,
} from '../../data/treasures';
import {
  skillTargets,
  skillRangeOf,
  attackRangeOf,
} from '../target';

export function forceTargetRateOf(cfg: NonNullable<CommandSkill['imperialDecree']>): number {
  return cfg.forceTargetRate;
}

/**
 * 天子诏令·回合内受击追加：点名目标本回合累计受到 `threshold` 次伤害时，追加一层受伤提升 + 全属性下降
 * （受谋略、可叠加、持续至战斗结束），每回合只触发一次（恰好达到阈值的那一次）。
 */
export function passesCasterPosition(skill: Skill, unit: UnitState): boolean {
  const allowed = skill.casterPositions;
  return !allowed || allowed.length === 0 || allowed.includes(unit.general.position);
}

/**
 * 取「某属性最高 / 最低」的单体（举抑臧否）：按**生效属性**比较，并列时取先者；空池返回空数组。
 */
export function troopCounterReduceOf(source: UnitState, target: UnitState): number {
  return secondaryCounterReduceOf({
    attackerTroop: source.general.troopType,
    attackerSecondary: source.general.secondaryTroop,
    targetTroop: target.general.troopType,
    targetSecondary: target.general.secondaryTroop,
  });
}

/** 四种控制状态（混乱/犹豫/暴走/怯战）：洞察免疫、控制冲突、鸾凤和鸣「控制 +1 目标」共用同一口径 */
export const CONTROL_STATUS_TYPES: StatusType[] = ['confusion', 'rampage', 'cowardice', 'hesitation'];

/** 宝物「击虚」计数维：持续性伤害（妖术/燃烧/恐慌/动摇/诅咒/引燃）+ 控制（混乱/暴走/怯战/犹豫） */
export const DOT_OR_CONTROL_TYPES: StatusType[] = [...CONTROL_STATUS_TYPES, 'sorcery', 'burning', 'panic', 'unrest', 'curse', 'ignite'];

/** skillTargets 能吃的选敌模式；`self` 等回退 fallback，避免 random_single 被降成 all/group */
type CombatTargetMode = 'single' | 'nearest' | 'random_single' | 'farthest' | 'group' | 'all';
export function resolveCombatTargetMode(mode: string | undefined, fallback: CombatTargetMode): CombatTargetMode {
  if (
    mode === 'single' ||
    mode === 'nearest' ||
    mode === 'random_single' ||
    mode === 'farthest' ||
    mode === 'group' ||
    mode === 'all'
  )
    return mode;
  return fallback;
}

/**
 * 伤害段选敌覆盖（兼弱攻昧 / 四世三公 / 知人待士）：返回 0 或 1 个目标。
 * - `'lowest_defense'`：存活敌军中**生效防御最低**者（无视距离，四世三公旧口径）；
 * - `'lowest_defense_in_range'` / `'lowest_strategy_in_range'`：仅战法有效距离内的存活敌军，
 *   取生效防御 / 生效谋略最低者（兼弱攻昧，用户确认口径：按有效距离内选人）；
 * - `'lowest_troops_in_range'`：仅战法有效距离内的存活敌军，取**当前兵力最低**者
 *   （知人待士「对敌军兵力最低单体发动一次策略攻击」，与 `highest_troops_enemy` 同为按当前兵力比较）。
 */
export function teamPassesTroopFilter(team: UnitState[], allowed: TroopType[]): boolean {
  const set = new Set(team.map((u) => effectiveTroopLine(u.general)));
  for (const t of set) {
    if (!allowed.includes(t)) return false;
  }
  return set.size > 0 || allowed.length === 0;
}

/**
 * 我军出战名单是否「3 名武将阵营两两不同」（合纵连横「我方出战的 3 名武将阵营均不相同时」）。
 * 读部署名单（不论 alive）；名单不足 3 人视为不满足（该条件以 3 将阵容为前提）。
 */
export function teamFactionsDistinct(team: UnitState[]): boolean {
  if (team.length < 3) return false;
  return new Set(team.map((u) => u.general.faction)).size === team.length;
}

/**
 * 我军出战名单是否「3 名武将全部为该性别」（美人计「我方 3 名武将均为女武将时」）。
 * 读部署名单（不论 alive）；名单不足 3 人视为不满足；无性别数据者视为不匹配。
 */
export function teamGendersMatch(team: UnitState[], gender: 'male' | 'female'): boolean {
  if (team.length < 3) return false;
  return team.every((u) => u.general.gender === gender);
}

/**
 * 我军出战名单是否「3 名武将阵营全部相同」（典藏战法【追加】条件，桃园结义：
 * 「若我军 3 名武将阵营相同」）。读部署名单（不论 alive）；名单不足 3 人视为不满足。
 */
export function teamFactionsSame(team: UnitState[]): boolean {
  if (team.length < 3) return false;
  return new Set(team.map((u) => u.general.faction)).size === 1;
}

/**
 * 我军出战名单是否「3 名武将阵营**不完全相同**」（面和心阋「当我军 3 名武将阵营不完全相同时」，
 * 即至少有两名阵营不同——与「两两不同」（合纵）、「全部相同」（桃园结义追加）是三个不同谓词）。
 * 读部署名单（不论 alive）；名单不足 3 人视为不满足（该条件以 3 将阵容为前提）。
 */
export function teamFactionsNotAllSame(team: UnitState[]): boolean {
  if (team.length < 3) return false;
  return new Set(team.map((u) => u.general.faction)).size >= 2;
}

/**
 * 我军出战名单是否「3 名武将基础攻击距离两两不同」（计险远近「当我军 3 名武将基础攻击距离均不相同时」）。
 * 读部署名单（不论 alive）；名单不足 3 人视为不满足（该条件以 3 将阵容为前提）。
 * 取 `General.attackRange` **面板基础值**——不含二级兵种修正（长弓兵 +1 / 死士 −1）与 range_buff
 * 状态；官方文案写的就是「基础攻击距离」，故与 `target.attackRangeOf`（实际可达距离）区分。
 */
export function teamAttackRangesDistinct(team: UnitState[]): boolean {
  if (team.length < 3) return false;
  return new Set(team.map((u) => u.general.attackRange)).size === team.length;
}

/**
 * 我军出战名单是否「3 名武将兵种全部相同」（典藏战法【追加】条件，凤仪亭 / 鼎足江东：
 * 「若我军 3 名武将兵种相同」）。读部署名单（不论 alive）；名单不足 3 人视为不满足。
 * **按有效兵系**比较（二级兵种转换后取该兵种兵系：蛮兵与步兵同兵系；用户 2026-09-22）。
 */
export function teamTroopsSame(team: UnitState[]): boolean {
  if (team.length < 3) return false;
  return new Set(team.map((u) => effectiveTroopLine(u.general))).size === 1;
}

/**
 * 我军出战名单是否「3 名武将兵系**两两不同**」（形兵之极「我方出战 3 名武将兵系均不相同时」）。
 * 读部署名单（不论 alive）；名单不足 3 人视为不满足；与 `teamFactionsDistinct` 同判定点，
 * **按有效兵系**比较（二级兵种转换后取兵系）。
 */
export function teamTroopsDistinct(team: UnitState[]): boolean {
  if (team.length < 3) return false;
  return new Set(team.map((u) => effectiveTroopLine(u.general))).size === team.length;
}

/**
 * 段级条件判定（典藏战法【追加】，见 `OutputCondition`）：
 * `require` 全部满足 且 `unless` 全部不满足 才返回 true。
 * 未给出的条件维视为「不限」；`casterNames` 按武将名匹配（同名多张卡都算，缚父临危先例）；
 * 整队条件读**我方部署名单**（不论 alive，与 teamFactionDistinct 同判定点）。
 */
export function casterTreasureKind(caster: UnitState): TreasureType {
  const loadout = caster.general.treasure;
  if (!loadout) return '其他';
  return TREASURES_BY_ID[loadout.treasureId]?.type ?? '其他';
}

/** 带发动率属性的战法生效概率 = 基础率 × 施法者士气系数（四舍五入取整到百分位），上限 100% */
export function moraleTriggerRate(morale: number, baseRate: number): number {
  return Math.min(1, Math.round(baseRate * moraleRate(morale) * 100) / 100);
}

/**
 * 发动率提升后的基础率（士气封顶前）。
 * **率土口径：「使 X 战法发动率提升 N%」= 与基础发动率直接相加（百分点加算）** ——
 * 例：追击战法基础 30% 受到「提升 100%」→ 130%；超过 100% 由 moraleTriggerRate 封顶为必定发动。
 * ⚠️ 旧实现缺省走乘算（基础率 × (1+rate)），会把「提高 120%」记成 35% → 77%，
 *    与官方「100% 发动率」不符，已按官方口径纠正为缺省相加。
 * `additive: false` 显式声明时才退回乘算；skillTypes 限定战法类型（动如雷震仅追击）；
 * 多种 trigger_boost 按施加顺序逐条相加叠加。
 */
/**
 * 「攻击类」战法：输出段（含 chance_group / random_pick / morale_branch 内层）含物理伤害
 *  （侵掠如火「攻击类主动战法发动率提升 20.0%」的过滤维、宝物「英勇」的过滤维）
 *  ⚠️ 必须与 `isDamageClassSkill` 保持同样的遍历覆盖面：伤害段有 `physical_damage` /
 *     `positional_physical_damage`（按站位结算的物理伤害）/ `strategy_damage` 三种，容器有
 *     `chance_group` / `random_pick` / `morale_branch` / `conditional` 四种容器。漏掉 `positional_physical_damage`
 *     或任一容器（尤其 `conditional` —— 曹彰「五兵之烈」的伤害就挂在条件分支内层）
 *     或 `morale_branch` 会让这类主战法被误判为「非攻击类」→ 宝物「英勇」「善谋」静默失效。
 */
export function isAttackClassSkill(skill: Skill): boolean {
  const walk = (outs: SkillOutput[]): boolean =>
    outs.some((o) => {
      if (o.kind === 'physical_damage' || o.kind === 'positional_physical_damage') return true;
      if (o.kind === 'chance_group') return walk(o.outputs);
      if (o.kind === 'random_pick') return walk(o.options.flat());
      if (o.kind === 'morale_branch') return walk(o.high) || walk(o.low);
      if (o.kind === 'conditional') return walk(o.outputs);
      if (o.kind === 'combo_tag') return walk(o.outputs);
      return false;
    });
  return walk(skill.output);
}

/** 「可造成攻击伤害或策略伤害的战法」（甚陷不惧 damageSkillsOnly 过滤维）：输出树含伤害段即可 */
export function isDamageClassSkill(skill: Skill): boolean {
  const walk = (outs: SkillOutput[]): boolean =>
    outs.some((o) => {
      if (o.kind === 'physical_damage' || o.kind === 'strategy_damage' || o.kind === 'positional_physical_damage') {
        return true;
      }
      if (o.kind === 'chance_group') return walk(o.outputs);
      if (o.kind === 'random_pick') return walk(o.options.flat());
      if (o.kind === 'morale_branch') return walk(o.high) || walk(o.low);
      if (o.kind === 'conditional') return walk(o.outputs);
      if (o.kind === 'combo_tag') return walk(o.outputs);
      return false;
    });
  return walk(skill.output);
}

/** 「可造成策略伤害的战法」（宝物「筹算」strategySkillsOnly 过滤维）
 *  ⚠️ 与 `isAttackClassSkill` 同理：容器层必须一并下钻，尤其是 `morale_branch`
 *     （士气分支内层才挂 strategy_damage 的主战法会被误判）。 */
export function isStrategyClassSkill(skill: Skill): boolean {
  const walk = (outs: SkillOutput[]): boolean =>
    outs.some((o) => {
      if (o.kind === 'strategy_damage') return true;
      if (o.kind === 'chance_group') return walk(o.outputs);
      if (o.kind === 'random_pick') return walk(o.options.flat());
      if (o.kind === 'morale_branch') return walk(o.high) || walk(o.low);
      if (o.kind === 'conditional') return walk(o.outputs);
      if (o.kind === 'combo_tag') return walk(o.outputs);
      return false;
    });
  return walk(skill.output);
}

/** 宝物「逐胜」：「敌军存活单位中当前兵力最低」判定（按 source 视角取敌方队伍；平手取最低值后受击者亦算命中） */
export function isLowestTroopsFoe(ctx: CombatContext, source: UnitState, target: UnitState): boolean {
  const foes = (source.side === 'my' ? ctx.enemyTeam : ctx.myTeam).filter((u) => u.alive);
  if (foes.length === 0) return false;
  return target.troops <= Math.min(...foes.map((u) => u.troops));
}

export function rollTriggerRate(rng: Rng, triggerRate: number | [number, number]): number {
  if (!Array.isArray(triggerRate)) return triggerRate;
  return rng.intInclusive(Math.round(triggerRate[0] * 100), Math.round(triggerRate[1] * 100)) / 100;
}

/**
 * CreateStatus.duration：数字原样。区间应在 inflictStatus 入口已掷成数字；若仍是元组则取下界兜底。
 */
export function remainingFromDuration(duration: number | [number, number] | undefined): number {
  if (Array.isArray(duration)) return duration[0];
  return duration ?? 0;
}

/** 指挥战法锁定目标：准备阶段锁定，后续回合/延迟结算用 */
export interface LockedCommand {
  skill: CommandSkill;
  casterId: string;
  targets: UnitState[];
  /**
   * roundRepeat 目标侧与战法 targetSide 不同时的预备判定目标（母仪浮梦：规避锁友军，减伤锁敌军）。
   * 缺省沿用 targets。
   */
  repeatTargets?: UnitState[];
  /** 二类指挥动态发动率当前值（未生效 +increment，生效重置为 base） */
  currentRate: number;
  /** 一类指挥 delayedOutput：准备阶段已结算伤害（按准备时兵力/属性），条件符合直接打出 */
  storedDamage?: Array<{ targetId: string; damage: number; breakdown: DamageBreakdown }>;
}

export interface CombatContext {
  rng: Rng;
  myTeam: UnitState[];
  enemyTeam: UnitState[];
  events: BattleEvent[];
  /** 战法查找表：id → Skill */
  skills: Map<string, Skill>;
  /** 指挥战法锁定目标（一类预备/延迟结算 + 二类每回合判定共用） */
  lockedCommands: LockedCommand[];
  /** 常驻伤害前叠层 buff（持节镇西）：准备阶段对友军全体注册，友军每次造成/受到伤害前按层叠属性 */
  stackBuffs: StackBuffEffect[];
  /** 我军全体「普攻命中后」钩子（合纵连横）：准备阶段按锁定友军逐单位注册（可选，惰性初始化） */
  basicHitProcs?: BasicHitProcEffect[];
  /** 当前回合数（预备怯战/延迟结算判定用） */
  currentRound: number;
  /**
   * 防守方阵营（守备/以静制动 等「作为防守方」条件）：率土战斗无攻守之分，
   * 缺省 undefined = 无防守方（相关特性不生效）；野地遭遇战/驻守战可由调用方指定。
   */
  defenderSide?: 'my' | 'enemy';
  /**
   * 战法觉醒开关（可选）：列出 id 的战法按觉醒档（15 级）倍率结算。
   * 由 `BattleConfig.awakenedSkillIds` 透传；缺省 undefined = 全部按满级（零回归）。
   * 可选字段：单元测试直接构造 ctx 时可省略。
   */
  awakenedSkillIds?: string[];
  /** 轻骑兵「前 4 次攻击」已用次数计数器（key = 单位 id）；可选字段，单元测试可直接构造 ctx 省略 */
  lightCavalryAttacks?: Map<string, number>;
  /** 二类指挥行动叠层计数器（奋疾先登）：key `${casterId}:${skillId}` → 当前增伤层数。
   *  可选字段：单元测试直接构造 ctx 时可省略，执行时惰性初始化 */
  actLayerCounters?: Map<string, number>;
  /** 一类指挥「主动主战法发动后叠层」计数器（乘间击隙）：key `${unitId}:${skillId}` → 已发动次数（0..maxStacks）。
   *  **独立于增伤状态**：增伤可能因与指挥增伤冲突而被判「取较高」不生效，但层照叠、满层照出伤
   *  （用户 2026-10-19 报障：旧实现拿增伤状态的 stacks 当计数器，冲突后永远为 0 → 整场不出伤）。
   *  可选字段：单元测试直接构造 ctx 时可省略，执行时惰性初始化 */
  mainActiveCastCounters?: Map<string, number>;
  /** 层数型受伤减免计数器（百战无怯）：key `${casterId}:${skillId}` → 当前层数（0..maxStacks） */
  stacksReduceCounters?: Map<string, number>;
  /** 兵力阈值首次跨越去重（甚陷不惧）：key `${skillId}:${unitId}:${threshold}` */
  troopThresholdKeys?: Set<string>;
  /** 「每回合首次造成伤害」去重（以直报怨）：key `${回合}:${skillId}:${casterId}` */
  dealFirstKeys?: Set<string>;
  /** 宝物「归心」：我军全体主动战法发动次数计数（key `${unitId}:${sourceSkillId}`） */
  treasureActiveCounters?: Map<string, number>;
  /** 宝物「强固」：「每回合首次受伤减伤」已用标记（key `${回合}:${unitId}:${sourceSkillId}`） */
  firstHitReduceKeys?: Set<string>;
  /** 宝物「燮理」：DoT 每回合首次跳伤恢复去重（key `${回合}:${unitId}:${sourceSkillId}`） */
  dotTickHealKeys?: Set<string>;
  /** 宝物「谋断」：准备型（主）主动战法发动次数（key `${unitId}:${sourceSkillId}`） */
  treasurePrepareCounters?: Map<string, number>;
  /**
   * 「造成伤害后再受一次策略伤害」标记（翕处还张）：按持有者记录，命中其**下一次造成伤害**时结算并消耗。
   */
  dealPunishMarks?: Array<{ holderId: string; casterId: string; skillId: string; rate: number }>;
  /**
   * 「目标下次行动前结算」延迟队列（道行险阻）：目标行动开始前由施法者结算排入的 output。
   */
  pendingStrikes?: Array<{ targetId: string; casterId: string; skillId: string; output: SkillOutput[] }>;
  /** 持续型急救计数器（皇裔流离）：战法级共享触发率与总生效次数（全队合计，每达到 N 次提升）。
   *  可选字段：单元测试直接构造 ctx 时可省略，执行时惰性初始化 */
  firstAidCounters?: FirstAidCounter[];
  /**
   * 回合内子战法集合（光武中兴）：key `${casterId}:${skillId}` → { round, keys }。
   * `combo_tag` 记录已发动的子战法；回合变化即重置（`roundCombo.keys` 全部集齐后结算并清空）。
   * 可选字段：单元测试直接构造 ctx 时可省略，执行时惰性初始化。
   */
  roundComboKeys?: Map<string, { round: number; keys: Set<string> }>;
  /** 伤兵机制配置（可选）：缺省 = 机制关闭（单元测试直接构造 ctx 时不受影响）。
   *  runBattle 总是注入（默认 { deathRate: 5, woundedDecayRate: 14 }），引擎战斗默认启用。 */
  woundedMortality?: WoundedMortalityConfig;
  /** 受击触发「每单位每回合首次」（陷储立齐）：key = `${round}:${skillId}:${casterId}:${victimId}` */
  hurtOnceKeys?: Set<string>;
  /** 首次受击必触发已用标记（疮痍累身），键为 `skillId:casterId:victimId` */
  hurtFirstKeys?: Set<string>;
  /**
   * 「每受到 N 次伤害」累计计数（蛮王御众）：key `${victimId}:${skillId}` → 已受击次数（整场累计）。
   * 可选字段：单元测试直接构造 ctx 时可省略，执行时惰性初始化。
   */
  hurtEveryCounters?: Map<string, number>;
  /** 兵种一次性触发（虎豹骑冲锋只混乱一次） */
  troopOnce?: Set<string>;
  /** 受击 hook 重入保护：反击/引爆等二次 applyDamage 不再触发 onHurt（防盲侯循环） */
  resolvingHurtHooks?: boolean;
  /**
   * 延迟到指定回合开始的 output（当阳桥 / 正始之变）：发动时锁定目标存入，到点由
   * `triggerPendingRoundOutputs` 在回合开始（单位行动前）结算。可选字段：单元测试可省略。
   */
  pendingRoundOutputs?: PendingRoundOutput[];
  /**
   * 敌军伤害计数（正始之变）：key `${casterId}:${skillId}` → 已累计的「施法者对侧单位打出伤害」次数。
   * 可选字段：单元测试可省略，执行时惰性初始化。
   */
  enemyDamageCounters?: Map<string, number>;
  /**
   * 友军再次发动生效窗口（正始之变）：key `${casterId}:${skillId}` → 生效至第 N 回合（含）。
   * 缺省无窗口 = 赐剑长驱整场生效。可选字段：单元测试可省略。
   */
  skillRecastWindows?: Map<string, number>;
  /**
   * 首次伤害 / 首次普通攻击强制选靶标记（定军山）：按**受标单位**记录，下一次匹配时判定并消耗。
   * 可选字段：单元测试可省略，执行时惰性初始化。
   */
  positionSnipes?: Array<{ unitId: string; casterId: string; skillId: string; position: Position; chance: number }>;
  /**
   * 前 N 次伤害 / 控制抵挡（七擒七纵）：key `${casterId}:${skillId}` → { used, fired }。
   * 可选字段：单元测试可省略，执行时惰性初始化。
   */
  instanceGuards?: Map<string, { used: number; fired: boolean }>;
  /**
   * 单位累计造成伤害（实际扣兵）总计（七擒七纵「造成伤害累计最高的敌军单体」）：
   * key = 单位 id → 累计值。可选字段：单元测试可省略，执行时惰性初始化。
   */
  damageDealtTotals?: Map<string, number>;
  /** 受恢复 hook 重入保护：赏顺伐逆群体奶不再触发 onHeal */
  resolvingHealHooks?: boolean;
  /**
   * 二类指挥友军行动累计（七步释嫌）：key `${casterId}:${skillId}` → 已发动次数。
   * 可选字段：单元测试直接构造 ctx 时可省略，执行时惰性初始化。
   */
  allyActCounters?: Map<string, number>;
  /**
   * 被动「发动主动战法后」计数（九伐中原）：key `${casterId}:${skillId}` → 已发动次数（整场累计）。
   * 可选字段：单元测试直接构造 ctx 时可省略，执行时惰性初始化。
   */
  afterActiveCounters?: Map<string, number>;
  /**
   * 主动战法成功发动计数（发动率递减：威震河朔）：key `${casterId}:${skillId}` → 已发动次数（整场累计）。
   * 每次实际释放（含准备完成释放）后 +1，用于把基础发动率按 `triggerRateDecayPerCast` 递减。
   * 可选字段：单元测试直接构造 ctx 时可省略，执行时惰性初始化。
   */
  skillCastCounters?: Map<string, number>;
  /**
   * 「按造成伤害次数递增发动率」计数（霸王渡江）：key `${casterId}:${skillId}` → 已造成伤害次数
   * （上限取 `skill.chanceBoostPerDamage.maxStacks`）。可选字段：单元测试直接构造 ctx 时可省略，
   * 执行时惰性初始化。
   */
  skillDamageCounters?: Map<string, number>;
  /**
   * 「每试图发动 N 次主动或追击战法后」计数（兵者诡道）：key `${casterId}:${skillId}` → 已试图发动次数
   * （主动与追击共用，整场累计不重置，达到 every 的整数倍时触发一次）。可选字段：单元测试可省略，
   * 执行时惰性初始化。
   */
  skillAttemptCounters?: Map<string, number>;
  /**
   * 「友军首次试图发动主动战法时」待发标记（奇正之势）：发动时选定攻击最高友军登记，
   * 该友军下一次试图发动主动战法时消耗并由其结算 `output`。可选字段：单元测试可省略。
   */
  allyActiveMarks?: Array<{ unitId: string; casterId: string; skillId: string; output: SkillOutput[] }>;
  /**
   * 全队累计伤害计数（徽言龙凤）：key `${casterId}:${skillId}` → 该战法视角下「本侧已造成伤害次数」。
   * 可选字段：单元测试直接构造 ctx 时可省略，执行时惰性初始化。
   */
  teamDamageCounters?: Map<string, number>;
  /** 全队累计伤害门槛已激活标记（徽言龙凤）：键同 teamDamageCounters */
  teamThresholdActive?: Set<string>;
  /**
   * 二类指挥·友军监听试图发动主动（谋谟帷幄）：key `${round}:${skillId}:${casterId}:${actorId}` → 已判定，
   * 保证「其每回合首次试图发动主动战法时」对每个发动者只走一次。
   * 可选字段：单元测试直接构造 ctx 时可省略，执行时惰性初始化。
   */
  beforeActiveOnceKeys?: Set<string>;
  /**
   * 友军再次发动监听（赐剑长驱）：key `${round}:${skillId}:${casterId}:${actorId}` → 已判定，
   * 保证「友军每回合首次成功释放主动战法后」对每个发动者只判定一次。
   * 可选字段：单元测试直接构造 ctx 时可省略，执行时惰性初始化。
   */
  allyRecastOnceKeys?: Set<string>;
  /**
   * 玉玺伤害转移账本（僭号天子）：每侧至多一份（准备阶段注册）。`carried` = 本回合玉玺承担量累积，
   * 回合开始时结算给持有者并清零。可选字段：单元测试直接构造 ctx 时可省略，执行时惰性初始化。
   */
  sealLedgers?: Array<{ skillId: string; casterId: string; carried: number }>;
  /** 正在结算玉玺结转（防止玉玺 → 持有者的伤害又被玉玺自己转移，形成自循环） */
  sealResolving?: boolean;
  /**
   * 攻心/士气降低计数器（心战为上）：key `${casterId}:${skillId}` → 已触发次数（整场累计，不随回合重置）。
   * 可选字段：单元测试直接构造 ctx 时可省略，执行时惰性初始化。
   */
  healOnDamageTriggers?: Map<string, number>;
  /**
   * 行动时分段 `once` 已执行标记（辞后定朝）：key `${skillId}:${casterId}:${段序号}`。
   * 可选字段：单元测试直接构造 ctx 时可省略，执行时惰性初始化。
   */
  onActSegmentFired?: Set<string>;
  /**
   * 【扬砂】层数计数器（伏波扬砂）：key `${casterId}:${skillId}` → { acc（未满阈值的累计百分点）, stacks（层数） }。
   * 可选字段：单元测试直接构造 ctx 时可省略，执行时惰性初始化。
   */
  stacksConsumeCounters?: Map<string, { acc: number; stacks: number }>;
  /**
   * 【避锐治气】受击增减伤净幅度累计计数器：key `${victimId}:${casterId}:${skillId}` → { acc }。
   * 每满 `threshold` 扣阈值并判定一次；可选字段，执行时惰性初始化。
   */
  takenMagnitudeCounters?: Map<string, { acc: number }>;
  /**
   * 受击触发整场次数上限（持玺兴兵）：key `${casterId}:${skillId}` → 已触发次数（整场累计，不随回合重置）。
   * 可选字段：单元测试直接构造 ctx 时可省略，执行时惰性初始化。
   */
  hurtTriggerCounters?: Map<string, number>;
  /**
   * 「上次行动阶段造成伤害的目标」记忆（持刀从武「友军大营上次行动阶段造成伤害的目标」）：
   * unitId → 该单位**上一次行动阶段**实际造成伤害的敌军 id（去重、按首次命中顺序）。
   * 由 `actUnit` 开始记账、`endUnitAct` 落账；可选字段，单元测试直接构造 ctx 时可省略。
   */
  lastActDamageTargets?: Map<string, string[]>;
  /** 当前正在行动的单位 id（行动阶段记账用；仅 actUnit 期间有值） */
  actingUnitId?: string;
  /** 当前行动阶段内已造成伤害的目标缓冲（endUnitAct 时落账到 lastActDamageTargets） */
  actDamageTargets?: string[];
  /**
   * 「自身造成伤害后追加打击」重入保护（京观垒冢）：追加打击自身造成的伤害不再回灌同一钩子（防递归）。
   */
  resolvingDealStrike?: boolean;
  /** 被动 afterActive「每回合首次」去重（藤甲突击）：key `${回合}:${skillId}:${unitId}` */
  afterActiveRoundKeys?: Set<string>;
  /** 「我军全体士气提升时」重入保护（佐命晋武）：监听段自身再挂士气时不回灌 */
  resolvingMoraleRaise?: boolean;
  /** 「特殊负面效果前」判定重入保护（审时定计）：判定段自身挂负面时不回灌 */
  resolvingSpecialDebuff?: boolean;
  /** 「敌军每回合首次受到持续伤害」去重（衔命建功）：key `${回合}:${skillId}:${targetId}` */
  dotReceivedKeys?: Set<string>;
  /** 伤害分摊重入保护（言出必克 / 雅虑适时）：分摊出去的伤害不再被二次分摊 */
  resolvingDamageShare?: boolean;
  /** 天子诏令·本回合点名（每回合开始时写入，回合内有效） */
  decrees?: Array<{ round: number; skillId: string; casterId: string; targetId: string }>;
  /** 天子诏令·点名目标回合内受击计数：key `${round}:${skillId}:${targetId}` */
  decreeCounters?: Map<string, number>;
  /** 天子诏令·本侧单位本回合「首击强制选靶」已判定：key `${round}:${unitId}` */
  decreeConsumed?: Set<string>;
  /** 友军兵力阈值去重（鏖兵卫主）：key `${skillId}:${casterId}:${threshold}` */
  allyTroopThresholdKeys?: Set<string>;
  /** 一类指挥「每回合开始前几率判定」已触发（锦车持节）：key `${round}:${skillId}` */
  roundStartChanceFired?: Set<string>;
  /** 尽言直谏·窗口监视：本窗口被加持的**战法槽**（任一被加持战法发动 → 下回合数量升级为 3） */
  allySlotBoostWatch?: { skillId: string; casterId: string; slots: Array<{ unitId: string; skillId: string }> };
  /** 尽言直谏·本窗口内是否已有主动战法发动 */
  allySlotBoostFired?: boolean;
}

/** 持续型急救战法级计数器（皇裔流离/金匮要略）：一个战法一个实例，全队共享。
 *  - rate：当前触发率（%），初始为战法配置（如 50），全队总生效次数每达到 triggerUpEvery 次 +triggerUpIncrement
 *  - triggerCount：全队总生效次数（每成功触发一次恢复 +1） */
export interface FirstAidCounter {
  skillId: string;
  casterId: string;
  rate: number;
  triggerCount: number;
}

/** 常驻伤害前叠层效果（持节镇西）：持有者 + 战法配置，友军伤害前触发 */
export interface StackBuffEffect {
  skillId: string;
  casterId: string;
  config: NonNullable<CommandSkill['stackBuff']>;
}

/** 我军全体「普攻命中后」钩子（合纵连横）：准备阶段按锁定友军逐单位注册，该单位普攻命中后判定 */
export interface BasicHitProcEffect {
  skillId: string;
  /** 战法携带者（战报归因 / 状态归属） */
  casterId: string;
  /** 实际生效单位（被注册的我军友军） */
  unitId: string;
  rate: number;
  targetFactionNotSelf?: boolean;
  output: SkillOutput[];
}

/** 暴走/混乱目标池：所有存活单位（不分敌我，不含自己） */
export function mixedPool(ctx: CombatContext, unit: UnitState): UnitState[] {
  const allies = unit.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
  const enemies = unit.side === 'my' ? ctx.enemyTeam : ctx.myTeam;
  return [...allies, ...enemies].filter((t) => t.alive && t !== unit);
}

/**
 * 暴走目标池（用户 2026-10-18 二次口径）：被挂暴走的单位**一切需要选取目标**的效果
 * —— 主动 / 追击 / 被动 / 一类·二类指挥 / 治疗 / 增益 / 标记类 —— 都改从「敌我全体、不含自己」里选，
 * 而不是只从 fallback（通常是敌方）里选。fallback 只在该单位未被暴走时使用。
 */
export function scheduleDelayedRoundOutputs(ctx: CombatContext, caster: UnitState, skill: Skill): void {
  const entries = 'delayedRoundOutputs' in skill ? skill.delayedRoundOutputs : undefined;
  if (!entries || entries.length === 0) return;
  const allies = caster.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
  const enemies = caster.side === 'my' ? ctx.enemyTeam : ctx.myTeam;
  ctx.pendingRoundOutputs ??= [];
  for (const e of entries) {
    const source = (e.targetSide === 'ally' ? allies : enemies).filter((u) => u.alive);
    if (source.length === 0) continue;
    const mode = e.targetMode ?? 'group';
    const targets =
      mode === 'all' ? source : skillTargets(ctx, caster, source, skill.range, mode, e.groupCount ?? 2);
    if (targets.length === 0) continue;
    ctx.pendingRoundOutputs.push({
      atRound: ctx.currentRound + e.afterRounds,
      casterId: caster.general.id,
      skillId: skill.id,
      targetIds: targets.map((t) => t.general.id),
      output: e.output,
    });
  }
}

/**
 * 首次伤害 / 首次普通攻击强制选靶（定军山）：受标单位下一次「主动战法伤害段」或「普通攻击」时，
 * 由标记施法者按 `chance`（走士气修正）判定——命中则改为选中指定站位的存活敌军（区别于 skillTargets，
 * 不按距离）；判定后标记消耗（无论成败）。无可选目标（该站位阵亡）时标记照常消耗、不改选靶。
 */
export const MANWANG_TROOPS = new Set(['蛮兵', '藤甲兵', '象兵']);

/**
 * 蛮王御众兵种分支：该友军享受孟获自身减伤的一半（15%、成长 0.05、受防御），持续 3 回合；
 * 对其援护延到 4 回合（protectId 覆盖，全体援护仍是 2 回合）。不含施法者自己。
 */
export function casterName(ctx: CombatContext, casterId: string): string {  return ctx.myTeam.concat(ctx.enemyTeam).find((u) => u.general.id === casterId)?.general.name ?? casterId;
}

export function castUnit(ctx: CombatContext, casterId: string): UnitState | undefined {
  return ctx.myTeam.concat(ctx.enemyTeam).find((u) => u.general.id === casterId);
}

/** 指挥战法施法者的生效士气（含 morale_boost，缺省 100，系数 1 不变） */
export const ATTR_STAT_KIND = {
  attack_buff: 'attack',
  defense_buff: 'defense',
  strategy_buff: 'strategy',
  speed_buff: 'speed',
} as const;

export const ATTR_STAT_LABEL = {
  attack_buff: '攻击属性',
  defense_buff: '防御属性',
  strategy_buff: '谋略属性',
  speed_buff: '速度属性',
} as const;

/**
 * 属性增减战报（官方口径）：
 *  - 百分比：【目标】的攻击属性降低了22%(30)(170) → 比率(变化点数)(变化后)
 *  - 点数：【目标】的谋略属性提高了32(182) → 增幅(变化后)
 */
export function formatAttrChangeDetail(
  target: UnitState,
  type: keyof typeof ATTR_STAT_LABEL,
  opts: { amount: number; percent?: boolean; before: number; after: number; srcPrefix?: string }
): string {
  const verb = opts.amount >= 0 ? '提高了' : '降低了';
  const label = ATTR_STAT_LABEL[type];
  const p = opts.srcPrefix ?? '';
  if (opts.percent) {
    const pct = Math.abs(opts.amount);
    const delta = Math.abs(opts.after - opts.before);
    return `${p}【${target.general.name}】的${label}${verb}${pct}%(${delta})(${opts.after})`;
  }
  return `${p}【${target.general.name}】的${label}${verb}${Math.abs(opts.amount)}(${opts.after})`;
}

/**
 * 叠 1 层属性 buff（持节镇西）：同来源同类型已达 maxStacks 则不再叠；否则 push 新层（每层各自 1 回合）。
 * 战报不按层数：先「执行来自」再接统一属性增减行「提高了增幅(增加后数值)」。
 */
export function troopRatioMatches(target: UnitState, cond: TroopRatioCond): boolean {
  const pct = (target.troops / target.general.maxTroops) * 100;
  if (cond.below != null && !(pct < cond.below)) return false;
  if (cond.above != null && !(pct > cond.above)) return false;
  return true;
}

/** 分兵攻击（**只由普通攻击触发**）：普攻命中后立即对目标同队的相邻存活单位造成比例攻击伤害（无视攻击距离）。
 *  调用点只有一个：`actUnit` 的普攻命中分支（追击战法判定之前）——追击/主动战法/DoT 均不触发分兵。
 *  伤害归属（用户 2026-09-26 口径）：`skillId` = 授予本次分兵的来源战法（三军齐出 / 长兵方阵 / 先声夺人 / 其徐如林…），
 *  `creditToId` = 该战法施法者 —— 统计里分兵伤害计入**该战法**的杀伤，而不是凭空丢失，
 *  也不算进普攻（普攻统计仍只含 attack_hit）。友军被挂分兵（长兵方阵）时施法者 ≠ 打出普攻的武将。 */
export type ActEndCountingStatus = Exclude<Status, { type: 'evasion' | 'pending_stacks' | 'ignore_evasion' | 'avoid_charge' }>;

/** 第 2 组「**下次行动前递减**」的状态（用户口径 2026-09-20）：控制 / 属性 / 增减伤 / 无视防御 / 连击 / 分兵。
 *  语义：duration N = 生效目标接下来 **N 次行动**；第 N 次生效行动结束后状态**仍在身**，
 *  直到「再下一次行动开始前」才移除 —— 即 remaining 减到 ≤0 时**只打「下次行动开始时移除」标记**
 *  （用 remaining ≤ 0 表达），本次行动照常生效，下一次行动开始时由 markStatusesOnActStart 开头清掉。
 *  第 1 组（DoT sorcery/burning/panic/unrest/curse/ignite、治愈 first_aid/rest）与其余行动计数型
 *  保持 8032010 的「携带者行动结束后递减」；priority / counter 仍是「行动开始前递减 + 即时移除」。
 *  heal_boost（受到恢复效果提升）与属性/增减伤同组：数值型增益，行动开始前递减，duration 999 等同常驻。
 *  ignore_def（无视防御/谋略，击势 / 统军畏慎 / 奇正之势二段）同为数值型增益且官方写「持续 1 回合」，
 *  与 damage_boost 同寿：行动中给自己挂的 duration 1 **只覆盖本次行动**（旧实现落在「行动结束后递减」的
 *  兜底桶里，第 1 次递减发生在下次行动结束 → 会多留一次行动）。
 *
 *  连击（combo）/ 分兵（split）—— 用户口径 2026-09-30：同为**状态类**增益，且只作用于携带者自己的行动
 *  （连击 = 本次行动的普攻次数；分兵 = 本次行动的普攻溅射），因此与属性/增减伤同组。
 *  它们过去落在下面的「行动结束后递减」兜底桶，而该桶只在行动**开始**时收集状态
 *  （`markStatusesOnActStart` 早于指挥预备判定 `triggerPreparedEffectOnAct`）→ 由二类指挥 /
 *  被动 round_start / 一类指挥 roundRepeat 在**目标行动时**挂上的 duration 1 在本次行动结束不减，
 *  白多覆盖一次行动；再叠加同源刷新（remaining 取 max）就会溢出判定窗口 ——
 *  长兵方阵（前 3 回合每回合 75% 判定 + duration 3）因此实际覆盖到**第 5 回合**（用户报告）。
 *  归入本组后 duration 1 = 只覆盖携带者本次行动，下一次行动开始时（第 4 回合行动前）被清掉。
 *  次数型分兵（charges：鱼鳞 / 飒沓如星 / 散射）与次数型增减伤同为消耗制，由
 *  `isNextActTickStatus` 豁免、不按回合递减。 */
const NEXT_ACT_TICK_TYPES = [
  'hesitation', 'cowardice', 'confusion', 'rampage',
  'attack_buff', 'defense_buff', 'strategy_buff', 'speed_buff',
  'damage_boost', 'damage_reduce', 'heal_boost', 'ignore_def',
  'combo', 'split',
] as const;
export type NextActTickStatus = Extract<Status, { type: (typeof NEXT_ACT_TICK_TYPES)[number] }>;

/** 是否属于第 2 组类型（不看消耗制豁免） */
export function isNextActTickType(type: StatusType): boolean {
  return (NEXT_ACT_TICK_TYPES as readonly string[]).includes(type);
}

/** 是否属于第 2 组（跳过项须与 markStatusesOnActStart 一致：次数型增减伤 / 次数型分兵是消耗制，不算） */
export function expiresAtRoundEnd(s: Status): boolean {
  return s.type === 'damage_boost' && s.untilRoundEnd === true;
}

/** 行动中施加的状态（appliedRound>0）按**递减时点**分三路（用户口径 2026-09-20，承接 8032010）：
 *  - **第 1 组 + 其余行动计数型**：携带者行动**结束**后递减、到 0 才移除 —— `duration N`
 *    = 目标接下来 **N 次行动**都生效，与双方出手先后无关（旧实现在行动开始前递减，
 *    目标已出手的时序会少生效 1 次）。标记函数只负责把这类状态收集进数组返回。
 *    本行动开始时仍在身上的都算「接下来 N 次行动」里的 1 次——所以**不**沿用旧的
 *    `appliedRound >= currentRound` 跳过：那个特例是为「行动开始前递减」服务的（会白挂），
 *    改成行动结束后递减后不再需要，留着反而会让「出手在前」的时序多生效 1 次。
 *  - **第 2 组**（`NEXT_ACT_TICK_TYPES`：控制 / 属性 / 增减伤 / 连击 / 分兵）：行动**开始**时先清掉上一轮
 *    到期项，再 `remaining -= 1`；减到 ≤0 只打标记、本次行动照常生效。
 *  - **窗口/时点型例外**（`priority` / `counter`）：仍走「行动开始前递减 + 即时移除」原逻辑——
 *    `priority` 的作用时点是回合初排序，改到行动结束后会被吃掉（实测 1→0）；`counter` 的窗口是
 *    「直到携带者下回合行动前」，窗口一开就到点。
 *  行动前施加（appliedRound=0）由回合末 tickStatuses 递减，不在此处理。 */
export function resolveSkill(ctx: CombatContext, id: string): Skill | null {
  return ctx.skills.get(id) ?? null;
}

// ─── 状态辅助函数 ───

export function hasStatus(unit: UnitState, type: StatusType): boolean {
  return unit.statuses.some((s) => s.type === type);
}

/**
 * 条件减伤 `requireSelfStatus`（人公将军 / 宝物「安贞」等）：单个或**多个**状态，
 * 数组时**任一命中**即满足（宝物安贞：控制状态下受伤害降低 = 混乱/暴走/怯战/犹豫任一）。
 * 未设置 → 恒满足。
 */
export function getStatus<T extends StatusType>(
  unit: UnitState,
  type: T
): Extract<Status, { type: T }> | undefined {
  return unit.statuses.find((s) => s.type === type) as Extract<Status, { type: T }> | undefined;
}

/**
 * 免疫优先于控制（用户 2026-10-19 报障：疾战 / 国士无双 获得免疫后仍被战必的怯战控住）。
 *
 * 口径（原话）：「免疫效果是免除自己受到的控制效果，这个优先级要在指挥等控制之上」——
 * 免疫不只是「拦截之后施加的控制」，**获得免疫的瞬间**也要把已被控住的、被本免疫覆盖的控制解除。
 * 报障现场 = 一类指挥 `roundRepeat`（战必断金）在**目标行动开始时**按 `lockedCommands` 顺序施加怯战，
 * 若凌统【国士无双】的洞察判定排在战必之后（施法者速度/站位决定），旧实现先落怯战、再挂洞察，
 * 洞察只拦「之后施加」→ 目标本轮仍被怯战；疾战同理（本回合先吃到战必，再获得免疫怯战）。
 *
 * 覆盖范围严格按免疫自身口径：洞察 = 混乱 / 怯战 / 暴走 / 犹豫 / 挑衅；免疫怯战 = 只怯战；
 * 宝物「坚毅」等 `control_immune` = 其 `types` 列出的控制。
 */
export function purgeControlsCoveredByImmunity(
  ctx: CombatContext,
  target: UnitState,
  create: CreateStatus
): void {
  let covered: readonly StatusType[] | null = null;
  if (create.type === 'insight') covered = [...CONTROL_STATUS_TYPES, 'taunt'];
  else if (create.type === 'cowardice_immune') covered = ['cowardice'];
  else if (create.type === 'control_immune') covered = create.types;
  if (!covered || covered.length === 0) return;
  const removed = target.statuses.filter((s) => covered!.includes(s.type));
  if (removed.length === 0) return;
  target.statuses = target.statuses.filter((s) => !covered!.includes(s.type));
  for (const s of removed) {
    ctx.events.push({ type: 'status_expired', unitId: target.general.id, statusType: s.type });
  }
}

/** 施加状态（带冲突判定）：
 *  规则：先判战法类型（被动/指挥/主动/追击），再判非「伤害」标签是否冲突
 *  - 同一战法重复触发（同源重挂）：**数值型默认刷新**（数值替换、remaining 取 max，不累加）；
 *    仅带显式叠层标记的（`stack` / `stacks` / `chargesStack`）才累加（步步为营、谋议宏图、银龙冲阵…）；
 *    控制类刷新剩余；规避（evasion）为**状态类互斥**——同源重复施加同样不生效（先施加者生效）
 *  - 同类型不同战法 → 冲突：控制/规避/概率规避先施加者生效、增益数值替换取较高（战必 vs 措手不及 / 避其锋芒 vs 共饮避世）
 *  - 不同类型 → 各自计数共存（战必指挥怯战 vs 玄武洰流主动怯战）
 */
export const SPECIAL_DEBUFF_TYPES: StatusType[] = ['taunt', 'siege', 'confusion', 'rampage', 'cowardice', 'hesitation'];

/**
 * 「敌方被施加特殊负面效果前」判定（审时定计，XP程昱）：目标为某存活携带者的**敌方**且本次状态属于
 * 特殊负面清单时，按 `rate` 判定（士气修正，逐次发 skill_trigger）；命中则对该目标结算 `output`。
 * `ctx.resolvingSpecialDebuff` 防递归（判定段自身挂负面时不回灌）。
 */
export function recastWindowActive(
  ctx: CombatContext,
  caster: UnitState,
  skill: Extract<Skill, { type: 'command' }>
): boolean {
  if (!skill.enemyDamageThreshold) return true;
  const until = ctx.skillRecastWindows?.get(`${caster.general.id}:${skill.id}`);
  return until != null && ctx.currentRound <= until;
}

export function damageKindText(t?: 'physical' | 'strategy'): string {
  if (t === 'physical') return '攻击伤害';
  if (t === 'strategy') return '策略攻击伤害';
  return '伤害';
}

/**
 * 增伤/减伤「分类键」（用户口径 2026-09-16）= `大类|小类`：
 *
 * - **大类**（伤害类型维）：`全域`（无限定，官方措辞「造成的伤害提高」）｜`攻击`（damageType physical）
 *   ｜`谋略`（damageType strategy）
 * - **小类**（战法来源维）：`普通`（damageSource basic，官方措辞「普通攻击伤害提高」）｜
 *   `主动` / `追击` / `指挥`（skillTypes，可多值，官方措辞「×战法伤害提高」）｜`无`
 *
 * 规则：**分类键不同 → 各自共存、进同一加算池**（buffMult 单一总和模型天然加算）；
 * 分类键相同 **且来源战法类型相同** → 冲突、数值取较高。全域是独立一类，
 * 与攻击/谋略大类、与四个小类都能叠加（血溅黄砂 +120% 全域 与 虎步关右 +70% 攻击 → +190%）。
 *
 * 依据：官方战法库措辞分布（造成的伤害提高 21 条 / 攻击伤害提高 5 / 策略伤害提高 1 /
 * 主动战法伤害提高 23 / 追击 8 / 指挥 1 / 普通攻击 10），分类必须照官方措辞切，不得合并。
 */
export function damageClassKey(s: {
  damageType?: 'physical' | 'strategy';
  damageSource?: 'basic' | 'skill';
  skillTypes?: SkillType[];
}): string {
  const major = s.damageType === 'physical' ? '攻击' : s.damageType === 'strategy' ? '谋略' : '全域';
  // 小类优先级：普攻（damageSource basic）> 具体战法类型（skillTypes，可多值）> 战法通类（只有 damageSource skill）
  // > 无限制。三种「来源维」互不混淆：全伤害提高 ≠ 战法伤害提高 ≠ 普通攻击伤害提高。
  const minor =
    s.damageSource === 'basic'
      ? '普通'
      : s.skillTypes && s.skillTypes.length > 0
        ? [...s.skillTypes].sort().map(skillTypeName).join('/')
        : s.damageSource === 'skill'
          ? '战法'
          : '无';
  return `${major}|${minor}`;
}

/** 状态实例的分类键；非增减伤返回 undefined（不参与分类判定）。 */
export function sameDamageBoostFilter(existing: Status, incoming: CreateStatus): boolean {
  // 增减伤的同源合并必须过滤维一致：疮痍累身「受攻击伤害减伤 / 受策略伤害减伤」是两条
  // 独立衰减轨，若被判同源会把 rate 累成 1.68；方圆「普攻减伤 vs 主动/追击增伤」同理。
  if (existing.type !== 'damage_boost' && existing.type !== 'damage_reduce') return true;
  if (incoming.type !== 'damage_boost' && incoming.type !== 'damage_reduce') return true;
  const norm = (types?: SkillType[]) => [...(types ?? [])].sort().join(',');
  const normDots = (types?: DotType[]) => [...(types ?? [])].sort().join(',');
  // 指定战法维（守静却敌）：不同战法过滤轨各自独立叠层，不判同源
  const normIds = (ids?: string[]) => [...(ids ?? [])].sort().join(',');
  // charges 仅 damage_boost 有（次数型下一次攻击）；damage_reduce 无此字段，用 in 安全探测
  const hasCharges = (s: Status | CreateStatus): boolean =>
    'charges' in s ? (s as { charges?: number }).charges != null : false;
  return (
    (existing.damageSource ?? undefined) === (incoming.damageSource ?? undefined) &&
    (existing.damageType ?? undefined) === (incoming.damageType ?? undefined) &&
    norm(existing.skillTypes) === norm(incoming.skillTypes) &&
    normDots(existing.dotTypes) === normDots('dotTypes' in incoming ? incoming.dotTypes : undefined) &&
    normIds('skillIds' in existing ? existing.skillIds : undefined) ===
      normIds('skillIds' in incoming ? incoming.skillIds : undefined) &&
    hasCharges(existing) === hasCharges(incoming) &&
    // 「仅进行攻击」维（缚父临危）：与全局增伤是两条独立轨，不判同源
    ('attackOnly' in existing ? Boolean(existing.attackOnly) : false) ===
      ('attackOnly' in incoming ? Boolean(incoming.attackOnly) : false) &&
    // 「仅非自身阵营目标」维（合纵连横）：与全域增伤是两条独立轨，不判同源
    ('targetFactionNotSelf' in existing ? Boolean(existing.targetFactionNotSelf) : false) ===
      ('targetFactionNotSelf' in incoming ? Boolean(incoming.targetFactionNotSelf) : false)
  );
}

/**
 * 同类型冲突「取较高替换」时，把胜者的伤害过滤字段写到存活实例。
 * 胜者有字段则写入；胜者缺省则 delete，避免败者过滤维残留导致错吃/错收窄。
 */
export function applyDamageFilterFromWinner(
  surviving: { damageSource?: 'basic' | 'skill'; skillTypes?: SkillType[]; damageType?: 'physical' | 'strategy' },
  winner: { damageSource?: 'basic' | 'skill'; skillTypes?: SkillType[]; damageType?: 'physical' | 'strategy' },
): void {
  if ('damageSource' in winner && winner.damageSource != null) surviving.damageSource = winner.damageSource;
  else delete surviving.damageSource;
  if ('skillTypes' in winner && winner.skillTypes != null) surviving.skillTypes = winner.skillTypes;
  else delete surviving.skillTypes;
  if ('damageType' in winner && winner.damageType != null) surviving.damageType = winner.damageType;
  else delete surviving.damageType;
}

/**
 * 衰减类状态（`decayFifths` / `decayEighths`）重挂 = 刷新：份数与满额率一并重置。
 *
 * 官方文案**未写**「层数 / 可叠加」的衰减效果走「每次施加可刷新」语义——
 * 抚民励德 / 断首何怒「每回合行动时使自身受到的所有伤害降低 80%」：回合开始重挂即回满额，
 * 否则残留份数会把本次刷新打回（旧实现只替换 `rate`，`fifths` 仍停在上一回合的剩余值，
 * 显示 0.8 但下一次受击又按旧份数算回 0.48）。
 *
 * 一次性施加的既有衰减战法（疮痍累身 / 恃强淬锋 / 谋议宏图）不受影响。
 */
export function refreshDecayCounters(same: Status, create: CreateStatus): void {
  if (
    (same.type === 'damage_boost' || same.type === 'damage_reduce') &&
    (create.type === 'damage_boost' || create.type === 'damage_reduce')
  ) {
    if (create.decayFifths) {
      same.fifths = create.decayFifths;
      same.fifthsBase = create.decayFifths;
      same.baseRate = create.rate;
    }
    if (create.decayEighths) {
      same.eighths = create.decayEighths;
      same.baseRate = create.rate;
    }
  }
  // 造成伤害按份衰减（抚民励德「每次施加可刷新」）：同源重挂 → 份数与满额数值一并重置
  const dealParts = 'decayOnDeal' in create ? create.decayOnDeal : undefined;
  // 每回合结束按份衰减（敛微穷极「每次施加可刷新」）：同源重挂 → 份数与满额率重置
  const roundParts = 'decayRoundParts' in create ? create.decayRoundParts : undefined;
  if (roundParts && (same.type === 'damage_boost' || same.type === 'damage_reduce') && (create.type === 'damage_boost' || create.type === 'damage_reduce')) {
    same.roundParts = roundParts;
    same.roundPartsBase = roundParts;
    same.baseRate = create.rate;
  }
  if (dealParts) {
    if (same.type === 'damage_reduce' && create.type === 'damage_reduce') {
      same.dealParts = dealParts;
      same.dealPartsBase = dealParts;
      same.baseRate = create.rate;
    } else if (
      (same.type === 'attack_buff' || same.type === 'defense_buff' || same.type === 'strategy_buff' || same.type === 'speed_buff') &&
      (create.type === 'attack_buff' || create.type === 'defense_buff' || create.type === 'strategy_buff' || create.type === 'speed_buff')
    ) {
      same.dealParts = dealParts;
      same.dealPartsBase = dealParts;
      same.baseAmount = create.amount;
    }
  }
}

/**
 * 冲突分桶用正负号：负 / 零 / 正 → -1 / 0 / 1。
 * sameType 找同号时跳过反号，让同号走取较高；反号仍走既有共存。
 */
export function conflictSign(v: number): -1 | 0 | 1 {
  return v < 0 ? -1 : v > 0 ? 1 : 0;
}

/** 读取状态数值（规避取层数，攻击/防御/减伤取数值/比率） */
export function statusValue(x: CreateStatus | Status): number {
  if (x.type === 'evasion') return x.stacks;
  return 'amount' in x ? x.amount : 'rate' in x ? x.rate : 0;
}

/**
 * 是否带**显式叠层标记**（同源重复施加才累加；否则走默认刷新，见 CreateStatus 顶部口径）。
 *  - 通用 `stack: true`：官方文案写「可叠加」/「层数」的属性类、减伤、士气、范围、增伤等；
 *  - `damage_boost` 既有层数语义：`stacks`（银龙冲阵 / 攻其不备 / 文德椒房 / 九伐中原 / 徽言龙凤 /
 *    恃强淬锋 / 七步释嫌）或 `chargesStack`（七步释嫌：带 charges 仍累加）。
 * `evasion` 的「层数式必挡」走入口的**状态类互斥**（先施加者生效），不依赖本函数。
 */
export function isExplicitStackCreate(create: CreateStatus): boolean {
  if (create.type === 'damage_boost') {
    if (create.chargesStack) return true;
    if (create.stacks != null) return true;
  }
  return 'stack' in create && create.stack === true;
}

export const DEBUFF_TYPES: StatusType[] = ['confusion', 'rampage', 'cowardice', 'hesitation', 'siege', 'sorcery', 'burning', 'panic', 'unrest', 'curse', 'ignite', 'taunt'];

/** 移除有益效果的来源优先级（用户 2026-09-19 口径）：被动 > 指挥 > 主动 = 追击 */
export const SKILL_TYPE_PRIORITY: Record<SkillType, number> = { passive: 2, command: 1, active: 0, pursuit: 0 };

/**
 * 是否为**有益**状态（看破 / 索敌 / 驱逐 / 火积「移除其有益效果」的判定）：
 * - 属性类（攻击/防御/谋略/速度）与士气：按 `amount` 正负（>0 有益）；
 * - 增减伤 `damage_boost`：`caused` 正值 = 增伤、`taken` 负值 = 减伤（有益），反之为有害；
 * - 减伤 `damage_reduce`：`rate > 0` 有益；
 * - 恢复提高 `heal_boost`：`rate > 0` 有益（rate<0 = 受到恢复效果降低，有害）；
 * - 白名单：发动率提升 / 洞察 / 免疫怯战 / 规避（层数式与概率式）/ 连击 / 分兵 / 休整 / 急救 /
 *   援护 / 无视防御 / 攻击距离 / 先手 / 反击 / 受击标记 / 叠层待发 / 无视规避 / 控制扩散 / 准备跳过。
 * 控制 / DoT / 围困 / 挑衅等有害或中性一律 false。
 */
export function isBeneficialStatus(s: Status): boolean {
  // 状态目录见 `action/statusCatalog.ts`（P2-7 状态分派表化）。
  // 目录的类型是 `{ [T in StatusType]: … }` → **新增状态类型时编译不过**，
  // 不会再像原来的 switch 那样静默落进 default。
  // 这里的断言只为绕过「按 s.type 索引得到联合函数类型」这一 TS 限制，
  // 目录本身的穷尽性由类型系统保证。
  return (STATUS_CATALOG as Record<StatusType, { beneficial: (s: Status) => boolean }>)[s.type].beneficial(s);
}

/** 移除所有有害状态（孙权九锡黄龙） */
export function removeDebuffs(ctx: CombatContext, targets: UnitState[]): void {
  // 带 `undispellable`（威震逍遥「以上效果无法被移除」）的状态跳过，其余有害状态全清
  const isRemovable = (s: Status) =>
    DEBUFF_TYPES.includes(s.type as StatusType) && !('undispellable' in s && s.undispellable);
  for (const t of targets) {
    if (!t.alive) continue;
    const before = t.statuses.filter(isRemovable);
    for (const s of before) {
      ctx.events.push({
        type: 'status_expired',
        unitId: t.general.id,
        statusType: s.type,
      });
    }
    t.statuses = t.statuses.filter((s) => !isRemovable(s));
  }
}

/**
 * 移除目标身上的**有益**状态（看破 / 索敌 / 驱逐 / 火积「移除其有益效果」；
 * 汜水关【追加】关羽「动摇生效时将同时移除目标的有益效果」复用同一入口）：
 * ① 只移除**有益**状态（`isBeneficialStatus`，不会误删打在敌人身上的减益）；
 * ② 来源优先级过滤（用户 2026-09-19 口径：被动 > 指挥 > 主动 = 追击）——施法战法只能移除
 *    「来源战法类型优先级 ≤ 自身」的有益状态；
 * ③ 带 `undispellable`（威震逍遥「以上效果无法被移除」）的状态跳过。
 */
export function heishanFlat(g: { secondaryTroop?: string; attack: number; defense: number; strategy: number; speed: number }, kind: 'attack' | 'defense' | 'strategy' | 'speed'): number {
  if (g.secondaryTroop !== '黑山长弓') return 0;
  const panel = { attack: g.attack, defense: g.defense, strategy: g.strategy, speed: g.speed };
  const hi = Math.max(panel.attack, panel.defense, panel.strategy, panel.speed);
  const lo = Math.min(panel.attack, panel.defense, panel.strategy, panel.speed);
  return (panel[kind] === hi ? 10 : 0) + (panel[kind] === lo ? -20 : 0);
}

/** 生效属性：面板基础值 + 部队加成点数 + 战法点数增减（攻击/防御/谋略/速度）+ 百分比增减。
 *  百分比按「当前生效属性（含部队加成与点数增减后）」结算：eff = base + formation + flat，再 + round(eff × Σpercent/100)。
 *  正负独立：攻击增益(+)与攻击降低(-)互不抵消，各自相加。
 *  `ignoreExpired`：只给出手顺序/回合重排用——第 2 组状态在行动开始时递减到 0 后，
 *  按包内语义要等到再下一次行动才移除；排序发生在移除之前，不能让 remaining=0 的旧速度继续影响出手。 */
export function strategyTargetStrategy(attacker: UnitState | undefined, target: UnitState): number {
  const base = target.general.strategy;
  if (!attacker) return base;
  const ignore = sumRates(
    attacker.statuses.filter(
      (s): s is Extract<Status, { type: 'ignore_def' }> => s.type === 'ignore_def' && s.damageType === 'strategy'
    ),
    'ignore_def'
  );
  return applyIgnoreDef(base, ignore);
}

/**
 * 生效士气 = 面板士气 + 所有 morale_boost 点数之和。
 * 不改写 `general.morale`（避免污染 BattleConfig 原对象）。
 */
export function effectiveMorale(unit: UnitState): number {
  const base = unit.general.morale ?? 100;
  const bonus = unit.statuses
    .filter((s): s is Extract<Status, { type: 'morale_boost' }> => s.type === 'morale_boost')
    .reduce((sum, s) => sum + s.amount, 0);
  return base + bonus;
}

/**
 * 本次伤害上下文：增减伤按来源 / 战法类型 / 伤害类型过滤。
 * 缺省字段 = 该维不限制。
 */
export type DamageHitContext = {
  damageSource?: 'basic' | 'skill';
  damageType?: DamageType;
  skillType?: SkillType;
  /** 本次伤害来源战法 id：供 `skillIds` 过滤维使用（守静却敌只提升自身伤害） */
  skillId?: string;
  /** DoT 类型（仅 DoT 挂上时结算携带）：供 `dotTypes` 过滤维使用（全主诿异） */
  dotType?: DotType;
  /** 分兵溅射伤害（普攻衍生）：不算「进行攻击」（侵掠如火概率增伤不吃分兵） */
  split?: boolean;
  /** 本次伤害按「进行攻击」口径计入（乘间击隙 240% 群体攻击）：供 `attackOnly` 增伤判定 */
  attack?: boolean;
};

/**
 * 增减伤/减伤是否计入本次伤害。hit 缺省或某维缺省 = 该维不限制。
 */
export function avoidChargeRateOf(target: UnitState, hit?: DamageHitContext): number {
  const s = target.statuses.find(
    (x): x is Extract<Status, { type: 'avoid_charge' }> => x.type === 'avoid_charge' && x.stacks > 0
  );
  if (!s) return 0;
  return (hit?.damageType === 'strategy' ? s.perStackRateStrategy : undefined) ?? s.perStackRate;
}

export function firstHitReduceKind(
  s: { firstHitPerRound?: true | 'attack' | 'strategy' },
  hit?: DamageHitContext
): string {
  if (s.firstHitPerRound !== 'attack' && s.firstHitPerRound !== 'strategy') return 'any';
  return hit?.damageType === 'strategy' ? 'strategy' : 'attack';
}

/**
 * 本状态本次是否吃「每回合首次」减伤：按 `firstHitPerRound` 与该次伤害**类型**过滤 ——
 * 普攻（`damageType` 缺省为物理）也算攻击伤害，故只在显式给 `'strategy'` 时排除物理伤害。
 */
export function firstHitReduceMatches(
  s: { firstHitPerRound?: true | 'attack' | 'strategy' },
  hit?: DamageHitContext
): boolean {
  const kind = s.firstHitPerRound;
  if (kind !== 'attack' && kind !== 'strategy') return true;
  const damageType = hit?.damageType ?? 'physical';
  return kind === 'attack' ? damageType === 'physical' : damageType === 'strategy';
}

/** 宝物「不屈」：受击叠层式减伤（值 = stacks × perStack；stacks 由受击钩子累加、回合开始清零） */
export function hurtStackReduceOf(target: UnitState): number {
  return target.statuses
    .filter((s): s is Extract<Status, { type: 'hurt_stack' }> => s.type === 'hurt_stack' && s.mode === 'reduce')
    .reduce((a, s) => a + s.stacks * s.perStack, 0);
}

/** 宝物「破浪」：受击叠层式增伤（同上，进造成侧增伤池） */
export function hurtStackBoostOf(source: UnitState): number {
  return source.statuses
    .filter((s): s is Extract<Status, { type: 'hurt_stack' }> => s.type === 'hurt_stack' && s.mode === 'boost')
    .reduce((a, s) => a + s.stacks * s.perStack, 0);
}

/** 宝物·受击钩子（不屈 / 破浪 叠层，避险 首次受击触发规避）；实际扣兵 > 0 后调用，无宝物时零开销 */
export function updateTreasureOnHurt(ctx: CombatContext, target: UnitState): void {  for (const s of [...target.statuses]) {
    if (s.type === 'hurt_stack') {
      if (s.stacks < s.maxStacks) s.stacks += 1;
    } else if (s.type === 'hurt_evade_once') {
      target.statuses.push({
        type: 'evasion',
        stacks: 1,
        appliedRound: ctx.currentRound,
        sourceSkillType: s.sourceSkillType,
        sourceSkillId: s.sourceSkillId,
      });
      target.statuses = target.statuses.filter((x) => x !== s);
      ctx.events.push({ type: 'treasure_evade_triggered', unitId: target.general.id, skillId: s.sourceSkillId });
    }
  }
}

/**
 * 宝物·「穿影」（镂影·三阶）计数钩子：携带者对敌军造成一次**攻击伤害**后调用。
 * 官方「自身每对敌军造成 4 次攻击伤害，下次行动前对 3 距离内敌军单体发动 1 次攻击」——
 * 每累计 `every` 次攻击伤害攒下 1 次触发机会（`pending`），由行动开始的钩子消耗。
 * 口径：攻击伤害 = 普攻 / 物理主动 / 追击（`isAttackHitForProc`），不含 DoT / 分兵溅射 / 反击。
 */
export function updateTreasureOnAttackHit(ctx: CombatContext, attacker: UnitState): void {
  for (const s of attacker.statuses) {
    if (s.type !== 'treasure_attack_hit_charge') continue;
    s.counter += 1;
    if (s.counter < s.every) continue;
    s.counter -= s.every;
    s.pending += 1;
    ctx.events.push({
      type: 'treasure_charge_ready',
      unitId: attacker.general.id,
      skillId: s.sourceSkillId,
      detail: `【穿影】累计 ${s.every} 次攻击伤害 → 下次行动前额外发动 1 次攻击（已攒 ${s.pending} 次）`,
    });
  }
}

/**
 * 增减伤倍率（神兵天降/大赏三军/血溅黄砂）：伤害方的「造成伤害提高」与受击方的「受到伤害提高」，
 * 分别由各自 statuses 上对应方向（caused/taken）的 damage_boost 状态数值相加，无效果时为 1。
 * 造成侧增伤（血溅黄砂等）不会放大自身受到的伤害。
 * 消费方：buffMult 按「单一总和」模型把两侧增伤与受击方减伤（damage_reduce）求和后 clamp 下限 10%。
 * @param hit 本次伤害上下文；缺省不过滤（旧调用保持原行为）
 */
/** 「进行攻击」判定（侵掠如火口径）：普通攻击 / 物理主动战法 / 追击战法；
 *  不含分兵溅射（split）、反击、指挥代打（skillType:'command'）与 DoT。 */
export function isAttackHitForProc(hit?: DamageHitContext): boolean {
  if (!hit || hit.damageType !== 'physical' || hit.dotType || hit.split) return false;
  if (hit.damageSource === 'basic') return true;
  // 显式标记为攻击的指挥伤害（乘间击隙「对敌军群体发动 1 次攻击」）
  if (hit.attack === true) return true;
  return hit.skillType === 'active' || hit.skillType === 'pursuit';
}

/** 进行攻击时概率增伤（侵掠如火）：按施法者被动 `attackProcBoost` 逐条掷一次，命中累加 rate。
 *  官方未写受士气影响（非战法发动率，属效果几率）→ 按固定概率判定，不走 moraleTriggerRate。 */
export function statusName(type: StatusType): string {
  // 状态目录见 `action/statusCatalog.ts`（P2-7）—— 状态名、诊断可读名、
  // 增益/减益类别、有益性判定四维同表；目录对 StatusType 双向穷尽（编译期保证）。
  return STATUS_CATALOG[type].name;
}

export function skillTypeName(type: SkillType): string {
  switch (type) {
    case 'passive': return '被动';
    case 'command': return '指挥';
    case 'active': return '主动';
    case 'pursuit': return '追击';
  }
}

// ─── 战法执行 ───

/**
 * 承担友军攻击伤害（舍身卫主）：前 N 回合、承担者位于指定站位时，
 * 将本次攻击伤害的结算目标改为承担者（防御/规避/兵力/受击均视其为受击者）。
 */
export const LIGHT_CAVALRY_ATTACK_LIMIT = 4;

/**
 * 轻骑兵「战斗开始后前 4 次攻击造成伤害 +18%」——
 * 是否仍在次数内（**读**计数，不消耗；消耗在 `consumeAttackCharges` 内统一 +1）。
 * 非轻骑兵 / 非「进行攻击」/ 次数用尽 → false。
 */
export function snapshotPursuitBoostCharges(unit: UnitState): Map<Status, number> {
  const snap = new Map<Status, number>();
  for (const s of unit.statuses) {
    if (s.type !== 'damage_boost' || s.charges == null) continue;
    if (s.direction === 'taken') continue;
    if (s.skillTypes && !s.skillTypes.includes('pursuit')) continue;
    snap.set(s, s.charges);
  }
  return snap;
}

export function consumePursuitBoostOnCast(unit: UnitState, snap: Map<Status, number>): void {
  for (const [s, charges] of snap) {
    if (s.type !== 'damage_boost' || s.charges == null) continue;
    if (!unit.statuses.includes(s)) continue; // 已被伤害分支整条消耗
    if (s.charges !== charges) continue; // 伤害分支已扣过一次
    s.charges -= 1;
    if (s.charges <= 0) unit.statuses = unit.statuses.filter((x) => x !== s);
  }
}

export function hurtStackBoostStatuses(ctx: CombatContext, target: UnitState): void {
  for (const s of [...target.statuses]) {
    if (s.type !== 'damage_boost' || s.perStack == null) continue;
    if (s.stacksOnDeal === true) continue; // 「善战」走造成伤害叠层，不吃受击叠层
    const max = s.maxStacks ?? 1;
    const stacks = s.stacks ?? 1;
    if (stacks >= max) continue;
    s.stacks = stacks + 1;
    s.rate += s.perStack;
    const dirName = s.direction === 'caused' ? '造成的' : '受到的';
    ctx.events.push({
      type: 'status_changed',
      unitId: target.general.id,
      statusType: 'damage_boost',
      detail: `${dirName}伤害提高至 ${Math.round(s.rate * 100)}%（${s.stacks} 层）`,
    });
  }
}

/**
 * 造成伤害叠层（宝物锻造词条「善战」：每造成一次攻击或策略伤害，自身攻击或策略伤害提高 2%，
 * 可叠加 3~7 次 —— 层数上限固定取官方区间上限 7，数据侧 `AffixDef` 只存每层数值、区间未结构化）。
 * 触发口径与受击叠层对称：`actual > 0`（实际扣兵）后由伤害结算统一调用，`rate += perStack`、
 * `stacks += 1`，达到 `maxStacks` 停止；DoT 跳伤同样算「造成伤害」。
 */
export function dealStackBoostStatuses(ctx: CombatContext, source: UnitState): void {
  for (const s of [...source.statuses]) {
    if (s.type !== 'damage_boost' || s.perStack == null || s.stacksOnDeal !== true) continue;
    const max = s.maxStacks ?? 1;
    const stacks = s.stacks ?? 1;
    if (stacks >= max) continue;
    s.stacks = stacks + 1;
    s.rate += s.perStack;
    ctx.events.push({
      type: 'status_changed',
      unitId: source.general.id,
      statusType: 'damage_boost',
      detail: `造成的伤害提高至 ${Math.round(s.rate * 100)}%（${s.stacks} 层）`,
    });
  }
}

/**
 * 宝物锻造词条「藏锋」：若上回合未进行普通攻击，本回合首次普攻无视目标 `rate` 比例防御。
 * 条件读 `UnitState.basicAttackedLastRound`（满值 `false` 才生效，第 1 回合为 `undefined` 不生效 ——
 * 战斗开始时本就没有「上回合」）；一次性靠 `usedRound` 记账，不消耗状态本体（效果每回合按条件复现）。
 * 返回本次应叠加的无视防御比例（0 = 不生效）。**唯一结算点**：`hooks.dealAttack`。
 */
export function consumeBasicIgnoreDef(ctx: CombatContext, unit: UnitState): number {
  if (unit.basicAttackedLastRound !== false) return 0;
  let total = 0;
  for (const s of unit.statuses) {
    if (s.type !== 'basic_ignore_def') continue;
    if (s.usedRound === ctx.currentRound) continue;
    s.usedRound = ctx.currentRound;
    total += s.rate;
    ctx.events.push({
      type: 'status_changed',
      unitId: unit.general.id,
      statusType: 'basic_ignore_def',
      detail: `藏锋：本次普攻无视目标 ${Math.round(s.rate * 100)}% 防御`,
    });
  }
  return Math.min(total, 1);
}

/**
 * 受击按份衰减（恃强淬锋 / 疮痍累身）：受匹配伤害且实际扣兵后 fifths −1；
 * rate = baseRate × fifths / fifthsBase；fifths ≤ 0 则移除。
 * damage_boost（恃强淬锋，增减伤）与 damage_reduce（疮痍累身，减伤，按 damageType 分轨）通用。
 */
export function consumeSplitCharges(unit: UnitState): void {
  for (const s of [...unit.statuses]) {
    if (s.type !== 'split' || !('charges' in s) || s.charges == null) continue;
    s.charges -= 1;
    if (s.charges <= 0) unit.statuses = unit.statuses.filter((x) => x !== s);
  }
}

/**
 * 伤害段连锁：当前概率 `p = chance`；`p > 0` 时按施法者士气判定，成功则去掉 chain 后以 `random_single` 再打同一段，然后 `p -= decay`。
 * 递归调用已剥离 chain，不会无限递归；decay ≤ 0 时只追加一段后停止。
 */
export const YANGSHA_MAX_EXTRA_ATTACKS = 20;

/**
 * 一类指挥的「行动时分段」入口（言出必克「一类减伤 + 每回合行动时判定」）：
 * 与二类指挥共用 `executeOnActSegments`（窗口 / 几率 / once 语义一致），但只处理 `phase:'prep'` 的指挥，
 * 且不经二类指挥的锁定与动态发动率逻辑。
 */
export function consumeControlSpread(ctx: CombatContext, holder: UnitState, status: Status): void {
  holder.statuses = holder.statuses.filter((s) => s !== status);
  ctx.events.push({
    type: 'status_expired',
    unitId: holder.general.id,
    statusType: 'control_spread',
  });
}

/**
 * 段级「每次发动后伤害率递增」探测（自擅江表：只有「此策略攻击」段递增；计数仍按整次发动 +1）：
 * 递归穿透 chance_group / random_pick / morale_branch 等元输出。
 */
export function hasRatePerCastSegment(outputs: SkillOutput[] | undefined): boolean {
  if (!outputs) return false;
  for (const o of outputs) {
    if (o.kind === 'random_pick') {
      if (o.options.some((opts) => hasRatePerCastSegment(opts))) return true;
      continue;
    }
    if (o.kind === 'chance_group') {
      if (hasRatePerCastSegment(o.outputs)) return true;
      continue;
    }
    if (o.kind === 'morale_branch') {
      if (hasRatePerCastSegment(o.high) || hasRatePerCastSegment(o.low)) return true;
      continue;
    }
    if ('ratePerCast' in o && o.ratePerCast != null) return true;
  }
  return false;
}

/**
 * 每次发动后伤害率递增（及锋而试「每次发动后伤害率增加 40.0%」）：
 * 本次结算的加算值 = `skill.damageRatePerCast` × **此前**发动次数。
 * 计数在 `executeSkillWithTargets` 结算完成后 +1，故这里读到的是「此前发动次数」；不封顶、整场累计。
 */
export function damageRatePerCastBonus(
  ctx: CombatContext,
  caster: UnitState,
  skill: Skill,
  /** 段级覆盖（自擅江表：只有「此策略攻击」段递增，友军伤害段不涨） */
  stepOverride?: number
): number {
  const step = stepOverride ?? skill.damageRatePerCast;
  if (step == null) return 0;
  const prior = ctx.skillCastCounters?.get(`${caster.general.id}:${skill.id}`) ?? 0;
  return step * prior;
}

/**
 * 普通攻击**命中并实际结算后**的钩子（疾风迅雷「普攻命中目标后 40% 几率使其混乱」）：
 * 仅**攻击者自身**携带的战法触发（用户 2026-09-19 确认）；被规避（未命中）时不触发。
 * 按 `onBasicHit.rate` 经士气修正掷一次（几率类一律吃士气加成），命中则对该普攻目标执行 output。
 */
export type StacksReducePassive = Extract<Skill, { type: 'passive' }>;

/**
 * 层数型受伤减免（百战无怯）·初始化：战斗开始即 maxStacks 层，挂一个 `damage_reduce`
 * （rate = perStack × 层数，整场常驻）；同一「战法 × 携带者」只初始化一次。
 */
export function changeStacksReduce(ctx: CombatContext, unit: UnitState, skill: StacksReducePassive, delta: number): number {
  const cfg = skill.stacksReduceHeal;
  if (!cfg || !unit.alive) return 0;
  ctx.stacksReduceCounters ??= new Map();
  const key = `${unit.general.id}:${skill.id}`;
  const cur = ctx.stacksReduceCounters.get(key) ?? 0;
  const next = Math.max(0, Math.min(cfg.maxStacks, cur + delta));
  if (next === cur) return 0;
  ctx.stacksReduceCounters.set(key, next);
  const st = unit.statuses.find((s) => s.type === 'damage_reduce' && s.sourceSkillId === skill.id);
  if (st && st.type === 'damage_reduce') st.rate = cfg.perStack * next;
  return next - cur;
}

/** 百战无怯·掉层回血：每次实际掉 1 层按 healRate%（受携带者谋略缩放）恢复自身 */
export function isDealStackTrack(s: Status, track: CreateStatus): boolean {
  if (s.type !== track.type) return false;
  const read = (v: unknown, key: 'direction' | 'damageType'): string | undefined =>
    (v as Record<string, unknown>)[key] as string | undefined;
  if ((read(s, 'direction') ?? 'caused') !== (read(track, 'direction') ?? 'caused')) return false;
  return read(s, 'damageType') === read(track, 'damageType');
}

/**
 * 友军「造成匹配伤害后叠层」（久战熟谋）：持有者每次造成匹配伤害（实际扣兵 > 0）后，
 * 把「挂在其身上、来源战法带 `allyDealStack`」的状态**同源再施加一次**（叠层与上限由状态自身 `maxStacks` 控制）。
 * 注意：状态挂在**友军**身上，而战法由指挥携带者持有——故按「持有者身上的状态 → 来源战法」回溯，
 * 而不是查持有者自己的 commandSkillIds。归属沿用原施法者（`sourceUnitId`）。
 * ⚠️ 但只认「**该条轨的跟踪状态**」本身（`isDealStackTrack`）：同一战法可能同时在两侧挂状态
 * （知己知彼：我军侧 caused 增伤跟踪 + 敌军侧 taken 增伤），只按 `sourceSkillId` 回溯会让敌军的
 * taken 状态触发**我军侧 caused 轨**——敌方自己打出伤害后白叠「造成伤害提高」（2026-10-18 用户报障）。
 */
export function triggerAllySlotBoostWatch(ctx: CombatContext, actor: UnitState, firedSkillId: string): void {
  const w = ctx.allySlotBoostWatch;
  if (!w || ctx.allySlotBoostFired) return;
  if (w.slots.some((s) => s.unitId === actor.general.id && s.skillId === firedSkillId)) ctx.allySlotBoostFired = true;
}

/**
 * 友军兵力阈值首次跨越·指挥版（鏖兵卫主「当自身位于中军及前锋时，大营兵力首次低于初始兵力的
 * 90%、70%、50% 时，自身必定援护友军群体 1 回合，且自身下 2 次受到的伤害大幅度降低」）：
 * 受击者（实际扣兵）若为某指挥战法 `allyTroopThreshold.watchPosition` 站位，则遍历**同侧**携带者，
 * 逐档检查未触发过的阈值（`ctx.allyTroopThresholdKeys` 去重）→ 由携带者对自己结算 output。
 * 同一次结算跨越多档只结算 1 次（不重复援护/叠加次数），与被动版 `triggerTroopThresholdBuff` 同口径。
 */
export function elephantImmuneToCommand(skillType: SkillType, target: UnitState): boolean {
  return skillType === 'command' && target.general.secondaryTroop === '象兵';
}

/** 过滤掉受指挥免疫（象兵）的目标：用于指挥战法的选目标阶段 */
export function hasStrategyDamageIn(outs: SkillOutput[]): boolean {
  return outs.some((o) => {
    switch (o.kind) {
      case 'strategy_damage':
        return true;
      case 'schedule_strike':
        return hasStrategyDamageIn(o.output);
      case 'conditional':
        return hasStrategyDamageIn(o.outputs);
      case 'chance_group':
        return hasStrategyDamageIn(o.outputs);
      case 'combo_tag':
        return hasStrategyDamageIn(o.outputs);
      case 'random_pick':
        return o.options.some((g) => hasStrategyDamageIn(g));
      case 'morale_branch':
        return hasStrategyDamageIn(o.high) || hasStrategyDamageIn(o.low);
      default:
        return false;
    }
  });
}

/**
 * 未雨绸缪「再次发动」修正后的输出：伤害 / 恢复率 × 0.5，并给**每个**策略伤害段挂机制 161
 * （无视目标 30% 谋略属性，受谋略缩放、成长率 0.15/点）。
 * 递归下钻的理由同 `hasStrategyDamageIn`：只改顶层会让嵌套段按原值结算。
 */
export function scaleRecastOutputs(outs: SkillOutput[], ignore: { pct: number; growth: number }): SkillOutput[] {
  return outs.map((o) => {
    let next = o;
    if ('rate' in next && typeof next.rate === 'number') {
      next = { ...next, rate: next.rate * 0.5 } as SkillOutput;
    }
    const st = 'status' in next ? (next.status as { rate?: number } | undefined) : undefined;
    if (st && typeof st.rate === 'number') {
      next = { ...next, status: { ...st, rate: st.rate * 0.5 } } as SkillOutput;
    }
    switch (next.kind) {
      case 'strategy_damage':
        return { ...next, ignoreStrategyPct: ignore.pct, ignoreStrategyGrowthRate: ignore.growth } as SkillOutput;
      case 'schedule_strike':
        return { ...next, output: scaleRecastOutputs(next.output, ignore) } as SkillOutput;
      case 'conditional':
        return { ...next, outputs: scaleRecastOutputs(next.outputs, ignore) } as SkillOutput;
      case 'chance_group':
        return { ...next, outputs: scaleRecastOutputs(next.outputs, ignore) } as SkillOutput;
      case 'combo_tag':
        return { ...next, outputs: scaleRecastOutputs(next.outputs, ignore) } as SkillOutput;
      case 'random_pick':
        return { ...next, options: next.options.map((g) => scaleRecastOutputs(g, ignore)) } as SkillOutput;
      case 'morale_branch':
        return {
          ...next,
          high: scaleRecastOutputs(next.high, ignore),
          low: scaleRecastOutputs(next.low, ignore),
        } as SkillOutput;
      default:
        return next;
    }
  });
}

export function scaleDamageHealOutputs(outputs: SkillOutput[], factor: number): SkillOutput[] {
  const scaleRate = (v: number): number => (v === 0 ? 0 : roundRate(v * factor));
  const scaleRateOrRange = (v: number | [number, number]): number | [number, number] =>
    Array.isArray(v) ? [scaleRate(v[0]), scaleRate(v[1])] : scaleRate(v);
  return outputs.map((raw) => {
    const out = structuredClone(raw) as unknown as Record<string, unknown>;
    switch (out.kind) {
      case 'physical_damage': {
        if (out.rate != null) out.rate = scaleRateOrRange(out.rate as number | [number, number]);
        const byHigher = out.recipientDamageByHigherStat as { attackRate: number; strategyRate: number } | undefined;
        if (byHigher) {
          out.recipientDamageByHigherStat = {
            attackRate: scaleRate(byHigher.attackRate),
            strategyRate: scaleRate(byHigher.strategyRate),
          };
        }
        break;
      }
      case 'strategy_damage':
      case 'positional_physical_damage':
        if (out.rate != null) out.rate = scaleRateOrRange(out.rate as number | [number, number]);
        break;
      case 'heal':
        out.rate = scaleRate(out.rate as number);
        break;
      case 'grant_first_aid':
        out.healRate = scaleRate(out.healRate as number);
        break;
      case 'inflict_status': {
        const statuses = (
          Array.isArray(out.status) ? out.status : [out.status]
        ) as Array<Record<string, unknown>>;
        for (const st of statuses) {
          if (!st) continue;
          if (['sorcery', 'burning', 'panic', 'unrest', 'curse', 'ignite'].includes(String(st.type)) && st.rate != null) {
            st.rate = scaleRate(st.rate as number);
          }
        }
        break;
      }
      case 'chance_group':
        out.outputs = scaleDamageHealOutputs(out.outputs as SkillOutput[], factor);
        break;
      case 'random_pick':
        out.options = (out.options as SkillOutput[][]).map((option) => scaleDamageHealOutputs(option, factor));
        break;
      case 'morale_branch':
        out.high = scaleDamageHealOutputs((out.high ?? []) as SkillOutput[], factor);
        out.low = scaleDamageHealOutputs((out.low ?? []) as SkillOutput[], factor);
        break;
      default:
        break;
    }
    return out as unknown as SkillOutput;
  });
}

/**
 * 友军「再次发动」监听（赐剑长驱）：我军全体**每回合首次成功释放主动战法后**，由存活携带者按
 * 「基础几率（受谋略缩放）× 士气」判定一次；命中则该友军立即再次发动**同一战法**——跳过所有准备回合、
 * 重新选目标，但只造成原战法 `factor` 倍的伤害与恢复效果（见 scaleDamageHealOutputs）。
 * 逐「友军 × 每回合首次成功主动」只判定一次；再次发动走 executeSkillWithTargets（不会再触发本监听）。
 */
export function prunePendingStacks(ctx: CombatContext, unit: UnitState): void {
  const dead = unit.statuses.filter(
    (s): s is Extract<Status, { type: 'pending_stacks' }> =>
      s.type === 'pending_stacks' && s.boostStacks <= 0 && s.reduceStacks <= 0
  );
  if (dead.length === 0) return;
  unit.statuses = unit.statuses.filter(
    (s) => !(s.type === 'pending_stacks' && s.boostStacks <= 0 && s.reduceStacks <= 0)
  );
  for (const _s of dead) {
    ctx.events.push({ type: 'status_expired', unitId: unit.general.id, statusType: 'pending_stacks' });
  }
}

/**
 * 宝物「济世」：受到**下一次**伤害后**全部层数**清空（本次伤害已由 `sumReduce` 计入）。
 * 用户 2026-10-17 口径：可无限叠加、只覆盖一次攻击 —— 与奉令护蜀的「层数待发」同型，不分伤害类型、不分来源。
 */
export function consumeNextHitReduce(ctx: CombatContext, unit: UnitState): void {
  const list = unit.statuses.filter((s) => s.type === 'damage_reduce' && s.consumeOnHurt);
  if (list.length === 0) return;
  unit.statuses = unit.statuses.filter((s) => !(s.type === 'damage_reduce' && s.consumeOnHurt));
  for (const _s of list) {
    ctx.events.push({ type: 'status_expired', unitId: unit.general.id, statusType: 'damage_reduce' });
  }
}

/** 叠层待发·下次普攻增伤（奉令护蜀）：仅**普通攻击**读取（不含分兵溅射）。
 *  只读 `boostStacks`（减伤层不参与本段，两段独立计数）。 */
export function pendingStacksBoostOf(source: UnitState, hit?: DamageHitContext): number {
  if (!hit || hit.damageSource !== 'basic' || hit.split) return 0;
  let boost = 0;
  for (const s of source.statuses) {
    if (s.type === 'pending_stacks') boost += s.perLayerBoost * s.boostStacks;
  }
  return boost;
}

/** 叠层待发·下次受击减伤（奉令护蜀）：**任何**伤害都读取，只读 `reduceStacks`。 */
export function pendingStacksReduceOf(target: UnitState): number {
  let reduce = 0;
  for (const s of target.statuses) {
    if (s.type === 'pending_stacks') reduce += s.perLayerReduce * s.reduceStacks;
  }
  return reduce;
}

/**
 * 被动「成功发动普通攻击 / 主动战法 / 追击战法后」触发（三军夺帅）：三种来源每次成功后各结算一次 output。
 * 与 `triggerPassiveAfterActive`（仅主动战法）区分；无次数上限。
 * 调用点：普攻（performNormalAttack）／主动释放（普通 + 准备完成）／追击成功释放。
 * 注意：本钩子输出的伤害段**不再**回触发本钩子（只有三类「发动」动作会调用它），故无自递归。
 */
export function clampPercent(rate: number): number {
  return Math.max(0, Math.min(100, rate));
}

/** 回合开始：累计伤兵池按固定死亡率 `woundedDecayRate`（%）阵亡——由 runBattle 每回合开始时调用一次。
 *  只把池中兵力转入 totalDead（永久损失），`troops` 不变；返回本次**全队阵亡合计**（测试用）。
 *  阵亡按 `Math.round` 取整；未配置机制 / 阵亡率为 0 / 池为空时不做任何事。
 *  例：池 950、14% → 阵亡 round(133) = 133，剩 817（用户示例）。 */
export function matchOnHealVictim(cfg: OnHealConfig, caster: UnitState, target: UnitState): boolean {
  if (cfg.victim === 'self') return caster.general.id === target.general.id;
  return caster.side === target.side;
}

/** 受恢复触发率：基础率 × 施法者士气系数（缺省必中） */
export function onHurtSourceMaxDistance(caster: UnitState, skill: Skill, cfg: OnHurtConfig): number {
  if (cfg.sourceMaxDistance != null) {
    const delta = skillRangeOf(caster, skill.range) - skill.range;
    return Math.max(0, cfg.sourceMaxDistance + delta);
  }
  /**
   * ★ **未声明上限的「受击反击来源」战法，按自身够得着的距离封顶**（2026-11-29）。
   *
   * 之前这里直接 `return Infinity` —— 于是【回马】【健卒不殆】这类「对伤害来源反击」
   * 的战法**可以反击到地图上任何一个敌人**：缨宁号里许褚（攻击距离 2）站大营带【健卒不殆】，
   * 照样反击敌方前锋（距离 3）。用户一眼指出「许褚攻击范围才 2，带健卒反击不到任何人」。
   *
   * 分两种口径，因为两类反击「够得着」的定义不同：
   *   · **普攻反击**（`damageSource: 'basic'`，即 回马 / 健卒不殆）——
   *     逻辑是「他普攻我，我打回去」，打不打得到取决于我的**攻击距离**（`attackRangeOf`，
   *     含 range_buff 与二级兵种修正，与普攻同一口径）。
   *   · **其余反击**（法术反击：诱敌深入 / 以诱待来 / 当敌制决 …）——
   *     效果由**战法距离**决定（面板 range 5 = 任何位置都能反），不能拿攻击距离去砍，
   *     否则 2 距离的谋略将被无故削弱。按 `skillRangeOf`（含 skill_range_buff）封顶。
   *
   * 显式声明了 `sourceMaxDistance` 的战法（舍身卫主 2 / 赏顺伐逆 5）仍按声明走。
   */
  if (cfg.applyTo === 'source') {
    return cfg.damageSource === 'basic' ? attackRangeOf(caster) : skillRangeOf(caster, skill.range);
  }
  return Infinity;
}

/** 受击触发（盲侯奋勇/陷储立齐/同仇敌忾/缓师徐持）：扣兵后、阵亡标记前判定。
 *  反击等二次 applyDamage 不再递归（resolvingHurtHooks），避免盲侯循环。
 *  @param damageType 本次伤害类型；缺省不按 `onHurt.damageKind` 过滤（旧调用保持原行为）
 *  @param damageSource 伤害来源；缺省不传或 `'basic'` 均匹配 `cfg.damageSource==='basic'`，仅 `'skill'` 被拒绝
 *  @param timing 判定时机；缺省 `after_damage`（扣兵后）。`before_damage` 由 `applyDamage` 扣兵前调用 */
export function matchOnHurtVictim(
  ctx: CombatContext,
  skill: Skill,
  cfg: OnHurtConfig,
  caster: UnitState,
  victim: UnitState
): boolean {
  if (cfg.victim === 'self') return caster.general.id === victim.general.id;
  if (cfg.victim === 'ally') return caster.side === victim.side;
  if (cfg.victim === 'locked') {
    return ctx.lockedCommands.some(
      (l) =>
        l.skill.id === skill.id &&
        l.casterId === caster.general.id &&
        l.targets.some((t) => t.general.id === victim.general.id)
    );
  }
  return caster.side !== victim.side;
}

/** 受击触发率：可选谋略缩放 + 士气修正 */
export const STEAL_STAT_TYPE: Record<'attack' | 'defense' | 'strategy', 'attack_buff' | 'defense_buff' | 'strategy_buff'> = {
  attack: 'attack_buff',
  defense: 'defense_buff',
  strategy: 'strategy_buff',
};

/** 受击触发效果落点 */
export function findCoverGuard(ctx: CombatContext, victim: UnitState): UnitState | undefined {
  const team = victim.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
  return team.find(
    (u) =>
      u.alive &&
      u.general.id !== victim.general.id &&
      u.statuses.some(
        // cover 挂在**保护者**身上；protectId 缺省 = 援护友军全体（任何友军都代受），
        // 有值时只代受该友军的普攻（援护单体）
        (s) => s.type === 'cover' && (!s.protectId || s.protectId === victim.general.id)
      )
  );
}

/** 会改动兵力的伤害类事件（战报要在伤害数字后补「结算后兵力」） */
const TROOP_DAMAGE_TYPES = new Set(['damage', 'attack_hit', 'dot_tick', 'split_damage', 'share_damage']);

/**
 * 给「刚推入的动兵力事件」补上结算后兵力（`afterTroops`），供战报显示「（剩余 N）」。
 * 各伤害路径统一写法是「先 push 事件 → 紧接着 applyDamage」，所以这里从事件尾部往前找最近一条
 * 归因到本单位、且尚未写 afterTroops 的事件：
 *   - damage / attack_hit / dot_tick / split_damage：`targetId` = 受击者；
 *   - share_damage：`unitId` = 代为承担者（自己扣兵），`targetId` 是原受击者。
 * 找不到就跳过（例：援护代受 —— 事件 targetId 是被保护者，扣兵却发生在援护者身上）。
 */
export function annotateAfterTroops(ctx: CombatContext, unit: UnitState): void {
  for (let i = ctx.events.length - 1; i >= 0 && i >= ctx.events.length - 6; i--) {
    const ev = ctx.events[i];
    if (!TROOP_DAMAGE_TYPES.has(ev.type)) continue;
    const e = ev as Extract<BattleEvent, { type: 'damage' | 'attack_hit' | 'dot_tick' | 'split_damage' | 'share_damage' }>;
    if (e.afterTroops !== undefined) continue;
    const mine = e.type === 'share_damage' ? e.unitId === unit.general.id : e.targetId === unit.general.id;
    if (!mine) continue;
    e.afterTroops = unit.troops;
    return;
  }
}

/**
 * 结算一次伤害扣兵。
 *
 * `hit`（可选）＝本次伤害的完整判定上下文（`dotType` / `skillType` / `skillId` / `split`）：
 * 目前只用于「每回合首次减伤」的**消耗记账**（`markFirstHitReduceUsed`）——`damageType` /
 * `damageSource` 两个入参已覆盖多数判定维，但 `excludeDot` 需要 `dotType` 才能判断本次是否
 * 真的吃到了该减伤（DoT 跳伤不得消耗「首次攻击」额度）。缺省时退化为 `{damageSource, damageType}`。
 */
export function expireRetaliateOnCasterAct(ctx: CombatContext, actor: UnitState): void {
  for (const u of [...ctx.myTeam, ...ctx.enemyTeam]) {
    u.statuses = u.statuses.filter(
      (s) =>
        !(
          s.type === 'retaliate' &&
          s.sourceUnitId === actor.general.id &&
          s.appliedRound < ctx.currentRound
        ),
    );
  }
}

