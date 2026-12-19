/**
 * 流程层：单将行动 / 指挥与被动管线 / 战法发动 / 普攻
 * ---------------------------------------------------------------------------
 * 由 `scripts/tmp_split_action.mjs` 从 `engine/action.ts` 按**依赖层级**自动切出（P0-2 纯移动）。
 * 本层 4 个块 / 297 行，块文本逐字节照搬，未改写。
 */
import type {
  DamageModifierSource,
  DamageModifiers,
  DamageType,
  DotStoredDamage,
  DotType,
  Status,
  StatusType,
  UnitState,
} from '../types';
import {
  calcDamage,
  sumRates,
  buffMult,
} from '../formulas';
import {
  distanceBetween,
} from '../target';
import {
  troopCounterReduceOf,
  DOT_OR_CONTROL_TYPES,
  isLowestTroopsFoe,
  CombatContext,
  resolveSkill,
  DamageHitContext,
  avoidChargeRateOf,
  firstHitReduceKind,
  firstHitReduceMatches,
  hurtStackReduceOf,
  hurtStackBoostOf,
  pendingStacksBoostOf,
  pendingStacksReduceOf,
} from './base';
import {
  hasRequiredSelfStatus,
  effectiveStat,
  statusMatchesHit,
  isLowerCostAttacker,
  attackProcBoostOf,
} from './status';
import {
  traitMods,
} from './modifiers';

export function computeDotTickDamage(
  ctx: CombatContext,
  caster: UnitState,
  target: UnitState,
  dot: { rate: number; sourceStrategy?: number; sourceAttack?: number; sourceSkillId?: string; dotType?: DotType }
): DotStoredDamage {
  const skillType = dot.sourceSkillId ? resolveSkill(ctx, dot.sourceSkillId)?.type : undefined;
  // 动摇 = 物理 DoT（攻击 × 0.4 无随机 + 攻防差）；其余 DoT = 谋略 DoT（谋略 × 0.25 + 目标谋略减伤）
  const damageType: DamageType = dot.dotType === 'unrest' ? 'physical' : 'strategy';
  const hit: DamageHitContext = {
    damageSource: 'skill',
    damageType,
    ...(skillType ? { skillType } : {}),
    // 指定战法维（疲兵沮意「使其后续受到疲兵沮意的燃烧伤害提升」按 skillIds 过滤）
    ...(dot.sourceSkillId ? { skillId: dot.sourceSkillId } : {}),
    // DoT 类型维（全主诿异「被施加的燃烧/恐慌/妖术诅咒伤害提升」按此过滤）
    ...(dot.dotType ? { dotType: dot.dotType } : {}),
  };
  const { causedMult, takenMult } = damageBoosts(ctx, caster, target, hit);
  // 避锐（疲兵沮意）是**逐次受击消耗**的层数减伤：DoT 在挂上时把增减伤冻结成每次跳伤，
  // 若在这里并入避锐，会把「1 层」烘成「每一跳都减一次」。⇒ 冻结时排除避锐，
  // 跳伤时由 applyDamage 按旧口径单独结算（与本次改动前一致）。
  const reduce =
    sumReduce(ctx, target, hit, caster, { excludeAvoidCharge: true }) + troopCounterReduceOf(caster, target);
  const { damage, breakdown } = calcDamage(
    {
      damageType,
      rate: dot.rate,
      attackerAttack: dot.sourceAttack ?? effectiveStat(caster, 'attack'),
      attackerStrategy: dot.sourceStrategy ?? effectiveStat(caster, 'strategy'),
      attackerTroops: caster.troops, // 挂上时施法者兵力
      targetDefense: effectiveStat(target, 'defense'),
      targetStrategy: effectiveStat(target, 'strategy'),
      mult: buffMult(causedMult, takenMult, reduce), // 挂上时增减伤合计（含兵种克制）
      isDot: true, // 兵力基础 ×1/3；谋略 DoT 谋略基础 ×0.25，物理 DoT 攻击基础固定 ×0.4（无随机）
    },
    ctx.rng
  );
  return {
    damage, // 已含挂上时减伤（单一总和内）
    breakdown,
    // 挂上时的增减伤归因（caused/taken/reduce，含兵种克制，战报「增减伤统计」用；不含逐次消耗的避锐）
    modifiers: collectDamageModifiers(ctx, caster, target, true, hit, { includeAvoid: false }),
  };
}

/** 结算一次 DoT/诅咒/引燃伤害：先走持节镇西（策略伤害前叠谋略 / 受击前叠防御），再 push dot_tick 并扣兵。
 *  滞后触发：有挂上时冻结的 stored（引擎施加路径）时直接打出冻结伤害（仅按目标当前兵力截断）；
 *  否则（直接 inflictStatus 且施法者不可解析的单元测试）回退为触发时实时结算：
 *  冻结 rate + sourceStrategy，目标当前生效防御/谋略减免，mult=1 不吃增伤。 */
export function sumReduce(
  ctx: CombatContext,
  target: UnitState,
  hit?: DamageHitContext,
  source?: UnitState,
  /** `excludeAvoidCharge`: 不把避锐层算进本次减伤（DoT 挂上时冻结 / 反击嵌套结算等场景） */
  opts?: { excludeAvoidCharge?: boolean }
): number {
  const list = target.statuses.filter(
    (s) =>
      s.type === 'damage_reduce' &&
      statusMatchesHit(s, hit) &&
      (!('requireSelfStatus' in s) || !s.requireSelfStatus || hasRequiredSelfStatus(target, s.requireSelfStatus)) &&
      // 宝物「强固」/ 计险远近「每回合首次攻击或策略攻击」：本回合该类型尚未生效过才计入
      ((!('firstHitPerRound' in s) || !s.firstHitPerRound) ||
        (firstHitReduceMatches(s, hit) &&
          !ctx.firstHitReduceKeys?.has(
            `${ctx.currentRound}:${target.general.id}:${s.sourceSkillId}:${firstHitReduceKind(s, hit)}`
          ))) &&
      // 宝物「威势」：仅当伤害来源（当前行动者）的初始统率低于携带者时生效
      (!('enemyCostBelowSelf' in s && s.enemyCostBelowSelf) || isLowerCostAttacker(ctx, target))
  );
  return (
    sumRates(list, 'damage_reduce') +
    pendingStacksReduceOf(target) +
    hurtStackReduceOf(target) +
    traitMods(ctx, source, target, hit).reduce +
    // 避锐（疲兵沮意）：消耗制层数减伤，进同一增减伤总和池（攻击/策略分档）
    (opts?.excludeAvoidCharge ? 0 : avoidChargeRateOf(target, hit))
  );
}

/** 宝物「威势」：当前伤害来源（`ctx.actingUnitId`）的**初始统率**是否低于携带者 */
export function damageBoosts(
  ctx: CombatContext,
  source: UnitState,
  target: UnitState,
  hit?: DamageHitContext
): { causedMult: number; takenMult: number } {
  // 阵营条件（合纵连横「对非自身阵营的武将造成攻击与策略伤害提升 10%」）：
  // 状态挂在攻击者身上，按**携带者阵营 vs 受击者阵营**判定；同阵营则该增伤不生效。
  const factionOk = (s: { targetFactionNotSelf?: boolean }) =>
    !s.targetFactionNotSelf || source.general.faction !== target.general.faction;
  // 条件增减伤（宝物「迅猛」：处于连击状态时普攻增伤）——按**携带者当前**状态实时判定
  const selfReqOk = (holder: UnitState, s: { requireSelfStatus?: StatusType | StatusType[] }) =>
    hasRequiredSelfStatus(holder, s.requireSelfStatus);
  const causedBoost = sumRates(
    source.statuses.filter(
      (s) =>
        s.type === 'damage_boost' &&
        !s.perDistance &&
        !s.perTargetStatusCount &&
        !s.requireLowestTroopsTarget &&
        statusMatchesHit(s, hit) &&
        factionOk(s) &&
        selfReqOk(source, s)
    ),
    'damage_boost',
    'caused'
  );
  // 宝物「击虚」：目标身上每存在一种持续性伤害/控制 → 增伤 rate × 种类数（上限 5）
  const targetStatusKinds = new Set(
    target.statuses
      .filter((s) => DOT_OR_CONTROL_TYPES.includes(s.type))
      .map((s) => s.type),
  ).size;
  const perStatusCountBoost = source.statuses
    .filter(
      (s): s is Extract<Status, { type: 'damage_boost' }> =>
        s.type === 'damage_boost' &&
        !!s.perTargetStatusCount &&
        (s.direction ?? 'taken') === 'caused' &&
        statusMatchesHit(s, hit),
    )
    .reduce((a, s) => a + s.rate * Math.min(5, targetStatusKinds), 0);
  // 宝物「奇袭」：与目标距离每提高 1 点增伤（rate × 距离，逐点线性）
  const perDistanceBoost = source.statuses
    .filter(
      (s): s is Extract<Status, { type: 'damage_boost' }> =>
        s.type === 'damage_boost' &&
        !!s.perDistance &&
        (s.direction ?? 'taken') === 'caused' &&
        statusMatchesHit(s, hit),
    )
    .reduce((a, s) => a + s.rate * distanceBetween(ctx, source, target), 0);
  // 宝物「逐胜」：仅当受击目标为「敌军存活单位中当前兵力最低」者才增伤（条件命中即 +rate，不按点数缩放）
  const lowestTroopBoost = source.statuses
    .filter(
      (s): s is Extract<Status, { type: 'damage_boost' }> =>
        s.type === 'damage_boost' &&
        !!s.requireLowestTroopsTarget &&
        (s.direction ?? 'taken') === 'caused' &&
        statusMatchesHit(s, hit) &&
        factionOk(s) &&
        selfReqOk(source, s),
    )
    .reduce((a, s) => a + (isLowestTroopsFoe(ctx, source, target) ? s.rate : 0), 0);
  const takenBoost = sumRates(
    target.statuses.filter(
      (s) => s.type === 'damage_boost' && statusMatchesHit(s, hit) && selfReqOk(target, s)
    ),
    'damage_boost',
    'taken'
  );
  // 被动概率增伤（侵掠如火）：命中则并入造成侧合计（数值体现在伤害本身，不进战报增减伤明细）
  // 叠层待发·下次普攻增伤（奉令护蜀）：同属「进行攻击」的一次性造成侧增伤
  // 通用特性/二级兵种专属特性（列阵/齐射/弩兵/破甲…）：与上述可叠加、不受冲突规则约束
  const traits = traitMods(ctx, source, target, hit);
  return {
    causedMult: 1 + causedBoost + perDistanceBoost + perStatusCountBoost + lowestTroopBoost + attackProcBoostOf(ctx, source, hit) + pendingStacksBoostOf(source, hit) + hurtStackBoostOf(source) + traits.caused,
    takenMult: 1 + takenBoost + traits.takeBoost,
  };
}

/**
 * 收集单次伤害的增减伤来源（战报「增减伤统计」归因用）：
 *  造成侧（大赏三军：攻击方自身造成伤害提高）→ caused；
 *  受到侧（神兵天降：受击方受到伤害提高）→ taken；
 *  减伤（步步为营等受击方 damage_reduce + 兵种克制）→ reduce。
 *  includeBoosts=false：DoT 实时回退路径（挂上时结算不可用的单元测试场景）
 *  不携带增减伤提升（mult=1），只带减伤来源；引擎路径的 DoT 在挂上时结算，
 *  增伤/减伤来源均已在 computeDotTickDamage 冻结。
 * @param hit 本次伤害上下文；缺省不过滤
 * @param opts.ignoresTroopCounter 为 true 时不写入 troop_counter 减伤来源
 * @param opts.includeAvoid 为 false 时不写入避锐（疲兵沮意）归因（DoT 挂上时冻结：避锐逐次消耗，不能烘进冻结值）
 */
export function collectDamageModifiers(
  ctx: CombatContext,
  source: UnitState,
  target: UnitState,
  includeBoosts = true,
  hit?: DamageHitContext,
  opts?: { ignoresTroopCounter?: boolean; includeAvoid?: boolean }
): DamageModifiers {
  const toSrc = (s: Extract<Status, { sourceUnitId?: string }>, dir: DamageModifierSource['direction']): DamageModifierSource => ({
    unitId: s.sourceUnitId || (dir === 'caused' ? source.general.id : target.general.id),
    skillId: s.sourceSkillId,
    skillName: resolveSkill(ctx, s.sourceSkillId)?.name ?? s.sourceSkillId,
    rate: 'rate' in s ? s.rate : 0,
    direction: dir,
    ...(('attackOnly' in s && s.attackOnly === true) ? { attackOnly: true as const } : {}),
  });
  const caused = includeBoosts
    ? source.statuses
        .filter((s): s is Extract<Status, { type: 'damage_boost' }> => s.type === 'damage_boost' && s.direction === 'caused' && statusMatchesHit(s, hit))
        .map((s) => toSrc(s, 'caused'))
    : [];
  const taken = includeBoosts
    ? target.statuses
        .filter((s): s is Extract<Status, { type: 'damage_boost' }> => s.type === 'damage_boost' && s.direction === 'taken' && statusMatchesHit(s, hit))
        .map((s) => toSrc(s, 'taken'))
    : [];
  const reduce = target.statuses
    .filter(
      (s): s is Extract<Status, { type: 'damage_reduce' }> =>
        s.type === 'damage_reduce' &&
        statusMatchesHit(s, hit) &&
        (!s.requireSelfStatus || hasRequiredSelfStatus(target, s.requireSelfStatus))
    )
    .map((s) => toSrc(s, 'reduce'));
  // 奉令护蜀「叠层待发」：增伤段只对**普通攻击**（不含分兵）生效、减伤段对任何伤害生效，
  // 两段独立计数（各按「每层 × 剩余层数」入池，见 `damageBoosts` / `sumReduce`）——这里补归因，
  // 让战报能看出「本次普攻吃了几层增伤 / 本次伤害吃了几层减伤」。
  if (includeBoosts && hit?.damageSource === 'basic' && !hit.split) {
    for (const s of source.statuses) {
      if (s.type !== 'pending_stacks' || s.boostStacks <= 0) continue;
      caused.push({
        unitId: s.sourceUnitId || source.general.id,
        skillId: s.sourceSkillId,
        skillName: resolveSkill(ctx, s.sourceSkillId)?.name ?? s.sourceSkillId,
        rate: s.perLayerBoost * s.boostStacks,
        direction: 'caused',
      });
    }
  }
  for (const s of target.statuses) {
    if (s.type !== 'pending_stacks' || s.reduceStacks <= 0) continue;
    reduce.push({
      unitId: s.sourceUnitId || target.general.id,
      skillId: s.sourceSkillId,
      skillName: resolveSkill(ctx, s.sourceSkillId)?.name ?? s.sourceSkillId,
      rate: s.perLayerReduce * s.reduceStacks,
      direction: 'reduce',
    });
  }
  const cr = troopCounterReduceOf(source, target);
  if (cr !== 0 && !opts?.ignoresTroopCounter) {
    reduce.push({
      unitId: target.general.id,
      skillId: 'troop_counter',
      skillName: '兵种克制',
      rate: cr,
      direction: 'reduce',
    });
  }
  // 兵种特性（专属 + 通用）：与战法效果不冲突、可叠加（官方 Q&A 第 14 条）。
  // 造成侧单列、受击侧并入 reduce/taken；负 rate 表示该次伤害提高（如长枪兵对骑 +30%）。
  const tm = traitMods(ctx, source, target, hit);
  if (includeBoosts && tm.caused !== 0) {
    caused.push({
      unitId: source.general.id,
      skillId: 'troop_trait',
      skillName: '兵种特性',
      rate: tm.caused,
      direction: 'caused',
    });
  }
  if (includeBoosts && tm.takeBoost !== 0) {
    taken.push({
      unitId: target.general.id,
      skillId: 'troop_trait',
      skillName: '兵种特性',
      rate: tm.takeBoost,
      direction: 'taken',
    });
  }
  if (tm.reduce !== 0) {
    reduce.push({
      unitId: target.general.id,
      skillId: 'troop_trait',
      skillName: '兵种特性',
      rate: tm.reduce,
      direction: 'reduce',
    });
  }
  // 避锐（疲兵沮意）：消耗制层数减伤，已由 `sumReduce` 并入增减伤总和池 → 这里补归因，
  // 并打上 `avoidUnitId` 让 applyDamage 只消耗层数、不再二次乘算（用户 2026-10-17 口径）。
  let avoidUnitId: string | undefined;
  if (includeBoosts && opts?.includeAvoid !== false) {
    const avoid = target.statuses.find(
      (s): s is Extract<Status, { type: 'avoid_charge' }> => s.type === 'avoid_charge' && s.stacks > 0
    );
    const avoidRate = avoidChargeRateOf(target, hit);
    if (avoid && avoidRate !== 0) {
      reduce.push({
        unitId: avoid.sourceUnitId ?? target.general.id,
        skillId: avoid.sourceSkillId,
        skillName: '避锐',
        rate: avoidRate,
        direction: 'reduce',
      });
      avoidUnitId = target.general.id;
    }
  }
  return avoidUnitId ? { caused, taken, reduce, avoidUnitId } : { caused, taken, reduce };
}

