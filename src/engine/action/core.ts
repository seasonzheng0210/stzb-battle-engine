/**
 * 核心团：互相递归、物理上不可再分的一层（P0-2）
 * ---------------------------------------------------------------------------
 * 这 62 个函数构成一个**强连通分量**（executeSkillOutputs ↔ applyDamage ↔
 * inflictStatus ↔ triggerOnHurt ↔ …），按域切开必然循环 import，故整体保留（4924 行）。
 * 安全网：`tests/scenarios_golden.test.ts`（876 场摘要快照）锁定它们的行为。
 */
import type {
  CommandSkill,
  CreateStatus,
  DamageModifierSource,
  DamageModifiers,
  DamageType,
  DotStoredDamage,
  DotType,
  OnHealConfig,
  OnHurtConfig,
  Skill,
  SkillOutput,
  SkillType,
  Status,
  StatusType,
  UnitState,
} from '../types';
import {
  calcDamage,
  applyTroopCap,
  scaledValue,
  roundRate,
  sumRates,
  buffMult,
  calcHealAmount,
} from '../formulas';
import {
  effectiveTroopLine,
} from '../secondaryTroop';
import {
  isTreasureSource,
} from '../treasure-source';
import {
  isChenshouSource,
} from '../chenshou-source';
import {
  isStateFirstWins,
} from './statusCatalog';
import {
  skillTargets,
  distanceBetween,
  adjacentUnits,
  sameSideDistance,
  attackRangeOf,
  unitsInSkillRange,
} from '../target';
import {
  passesCasterPosition,
  troopCounterReduceOf,
  CONTROL_STATUS_TYPES,
  resolveCombatTargetMode,
  teamPassesTroopFilter,
  teamFactionsDistinct,
  teamFactionsNotAllSame,
  teamGendersMatch,
  teamAttackRangesDistinct,
  teamTroopsDistinct,
  moraleTriggerRate,
  remainingFromDuration,
  LockedCommand,
  CombatContext,
  StackBuffEffect,
  mixedPool,
  scheduleDelayedRoundOutputs,
  MANWANG_TROOPS,
  casterName,
  castUnit,
  ATTR_STAT_KIND,
  ATTR_STAT_LABEL,
  formatAttrChangeDetail,
  troopRatioMatches,
  resolveSkill,
  hasStatus,
  getStatus,
  purgeControlsCoveredByImmunity,
  SPECIAL_DEBUFF_TYPES,
  recastWindowActive,
  sameDamageBoostFilter,
  applyDamageFilterFromWinner,
  refreshDecayCounters,
  conflictSign,
  statusValue,
  isExplicitStackCreate,
  DEBUFF_TYPES,
  SKILL_TYPE_PRIORITY,
  removeDebuffs,
  strategyTargetStrategy,
  effectiveMorale,
  DamageHitContext,
  updateTreasureOnHurt,
  updateTreasureOnAttackHit,
  isAttackHitForProc,
  statusName,
  skillTypeName,
  hurtStackBoostStatuses,
  dealStackBoostStatuses,
  consumeControlSpread,
  hasRatePerCastSegment,
  damageRatePerCastBonus,
  StacksReducePassive,
  changeStacksReduce,
  isDealStackTrack,
  triggerAllySlotBoostWatch,
  elephantImmuneToCommand,
  hasStrategyDamageIn,
  scaleRecastOutputs,
  scaleDamageHealOutputs,
  consumeNextHitReduce,
  clampPercent,
  matchOnHealVictim,
  onHurtSourceMaxDistance,
  matchOnHurtVictim,
  STEAL_STAT_TYPE,
  findCoverGuard,
  annotateAfterTroops,
} from './base';
import {
  decreeForceTarget,
  outputConditionMatches,
  rampageAwarePool,
  consumePositionSnipe,
  casterMorale,
  noteEnemyDamageThreshold,
  triggerDebuffResist,
  statusClassKey,
  createClassKey,
  removeBeneficialStatuses,
  consumeEvasion,
  consumeIgnoreEvasionCharge,
  effectiveStat,
  markFirstHitReduceUsed,
  redirectPhysicalHit,
  decayOnDealStatuses,
  findSealLedger,
  pickExtraControlTarget,
  gainStacksReduceOnDeal,
  filterCommandTargets,
  rollOnHeal,
} from './status';
import {
  pickStatUnit,
  pickEnemyByDamageTargetPick,
  fastestAlly,
  lowestStrategyAlly,
  highestStatAlly,
  applyDotTickExtras,
  computeRestHealAmount,
  pushStatus,
  physicalTargetDefense,
  consumeAttackCharges,
  consumeTakenCharges,
  decayFifthsOnHit,
  scaleDirectStatus,
  registerAllyActiveAttemptMark,
  triggerAllyActStacks,
  consumePendingReduceStacks,
  rollOnHurt,
} from './modifiers';
import {
  computeDotTickDamage,
  sumReduce,
  damageBoosts,
  collectDamageModifiers,
} from './flow';

export function triggerOnMoraleRaise(ctx: CombatContext, raised: UnitState): void {
  if (ctx.resolvingMoraleRaise) return;
  ctx.resolvingMoraleRaise = true;
  try {
    const team = raised.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
    for (const caster of team) {
      if (!caster.alive) continue;
      for (const id of caster.general.commandSkillIds) {
        const skill = resolveSkill(ctx, id);
        if (skill?.type !== 'command' || !skill.onMoraleRaise) continue;
        ctx.events.push({
          type: 'skill_cast',
          unitId: caster.general.id,
          skillId: skill.id,
          skillName: skill.name,
        });
        const allies = team.filter((u) => u.alive);
        executeSkillOutputs(ctx, caster, skill, allies, skill.onMoraleRaise.output);
      }
    }
  } finally {
    ctx.resolvingMoraleRaise = false;
  }
}

/**
 * 一类指挥·每回合结束结算（佐命晋武「每回合结束时，为我军兵力最低单体恢复 2 次兵力」）：
 * 在回合结束的状态 tick 之前，对**战法锁定目标**执行 `roundEndOutput`（施法者阵亡时按
 * `retainAfterDeath` 判定，同一类指挥口径）。
 * 复核：另承载避锐治气「前 4 回合每回合结束时，我军群体将额外触发一次以上效果」——
 * `takenMagnitudeTrigger.roundEndExtra` 时对每个锁定目标**额外触发一次**（不掷几率，**推定**：
 * 官方只写「额外触发一次」，未写是否仍需 50% 判定与阈值累计）。
 */
export function triggerOnDotReceived(ctx: CombatContext, target: UnitState): void {
  const casters = target.side === 'my' ? ctx.enemyTeam : ctx.myTeam;
  for (const caster of casters) {
    if (!caster.alive) continue;
    for (const id of caster.general.commandSkillIds) {
      const skill = resolveSkill(ctx, id);
      if (skill?.type !== 'command' || !skill.onDotReceived) continue;
      ctx.dotReceivedKeys ??= new Set();
      const key = `${ctx.currentRound}:${skill.id}:${target.general.id}`;
      if (ctx.dotReceivedKeys.has(key)) continue;
      ctx.dotReceivedKeys.add(key);
      const morale = effectiveMorale(caster);
      const rate = moraleTriggerRate(morale, skill.onDotReceived.rate);
      const success = ctx.rng.chance(rate);
      ctx.events.push({
        type: 'skill_trigger',
        unitId: caster.general.id,
        targetId: target.general.id,
        skillId: skill.id,
        skillName: skill.name,
        success,
        rate: Math.round(rate * 100),
        baseRate: Math.round(skill.onDotReceived.rate * 100),
        morale,
      });
      if (!success) continue;
      executeSkillOutputs(ctx, caster, skill, [target], skill.onDotReceived.output);
    }
  }
}

/**
 * 「第 N 回合起，敌军陷入持续性伤害时立即额外引发一次该持续伤害」（衔命建功）：DoT 挂上后立即额外跳 1 次。
 * 由**对侧**存活携带者的 `extraTickOnDotApply` 配置驱动；额外跳伤本身不再重复触发本钩子（只调 dealDotDamage）。
 */
export function triggerExtraTickOnDotApply(
  ctx: CombatContext,
  target: UnitState,
  dot: Extract<Status, { type: 'sorcery' | 'burning' | 'panic' | 'unrest' | 'curse' | 'ignite' }>
): void {
  const casters = target.side === 'my' ? ctx.enemyTeam : ctx.myTeam;
  for (const caster of casters) {
    if (!caster.alive) continue;
    for (const id of caster.general.commandSkillIds) {
      const skill = resolveSkill(ctx, id);
      if (skill?.type !== 'command' || !skill.extraTickOnDotApply) continue;
      if (ctx.currentRound < skill.extraTickOnDotApply.startRound) continue;
      ctx.events.push({
        type: 'status_changed',
        unitId: target.general.id,
        statusType: dot.type,
        detail: `【${skill.name}】立即额外引发一次持续性伤害`,
      });
      dealDotDamage(ctx, target, dot);
      if (!target.alive) return;
    }
  }
}

/**
 * 天子诏令（XP献帝）：每回合开始随机点名一名敌军单体 → 使其「受到所有伤害提升」按份叠加
 * （`takenBoostRate`%，受谋略、持续至战斗结束），并把点名写入 `ctx.decrees`（供首击强制选靶 / 回合内受击追加）。
 * 由 combat.ts 回合开始时调用（`tickRoundStartStatuses` 之后、单位行动之前）。
 */
export function decreePunish(ctx: CombatContext, target: UnitState): void {
  if (!ctx.decrees || ctx.decrees.length === 0) return;
  for (const d of ctx.decrees) {
    if (d.round !== ctx.currentRound || d.targetId !== target.general.id) continue;
    const skill = resolveSkill(ctx, d.skillId);
    const cfg = skill?.type === 'command' ? skill.imperialDecree : undefined;
    const caster = castUnit(ctx, d.casterId);
    if (!cfg || !skill || !caster) continue;
    ctx.decreeCounters ??= new Map();
    const key = `${ctx.currentRound}:${d.skillId}:${target.general.id}`;
    const n = (ctx.decreeCounters.get(key) ?? 0) + 1;
    ctx.decreeCounters.set(key, n);
    if (n !== cfg.threshold) continue;
    ctx.events.push({
      type: 'status_changed',
      unitId: target.general.id,
      statusType: 'damage_boost',
      detail: `【${skill.name}】回合内受到 ${cfg.threshold} 次伤害，追加受伤提升与全属性下降`,
    });
    const attr = (type: 'attack_buff' | 'defense_buff' | 'strategy_buff' | 'speed_buff') =>
      ({ kind: 'inflict_status', status: { type, amount: -cfg.punishAttrPercent, duration: 999, strategyScaled: true, growthRate: cfg.punishGrowthRate ?? 0, stack: true } }) as const;
    executeSkillOutputs(ctx, caster, skill, [target], [
      {
        kind: 'inflict_status',
        status: {
          type: 'damage_boost',
          rate: cfg.takenBoostRate / 100,
          duration: 999,
          direction: 'taken',
          stack: true,
          strategyScaled: cfg.strategyScaled,
          ...(cfg.growthRate !== undefined ? { growthRate: cfg.growthRate } : {}),
        },
      },
      attr('attack_buff'),
      attr('defense_buff'),
      attr('strategy_buff'),
      attr('speed_buff'),
    ]);
  }
}

/** 是否「不受敌方指挥战法影响」（藤甲突击）：携带者装有任何 commandImmune 被动即为真。 */function hasCommandImmune(ctx: CombatContext, unit: UnitState): boolean {
  return unit.general.passiveSkillIds.some((id) => {
    const s = resolveSkill(ctx, id);
    return s?.type === 'passive' && s.commandImmune === true;
  });
}

/** 施法者站位条件（潜谋远计「仅对自身处于前锋或中军位置时生效」）：不满足 → 本战法整次不生效 */
export function triggerOnAttrChange(
  ctx: CombatContext,
  target: UnitState,
  sign: 'up' | 'down'
): void {
  const rulesOf = (s: Skill): NonNullable<CommandSkill['onAttrChange']> | undefined =>
    s.type === 'command' ? s.onAttrChange : undefined;
  for (const l of [...ctx.lockedCommands]) {
    const rules = rulesOf(l.skill);
    if (!rules || rules.length === 0) continue;
    const caster = ctx.myTeam.concat(ctx.enemyTeam).find((u) => u.general.id === l.casterId);
    if (!caster) continue;
    if (!caster.alive && !l.skill.retainAfterDeath) continue;
    const victimSide = caster.side === target.side ? 'ally' : 'enemy';
    for (const rule of rules) {
      if (rule.victim !== victimSide || rule.sign !== sign) continue;
      const morale = effectiveMorale(caster);
      const rate = moraleTriggerRate(morale, rule.rate);
      const success = ctx.rng.chance(rate);
      ctx.events.push({
        type: 'skill_trigger',
        unitId: caster.general.id,
        skillId: l.skill.id,
        skillName: l.skill.name,
        targetId: target.general.id,
        success,
        rate: Math.round(rate * 100),
        baseRate: Math.round(rule.rate * 100),
        morale,
      });
      if (!success) continue;
      executeSkillOutputs(ctx, caster, l.skill, [target], rule.output);
      if (!caster.alive) break;
    }
  }
}

/**
 * 全队累计伤害门槛（徽言龙凤）：本侧单位每造成 1 次伤害（实际扣兵 > 0）计数 +1，
 * 达到 `count` 时**激活**该战法 —— 立即对锁定目标结算激活段 output，并允许其 roundStartRepeat 开始执行。
 * 计数与激活标记按「战法 × 施法者」记（ctx.teamDamageCounters / ctx.teamThresholdActive）。
 */
export function noteTeamDamage(ctx: CombatContext, source: UnitState): void {
  for (const l of [...ctx.lockedCommands]) {
    const cfg = l.skill.type === 'command' ? l.skill.teamDamageThreshold : undefined;
    if (!cfg) continue;
    const caster = castUnit(ctx, l.casterId);
    if (!caster || caster.side !== source.side) continue;
    const key = `${l.casterId}:${l.skill.id}`;
    if (ctx.teamThresholdActive?.has(key)) continue;
    ctx.teamDamageCounters ??= new Map();
    const n = (ctx.teamDamageCounters.get(key) ?? 0) + 1;
    ctx.teamDamageCounters.set(key, n);
    if (n < cfg.count) continue;
    ctx.teamThresholdActive ??= new Set();
    ctx.teamThresholdActive.add(key);
    if (!caster.alive && !l.skill.retainAfterDeath) continue;
    const targets = l.targets.filter((t) => t.alive);
    if (targets.length > 0) executeSkillOutputs(ctx, caster, l.skill, targets, cfg.output);
  }
}

/**
 * 其徐如林：**本侧**单位造成策略伤害生效后，对目标**同侧相邻**单位额外造成一次策略伤害
 * （伤害率 = 原伤害率 × 当前比例；比例 = baseRate + perRound × (当前回合 - 1)，可叠至战斗结束）。
 *  - 光环注册于 `ctx.lockedCommands`（一类指挥）；仅覆盖与施法者**同侧**的伤害来源，施法者阵亡即失效。
 *  - 额外伤害由**原伤害的造成者**结算（沿用其攻击/兵力/增减伤口径），战报 skillId / skillName 记为其徐如林。
 *  - 统计归属光环施法者：友军打出时写 `creditToId`（司马懿的【其徐如林】栏），施法者自己打出则沿用 sourceId。
 *  - 直接构造 damage 事件（不经 strategy_damage 输出分支）→ 不会递归触发本光环。
 */
export function triggerStrategyAdjacentBonus(
  ctx: CombatContext,
  source: UnitState,
  target: UnitState,
  originalRate: number
): void {
  const auras = ctx.lockedCommands.filter(
    (l): l is LockedCommand & { skill: CommandSkill } =>
      l.skill.type === 'command' && !!l.skill.strategyAdjacentBonus
  );
  if (auras.length === 0) return;
  const team = target.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
  const adjacents = adjacentUnits(target, team);
  if (adjacents.length === 0) return;
  for (const l of auras) {
    const cfg = l.skill.strategyAdjacentBonus!;
    const owner = castUnit(ctx, l.casterId);
    if (!owner) continue;
    if (!owner.alive && !l.skill.retainAfterDeath) continue;
    if (owner.side !== source.side) continue; // 只覆盖「我军全体施加的策略伤害」
    const scaleWith = (v: number, g?: number): number =>
      cfg.strategyScaled && g !== undefined
        ? roundRate(scaledValue(v, g, effectiveStat(owner, 'strategy')))
        : v;
    const ratioPct =
      scaleWith(cfg.baseRate, cfg.growthRate) +
      scaleWith(cfg.perRound, cfg.perRoundGrowthRate ?? cfg.growthRate) *
        Math.max(0, ctx.currentRound - 1);
    const rate = (originalRate * ratioPct) / 100;
    for (const raw of adjacents) {
      if (!raw.alive) continue;
      triggerStackBuff(ctx, source, raw, 'strategy');
      const hit: DamageHitContext = { damageSource: 'skill', damageType: 'strategy', skillType: l.skill.type };
      const { causedMult, takenMult } = damageBoosts(ctx, source, raw, hit);
      const reduce = sumReduce(ctx, raw, hit, source) + troopCounterReduceOf(source, raw);
      const { damage, breakdown } = calcDamage(
        {
          damageType: 'strategy',
          rate,
          attackerAttack: source.general.attack,
          attackerStrategy: effectiveStat(source, 'strategy'),
          attackerTroops: source.troops,
          targetDefense: raw.general.defense,
          targetStrategy: raw.general.strategy,
          mult: buffMult(causedMult, takenMult, reduce),
        },
        ctx.rng
      );
      const capped = applyTroopCap(damage, raw.troops);
      const mods = collectDamageModifiers(ctx, source, raw, true, hit);
      ctx.events.push({
        type: 'damage',
        sourceId: source.general.id,
        targetId: raw.general.id,
        skillId: l.skill.id,
        skillName: l.skill.name,
        damageType: 'strategy',
        damage: capped,
        breakdown,
        modifiers: mods,
        creditToId: source.general.id === owner.general.id ? undefined : owner.general.id,
      });
      applyDamage(ctx, raw, capped, source, 'strategy', 'skill', mods, { skillType: l.skill.type });
    }
  }
}

/** 一类指挥延迟结算：到 atRound 回合自动结算。
 *  ① `delayedOutput`（单次、伤害预存）：白衣渡江第 3 回合打出预先结算的伤害。
 *     战报口径（官方）：「【施法者】【战法】的效果使【目标】损失了X兵力(剩余)」+ 「【目标】的来自【施法者】【战法】的策略攻击伤害效果消失了」
 *  ② `delayedOutputs`（多次、不预存）：匠心不竭第 1/3/5 回合分别对锁定目标施加恐慌 / 燃烧 / 妖术。 */
export function healDamageSource(
  ctx: CombatContext,
  skill: Skill,
  caster: UnitState,
  source: UnitState,
  rate: number
): void {
  if (!source.alive || source.troops <= 0) return;
  // 围困：无法回复兵力
  if (hasStatus(source, 'siege')) {
    ctx.events.push({ type: 'siege_blocked', unitId: source.general.id, skillId: skill.id });
    return;
  }
  const amount = calcHealAmount(source.troops, rate);
  const before = source.troops;
  const healed = recoverTroops(ctx, source, amount);
  if (healed > 0) {
    ctx.events.push({
      type: 'heal',
      sourceId: caster.general.id,
      targetId: source.general.id,
      skillId: skill.id,
      skillName: skill.name,
      amount: healed,
      before,
      after: source.troops,
    });
  }
}

/**
 * 常驻伤害前叠层（持节镇西）：友军每次造成攻击伤害前 → 出手方叠攻击；造成策略伤害前 → 出手方叠谋略；
 * 受到伤害前 → 受击者叠防御。攻击/策略/DoT/诅咒/引燃均走此入口。
 * 只作用于持有者的友军（同侧，含持有者自身）。每层各自持续 1 回合（回合结束掉 1 层），至多 maxStacks 层；
 * 数值按持有者（卫瓘）自身对应属性缩放。
 */
export function triggerStackBuff(
  ctx: CombatContext,
  actor: UnitState,
  target: UnitState,
  damageType: 'physical' | 'strategy'
): void {
  for (const eff of ctx.stackBuffs) {
    const caster = ctx.myTeam.concat(ctx.enemyTeam).find((u) => u.general.id === eff.casterId);
    if (!caster) continue;
    // 一类指挥（持节镇西 retainAfterDeath）：卫瓘阵亡后效果仍存在，按当前面板属性缩放
    // 攻击伤害 → 施法者叠攻击；策略伤害 → 施法者叠谋略（只对持有者友军生效）
    if (actor.side === caster.side) {
      const cfg = damageType === 'physical' ? eff.config.onAttack : eff.config.onStrategy;
      if (cfg) {
        // 攻击 buff 按持有者攻击缩放；谋略 buff 按持有者谋略缩放
        const baseAttr = damageType === 'physical' ? caster.general.attack : caster.general.strategy;
        const amount = Math.round(cfg.perStack + cfg.growthRate * (baseAttr - 80));
        addStackLayer(ctx, actor, damageType === 'physical' ? 'attack_buff' : 'strategy_buff', amount, eff);
      }
    }
    // 两类伤害都 → 受击者叠防御（只对持有者友军生效）
    if (target.side === caster.side && eff.config.onDefense) {
      const amount = Math.round(eff.config.onDefense.perStack + eff.config.onDefense.growthRate * (caster.general.defense - 80));
      addStackLayer(ctx, target, 'defense_buff', amount, eff);
    }
  }
}

export function addStackLayer(
  ctx: CombatContext,
  unit: UnitState,
  type: 'attack_buff' | 'defense_buff' | 'strategy_buff',
  amount: number,
  eff: StackBuffEffect
): void {
  const maxStacks = (
    type === 'attack_buff' ? eff.config.onAttack
      : type === 'defense_buff' ? eff.config.onDefense
        : eff.config.onStrategy
  )!.maxStacks;
  const sameSource = unit.statuses.filter(
    (s) => s.type === type && s.sourceSkillId === eff.skillId
  );
  if (sameSource.length >= maxStacks) return;
  // 属性升降「之前」判定（举贤决机）：本路径**不经 `inflictStatus`**（同源同类型逐层独立 push，
  // 不走冲突/刷新逻辑），须在此补判一次「被成功施加属性升降效果前」——命中则先结算 output，再落层。
  // 持节镇西只会提高属性（sign='up' → 友军恢复）；已达上限时上面已 return（本次不落层）故不判定。
  triggerOnAttrChange(ctx, unit, amount >= 0 ? 'up' : 'down');
  const status: Status =
    type === 'attack_buff'
      ? { type: 'attack_buff', amount, remaining: 1, appliedRound: ctx.currentRound, sourceSkillType: 'command', sourceSkillId: eff.skillId }
      : type === 'defense_buff'
        ? { type: 'defense_buff', amount, remaining: 1, appliedRound: ctx.currentRound, sourceSkillType: 'command', sourceSkillId: eff.skillId }
        : { type: 'strategy_buff', amount, remaining: 1, appliedRound: ctx.currentRound, sourceSkillType: 'command', sourceSkillId: eff.skillId };
  const kind = ATTR_STAT_KIND[type];
  const before = effectiveStat(unit, kind);
  unit.statuses.push(status);
  const after = effectiveStat(unit, kind);
  const caster = casterName(ctx, eff.casterId);
  const skillName = resolveSkill(ctx, eff.skillId)?.name ?? eff.skillId;
  ctx.events.push({
    type: 'status_inflicted',
    unitId: unit.general.id,
    statusType: type,
    detail:
      `【${unit.general.name}】执行来自【${caster}】的【${skillName}】效果！\n` +
      formatAttrChangeDetail(unit, type, { amount, before, after }),
  });
}

// ─── DoT / 分兵 ───

/**
 * DoT 挂上时结算（滞后触发）：按挂上时的增减伤单一总和、施法者兵力、
 * 目标当前防御/谋略、减伤预先计算每次跳伤并冻结，之后每次行动触发直接打出冻结值。
 *  - 兵力按施法者（attacker）挂上时兵力计算（调研公式 calcStrategyDamage 用 attacker.troops）
 *  - 增减伤 = max(10%, 1 + Σ增伤 − Σ减伤)（挂上时冻结，挂上后变化不影响）
 */
export function dealDotDamage(
  ctx: CombatContext,
  unit: UnitState,
  dot: Extract<Status, { type: 'sorcery' | 'burning' | 'panic' | 'unrest' | 'curse' | 'ignite' }>
): void {
  // 普攻触发动摇（威震逍遥）：仅该口径的动摇可被规避（张辽【追加】「动摇效果无视规避」→ 跳过判定）。
  // 既有「行动时跳伤」DoT 一律不经规避判定，保持零回归。
  if (dot.type === 'unrest' && dot.triggerOnBasic && !dot.ignoresEvasionOnTick) {
    if (consumeEvasion(ctx, unit, dot.sourceUnitId ?? '')) return;
  }
  const src = dot.sourceUnitId ? castUnit(ctx, dot.sourceUnitId) : undefined;
  // 动摇按物理伤害结算；其余 DoT 按策略伤害结算
  const damageType: DamageType = dot.type === 'unrest' ? 'physical' : 'strategy';
  // 本次 DoT 跳伤的判定上下文（计险远近：DoT 不算「攻击或策略攻击」，不吃也不占用每回合首次额度）
  const dotHit: DamageHitContext = {
    damageSource: 'skill',
    damageType,
    dotType: dot.type,
    ...(dot.sourceSkillId ? { skillId: dot.sourceSkillId } : {}),
  };
  // 策略 DoT：友军施法者叠谋略；物理 DoT（动摇）：友军施法者叠攻击；受击者两类都叠防御（持节镇西）
  if (src) {
    triggerStackBuff(ctx, src, unit, damageType);
  }
  if (dot.stored) {
    // 滞后触发：挂上时已结算（增伤/兵力/减伤冻结），仅按目标当前兵力截断
    const capped = applyTroopCap(dot.stored.damage, unit.troops);
    ctx.events.push({
      type: 'dot_tick',
      // sourceId = 伤害归属者（施法者）；施法者不可解析时才退回受击者自身。
      // `targetId` 恒为受击者 —— 与 damage / attack_hit 的口径一致（见 annotateAfterTroops）。
      sourceId: src?.general.id ?? unit.general.id,
      targetId: unit.general.id,
      dotType: dot.type,
      skillId: dot.sourceSkillId,
      casterId: dot.sourceUnitId ?? '',
      damage: capped,
      breakdown: dot.stored.breakdown,
      // 挂上时冻结的增减伤归因
      modifiers: dot.stored.modifiers,
    });
    applyDamage(ctx, unit, capped, src, damageType, 'skill', dot.stored.modifiers, dotHit);
    // 敌军每回合首次受到持续性伤害（衔命建功）
    triggerOnDotReceived(ctx, unit);
    // 宝物「燮理」：自身施加的燃烧每回合首次跳伤后，自身恢复一次兵力
    applyTreasureDotTickHeal(ctx, dot);
    applyDotTickExtras(ctx, unit, dot);
    return;
  }
  // 回退：实时结算（挂上时施法者不可解析、没有冻结上下文）。此刻若能解析到施法者，
  // 就按与「挂上时冻结」完全相同的口径结算（**施法者兵力** + 挂上时的增伤/减伤合计）；
  // 否则退回携带者自身的旧口径（直调 `inflictStatus` 且无 casterId 的单元测试路径）。
  const fb = src
    ? computeDotTickDamage(ctx, src, unit, {
        rate: dot.rate,
        ...(dot.type === 'unrest'
          ? { sourceAttack: dot.sourceAttack ?? effectiveStat(src, 'attack') }
          : { sourceStrategy: dot.sourceStrategy ?? effectiveStat(src, 'strategy') }),
        sourceSkillId: dot.sourceSkillId,
        dotType: dot.type,
      })
    : (() => {
        const atk = effectiveStat(unit, 'attack');
        const def = effectiveStat(unit, 'defense');
        const strat = effectiveStat(unit, 'strategy');
        const r = calcDamage(
          {
            damageType,
            rate: dot.rate,
            attackerAttack: atk,
            attackerStrategy: dot.type === 'unrest' ? 0 : dot.sourceStrategy,
            attackerTroops: unit.troops,
            targetDefense: def,
            targetStrategy: strat,
            mult: buffMult(1, 1, sumRates(unit.statuses, 'damage_reduce')), // 施法者不可解析：无增伤，仅受击方减伤
            isDot: true, // 兵力基础 ×1/3；谋略 DoT 谋略基础 ×0.25，物理 DoT 攻击基础固定 ×0.4
          },
          ctx.rng
        );
        return {
          damage: r.damage,
          breakdown: r.breakdown,
          modifiers: collectDamageModifiers(ctx, unit, unit, false),
        };
      })();
  const capped = applyTroopCap(fb.damage, unit.troops);
  const fbMods = fb.modifiers;
  ctx.events.push({
    type: 'dot_tick',
    // sourceId = 伤害归属者（施法者）；施法者不可解析时才退回受击者自身。
    // `targetId` 恒为受击者 —— 与 damage / attack_hit 的口径一致（见 annotateAfterTroops）。
    sourceId: src?.general.id ?? unit.general.id,
    targetId: unit.general.id,
    dotType: dot.type,
    skillId: dot.sourceSkillId,
    casterId: dot.sourceUnitId ?? '',
    damage: capped,
    breakdown: fb.breakdown,
    modifiers: fbMods,
  });
  applyDamage(ctx, unit, capped, src, damageType, 'skill', fbMods, dotHit);
  // 敌军每回合首次受到持续性伤害（衔命建功）
  triggerOnDotReceived(ctx, unit);
  // 宝物「燮理」：自身施加的燃烧每回合首次跳伤后，自身恢复一次兵力
  applyTreasureDotTickHeal(ctx, dot);
  applyDotTickExtras(ctx, unit, dot);
}

/**
 * DoT 跳伤公共收尾（汜水关【追加】关羽「动摇生效时将同时移除目标的有益效果」）：
 * 每次动摇生效（跳伤）后移除目标的有益效果，来源优先级取该 DoT 的施加战法类型。
 */
export function applyTreasureDotTickHeal(
  ctx: CombatContext,
  dot: Extract<Status, { type: 'sorcery' | 'burning' | 'panic' | 'unrest' | 'curse' | 'ignite' }>,
): void {
  const owner = dot.sourceUnitId ? castUnit(ctx, dot.sourceUnitId) : undefined;
  if (!owner?.alive) return;
  for (const s of owner.statuses) {
    if (s.type !== 'dot_tick_heal') continue;
    if (s.dotTypes && !s.dotTypes.includes(dot.type)) continue;
    ctx.dotTickHealKeys ??= new Set();
    const key = `${ctx.currentRound}:${owner.general.id}:${s.sourceSkillId}`;
    if (ctx.dotTickHealKeys.has(key)) continue;
    ctx.dotTickHealKeys.add(key);
    const before = owner.troops;
    const healed = recoverTroops(ctx, owner, calcHealAmount(owner.troops, s.rate), owner);
    if (healed > 0) {
      ctx.events.push({
        type: 'heal',
        sourceId: owner.general.id,
        targetId: owner.general.id,
        skillId: s.sourceSkillId,
        skillName: statusName('dot_tick_heal') ?? s.sourceSkillId,
        amount: healed,
        before,
        after: owner.troops,
      });
    }
  }
}

/** 休整每次恢复值：挂上时按施法者兵力/谋略冻结。无施法者时回退目标满兵 + 基础率。 */
/**
 * 属性四维（攻击 / 防御 / 谋略 / 速度）**数值替换**：让新效果顶替既有实例时，
 * 把新状态的**全部量纲字段**写到既有实例上（有则写、无则清）。
 *
 * 只在 `|新| > |旧|` 时调用 —— 官方规则二「同类战法的增减属性效果，冲突规则是数值替换」
 * 「效果更高的会保留」（stzb.163.com《活用战法冲突规则助你出奇制胜》）；
 * 包内机制字典 101~104 / 201~204 的 `conflictType` 全部 = 0（属性替换）。
 *
 * ⚠️ 必须**逐字段**覆盖而不是 `Object.assign(winner, create)`：
 *    `winner` 是目标身上已存在的**活状态对象**，若新状态没带的量纲字段（percent /
 *    造成伤害衰减份数 baseAmount+dealParts / 叠层 stacks）不被清掉，旧战法的量纲会
 *    原封不动残留到新效果上 —— 例如「抚民励德」的 4 份衰减被更强的新属性效果继承了，
 *    于是新效果凭空变成继续按份衰减。
 */
function applyAttrReplaceWinner(winner: Status, create: CreateStatus): void {
  const w = winner as unknown as Record<string, unknown>;
  const c = create as unknown as Record<string, unknown>;
  w.amount = c.amount;
  // 量纲 / 衰减 / 叠层的伴随字段：create 没有就删，避免旧战法的字段残留
  for (const f of ['percent', 'baseAmount', 'dealParts', 'dealPartsBase', 'stacks', 'maxStacks'] as const) {
    if (c[f] === undefined) delete w[f];
    else w[f] = c[f];
  }
}

export function inflictStatusCore(
  ctx: CombatContext,
  target: UnitState,
  create: CreateStatus,
  sourceSkillType: SkillType,
  sourceSkillId: string,
  casterId?: string
): void {
  if ('duration' in create && Array.isArray(create.duration)) {
    const [a, b] = create.duration;
    create = { ...create, duration: ctx.rng.intInclusive(a, b) } as CreateStatus;
  }
  const type = create.type;

  // 免疫优先于控制：获得免疫时解除已被覆盖的「已生效」控制（战必 → 疾战 / 国士无双 的报障现场）
  purgeControlsCoveredByImmunity(ctx, target, create);

  // 审时定计①：敌方被施加**特殊负面效果**前 → 存活携带者按 rate 判定（命中则先结算 output）
  triggerSpecialDebuffBefore(ctx, target, type);
  // 审时定计②：我军被施加挑衅/围困/控制时 → 按 rate 抵御（命中则该次施加整段取消）
  if (triggerDebuffResist(ctx, target, type)) return;

  // 宝物（用户口径 2026-09-21）+ 陈寿特性（2026-10-16）：**与任何来源都不冲突**，纯提升、可叠加
  // → 跳过后续全部冲突判定，直接入栈。反向同理：它们作为既有状态时也不参与 `sameType` 冲突
  // （见下方 sameType 里对 treasure/chenshou 来源的排除，2026-10-17 报障）。
  if (isTreasureSource(sourceSkillId) || isChenshouSource(sourceSkillId)) {
    pushStatus(ctx, target, create, sourceSkillType, sourceSkillId, casterId);
    return;
  }

  // 规避（层数式必挡）：**状态类互斥——先施加者生效**。
  // 不论来源战法类型（指挥/主动/被动/追击）、是否同一战法，只要目标身上已有规避，
  // 本次施加一律不生效（不刷新 remaining、不累加层数、不新增实例）。
  // 依据（客户端资源表机制字典静态解析）：「规避」登记为与**任意**战法冲突的效果（0/2 类只与同类型
  // 战法冲突、1 类不参与冲突判定，规避属第三类）；其「次数上限」字段在全部规避槽位恒为 0（= 次数不可
  // 追加），而写「可叠加」的机制该字段为 1~99。官方文案为「免疫接下来受到的 N 次伤害」= 次数，非层数。
  if (type === 'evasion') {
    const existing = getStatus(target, 'evasion');
    if (existing) {
      ctx.events.push({
        type: 'status_conflict',
        unitId: target.general.id,
        statusType: type,
        sourceSkillType,
        detail: `规避冲突（已有${skillTypeName(existing.sourceSkillType)}战法施加的规避 ${existing.stacks} 层），先施加者生效，未生效`,
      });
      return;
    }
  }

  // 不受敌方指挥战法影响（藤甲突击）：敌方指挥战法施加的状态整段拦截（友方指挥不受影响）
  if (sourceSkillType === 'command') {
    const from = casterId ? castUnit(ctx, casterId) : undefined;
    const fromEnemy = from ? from.side !== target.side : false;
    if (fromEnemy && hasCommandImmune(ctx, target)) {
      ctx.events.push({
        type: 'command_immune_blocked',
        unitId: target.general.id,
        skillId: sourceSkillId,
        statusType: type,
      });
      return;
    }
  }

  // 注：曾在此清理 remaining ≤ 0 的「僵尸」同名状态（防止同源重挂累加到已到期实例上）。
  // 新口径（同源默认刷新）下不再需要：刷新会把僵尸实例的 amount/rate 替换为本次值、
  // remaining 取 max，既不累加也不新增实例（怀橘遗亲每回合仍 −10）。
  // 属性升降「之前」判定（举贤决机）：属性状态成功施加**之前**（冲突判定之前）先判一次。
  // 「每种属性单独计算」= 攻击/防御/谋略/速度各是一个状态，这里每个状态各触发一次。
  const ATTR_STATUS_TYPES: StatusType[] = ['attack_buff', 'defense_buff', 'strategy_buff', 'speed_buff'];
  if (ATTR_STATUS_TYPES.includes(type) && 'amount' in create) {
    const sign = create.amount >= 0 ? 'up' : 'down';
    triggerOnAttrChange(ctx, target, sign);
    // 袭屯夺气：被施加属性**下降**效果时跳一次逃兵（每种属性独立计数）——与举贤决机同点（推定）
    if (sign === 'down') triggerPanicOnAttrDown(ctx, target, type);
  }

  // 洞察：免疫控制类效果（混乱/怯战/暴走/犹豫）+ 挑衅（官方【洞察】原文「免疫混乱、犹豫、怯战、
  // 暴走和挑衅效果」；2026-09-21 典藏批次补入 taunt 拦截）
  if ((CONTROL_STATUS_TYPES.includes(type) || type === 'taunt') && hasStatus(target, 'insight')) {
    ctx.events.push({
      type: 'insight_blocked',
      unitId: target.general.id,
      statusType: type,
    });
    return;
  }

  // 免疫怯战（魏武之泽）：只挡怯战、不挡其他控制；同样在施加前判定，免疫状态在则不施加
  if (type === 'cowardice' && hasStatus(target, 'cowardice_immune')) {
    ctx.events.push({
      type: 'cowardice_immune_blocked',
      unitId: target.general.id,
      statusType: type,
    });
    return;
  }

  // 免疫控制（宝物「坚毅」：前 N 回合免疫混乱及暴走）：`types` 内的控制整段拦截
  if (CONTROL_STATUS_TYPES.includes(type)) {
    const immune = target.statuses.find(
      (s): s is Extract<Status, { type: 'control_immune' }> =>
        s.type === 'control_immune' && s.types.includes(type),
    );
    if (immune) {
      ctx.events.push({ type: 'control_immune_blocked', unitId: target.general.id, statusType: type });
      return;
    }
  }

  // 七擒七纵：我方单位**被施加控制效果**时计入共享抵挡计数（敌对来源、且未被洞察 / 免控拦截的才计；
  // 命中则整段抵御不落状态）
  if (CONTROL_STATUS_TYPES.includes(type) && casterId) {
    const src = castUnit(ctx, casterId);
    if (src && src.side !== target.side && resolveInstanceGuard(ctx, target, 'control', type)) return;
  }

  /**
   * 控制「附带效果」候选登记：宝物「惑言」/「慑心」/「观星」的控制延长、「阵舞」的受伤提升。
   *
   * 这些效果只有在**本次控制真正施加成功**时才算数，所以这里只登记候选、掷骰，不落地 ——
   * 等到末尾统一 `pushStatus` 之前（= 已通过同源重挂、他人同名控制两条冲突判定）才生效。
   *
   * 旧实现就地生效，于是「本次申请被冲突吞掉」时：观星 / 惑言 / 慑心的机会照扣（白扣一次），
   * 阵舞的「受该控制期间所有伤害提高」也照样挂在目标身上（控制没生效、减益却生效）——
   * 2026-12-13 修。掷骰时机保持原位不动，以免改变既有随机序列。
   */
  let pendingExtend: {
    extend: Extract<Status, { type: 'control_extend' }>;
    caster: UnitState;
    /** 1 = 本次延长 1 回合；0 = 掷骰未命中（机会同样要在生效时消耗） */
    add: number;
  } | null = null;
  let pendingAmplify: {
    amplify: Extract<Status, { type: 'treasure_control_amplify' }>;
    caster: UnitState;
  } | null = null;
  if (CONTROL_STATUS_TYPES.includes(type) && casterId) {
    const caster = castUnit(ctx, casterId);
    const extend = caster?.statuses.find(
      (s): s is Extract<Status, { type: 'control_extend' }> =>
        s.type === 'control_extend' &&
        s.charges > 0 &&
        (!s.mainSkillOnly || caster!.general.mainSkillId === sourceSkillId) &&
        (!s.skillTypes || s.skillTypes.includes(sourceSkillType)) &&
        // 宝物「观星」：只对指定控制类型生效（缺省不限）
        (!s.types || s.types.includes(type)),
    );
    if (caster && extend && 'duration' in create && typeof create.duration === 'number') {
      // 宝物「观星」：`extendChance` 缺省 1 = 必定延长；掷骰未命中则不加时长，
      // 但 **charges 照常消耗**（官方口径是「自身首次发动主战法施加的犹豫」那一次机会）
      const hit = extend.extendChance == null || ctx.rng.chance(extend.extendChance);
      pendingExtend = { extend, caster, add: hit ? 1 : 0 };
    }
    // 宝物「阵舞」：女性携带者用主战法施加控制时，目标「受该控制期间受到的所有伤害提高」
    const amplify = caster?.statuses.find(
      (s): s is Extract<Status, { type: 'treasure_control_amplify' }> =>
        s.type === 'treasure_control_amplify' &&
        (!s.mainSkillOnly || caster!.general.mainSkillId === sourceSkillId),
    );
    if (caster && amplify && 'duration' in create && typeof create.duration === 'number') {
      pendingAmplify = { amplify, caster };
    }
  }

  // 持续型急救（皇裔流离/金匮要略/蓄盈待竭/将出关西）：客户端 `conflictType 0 = 属性替换`
  // （急救 code 401），官方攻略「持续性急救 冲突规则数值替换」—— 与 DoT 同口径：
  //   · 同战法类型的持续型急救冲突，不同类型（指挥 vs 主动 vs 被动）各自独立共存；
  //   · 新值（每次恢复量）更强才替换并刷新时长，同等或更弱连时长都不刷新。
  // 旧实现只对「两边都是指挥」互斥，主动型（蓄盈待竭 / 将出关西）会无限堆实例，2026-12-13 修。
  if (type === 'first_aid') {
    const faCreate = create as Extract<CreateStatus, { type: 'first_aid' }>;
    const powerOf = (healRate: number, healTroops?: number) => healRate * (healTroops ?? target.troops);
    const incoming = powerOf(faCreate.healRate, faCreate.healTroops);
    const rivals = target.statuses.filter(
      (s): s is Extract<Status, { type: 'first_aid' }> =>
        s.type === 'first_aid' && s.sourceSkillType === sourceSkillType
    );
    if (rivals.length > 0) {
      const strongest = rivals.reduce((a, b) =>
        powerOf(b.healRate, b.healTroops) > powerOf(a.healRate, a.healTroops) ? b : a
      );
      const current = powerOf(strongest.healRate, strongest.healTroops);
      const strongName = resolveSkill(ctx, strongest.sourceSkillId)?.name ?? strongest.sourceSkillId;
      if (incoming <= current) {
        ctx.events.push({
          type: 'status_conflict',
          unitId: target.general.id,
          statusType: type,
          sourceSkillType,
          detail: `持续型急救冲突（已有${skillTypeName(strongest.sourceSkillType)}战法【${strongName}】每次恢复 ${Math.round(current)}，本次 ${Math.round(incoming)} 不更强），数值替换未生效`,
        });
        return;
      }
      target.statuses = target.statuses.filter((s) => !(rivals as Status[]).includes(s));
      for (const r of rivals) {
        ctx.events.push({ type: 'status_expired', unitId: target.general.id, statusType: 'first_aid' });
      }
      ctx.events.push({
        type: 'status_conflict',
        unitId: target.general.id,
        statusType: type,
        sourceSkillType,
        detail: `持续型急救数值替换（每次恢复 ${Math.round(current)} → ${Math.round(incoming)}，覆盖【${strongName}】）`,
      });
    }
    pushStatus(ctx, target, create, sourceSkillType, sourceSkillId, casterId);
    return;
  }

  // 休整：挂上时冻结每次恢复值。指挥与主动不同类型共存；同类型不同战法取 healAmount 较高替换。
  if (type === 'rest') {
    const restCreate = create as Extract<CreateStatus, { type: 'rest' }>;
    const caster = casterId ? castUnit(ctx, casterId) : undefined;
    const healAmount = computeRestHealAmount(caster, target, restCreate);
    const sameSource = target.statuses.find(
      (s): s is Extract<Status, { type: 'rest' }> =>
        s.type === 'rest' && s.sourceSkillType === sourceSkillType && s.sourceSkillId === sourceSkillId
    );
    if (sameSource) {
      sameSource.remaining = Math.max(sameSource.remaining, restCreate.duration);
      sameSource.healAmount = healAmount;
      sameSource.startRound = Math.min(sameSource.startRound, restCreate.startRound ?? 1);
      ctx.events.push({
        type: 'status_inflicted',
        unitId: target.general.id,
        statusType: 'rest',
        detail: `休整 刷新 每次恢复 ${healAmount}`,
      });
      return;
    }
    const sameType = target.statuses.find(
      (s): s is Extract<Status, { type: 'rest' }> =>
        s.type === 'rest' && s.sourceSkillType === sourceSkillType && s.sourceSkillId !== sourceSkillId
    );
    if (sameType) {
      if (healAmount > sameType.healAmount) {
        target.statuses = target.statuses.filter((s) => s !== sameType);
        pushStatus(ctx, target, create, sourceSkillType, sourceSkillId, casterId);
      } else {
        ctx.events.push({
          type: 'status_conflict',
          unitId: target.general.id,
          statusType: 'rest',
          sourceSkillType,
          detail: `休整冲突（已有${skillTypeName(sameType.sourceSkillType)}战法${resolveSkill(ctx, sameType.sourceSkillId)?.name ?? sameType.sourceSkillId}），取较高未替换`,
        });
      }
      return;
    }
    pushStatus(ctx, target, create, sourceSkillType, sourceSkillId, casterId);
    return;
  }

  // 受击追加攻击标记（忠克猛烈）：**同战法重复施加 = 刷新**（重给 N 次机会，不叠成 2N 条）；
  // 不同战法（不同 sourceSkillId）各自独立共存。
  // 旧实现直接 pushStatus → 本战法每回合重复发动会在同一携带者身上堆多条，
  // `settleRetaliateOnHurt` 遍历全部标记逐个触发 = 一次受击打出多次追击（2026-12-13 修）。
  if (type === 'retaliate') {
    const rcCreate = create as Extract<CreateStatus, { type: 'retaliate' }>;
    const existing = target.statuses.find(
      (s): s is Extract<Status, { type: 'retaliate' }> =>
        s.type === 'retaliate' && s.sourceSkillId === sourceSkillId
    );
    if (existing) {
      // 缺省保护：战法数据未给 maxTriggers 时不把已有的覆盖成 NaN
      const incomingMax = rcCreate.maxTriggers ?? existing.maxTriggers;
      existing.maxTriggers = Math.max(existing.maxTriggers, incomingMax);
      existing.rate = rcCreate.rate ?? existing.rate;
      existing.triggers = Math.min(existing.triggers, Math.max(0, existing.maxTriggers - 1));
      existing.remaining = Math.max(existing.remaining, remainingFromDuration(rcCreate.duration ?? 999));
      existing.appliedRound = ctx.currentRound;
      ctx.events.push({
        type: 'status_inflicted',
        unitId: target.general.id,
        statusType: 'retaliate',
        detail: `受击追加攻击 刷新（剩余 ${existing.maxTriggers - existing.triggers} 次）`,
      });
      return;
    }
    pushStatus(ctx, target, create, sourceSkillType, sourceSkillId, casterId);
    return;
  }

  // 控制效果额外 +1 目标（鸾凤和鸣）：正面标记，独立共存、不参与冲突判定（同战法重复施加只刷新，不叠加）
  if (type === 'control_spread') {
    pushStatus(ctx, target, create, sourceSkillType, sourceSkillId, casterId);
    return;
  }

  // 避锐（疲兵沮意）：层数型吸收标记，不参与冲突判定；同战法重复施加 = 层数累加（每回合 +2）
  if (type === 'avoid_charge') {
    pushStatus(ctx, target, create, sourceSkillType, sourceSkillId, casterId);
    return;
  }

  // 策略伤害浮动（敛微穷极）：整场光环标记，不参与冲突判定；同战法重复施加只刷新
  if (type === 'strategy_flux') {
    pushStatus(ctx, target, create, sourceSkillType, sourceSkillId, casterId);
    return;
  }

  // 伤害分摊（言出必克 / 雅虑适时）：独立标记，不参与冲突判定；同战法重复施加叠加分摊次数
  if (type === 'damage_share') {
    pushStatus(ctx, target, create, sourceSkillType, sourceSkillId, casterId);
    return;
  }

  // DoT（妖术/燃烧/恐慌/动摇）+ 妖术诅咒（curse）+ 引燃标记（ignite）：各自独立共存，不参与冲突判定。
  // 挂上时结算（滞后触发）：施法者可解析时，按挂上时的增伤合计/施法者兵力/目标防御谋略/减伤
  // 预先计算每次跳伤并冻结（stored），之后触发直接打出；施法者不可解析时无 stored，
  // 由 dealDotDamage 回退为触发时实时结算
  const DOT_TYPES: StatusType[] = ['sorcery', 'burning', 'panic', 'unrest', 'curse', 'ignite'];
  if (DOT_TYPES.includes(type)) {
    const caster = casterId ? castUnit(ctx, casterId) : undefined;
    let stored: DotStoredDamage | undefined;
    if (caster) {
      const dotCreate = create as Extract<CreateStatus, { type: 'sorcery' | 'burning' | 'panic' | 'unrest' | 'curse' | 'ignite' }>;
      stored = computeDotTickDamage(ctx, caster, target, {
        rate: dotCreate.rate,
        ...(dotCreate.type === 'unrest'
          ? { sourceAttack: dotCreate.sourceAttack ?? effectiveStat(caster, 'attack') }
          : { sourceStrategy: dotCreate.sourceStrategy ?? effectiveStat(caster, 'strategy') }),
        sourceSkillId,
        dotType: dotCreate.type,
      });
    }
    /**
     * 数值替换（官方口径，2026-12-13 依 网易官方攻略「战法冲突原则」+ 客户端资源表
     * `conflictType` 双重印证）：
     *   `mechanisms.ts` 里 妖术 306 / 恐慌 304 / 燃烧 305 / 动摇 303 全部登记为
     *   **conflictType 0 = 属性替换**；官方攻略原文：「同类战法的同类持续性效果，冲突规则数值替换」
     *   「【黄天当立】【算无遗策】【破凰】【乱政】【索命连环】【密谋定蜀】【未笄难言】施加的妖术效果
     *    均冲突，冲突规则数值替换」。
     *
     * 三条细则（据攻略实例「已存在同等伤害的妖术状态，无法刷新妖术状态」）：
     *   · **同战法类型**（同 sourceSkillType）的同类 DoT 冲突；不同类型来源（指挥的动摇 vs
     *     主动的动摇）不冲突、各自共存 —— 这正是"不同战法共存"与"同类替换"的分界。
     *   · 新值**更强**才替换（换新实例并刷新时长）；
     *   · **同等或更弱则连时长都不刷新**（只留战报）。
     * 触发条件不同的变体（破凰·受击触发妖术 / 威震逍遥·普攻触发动摇 / 袭屯夺气·属性下降触发恐慌）
     * 是不同的机制，按变体分别参与替换，不与普通 DoT 互相替换。
     *
     * 旧实现无条件 `pushStatus` → 同一战法反复发动会堆出多条独立伤害轨
     * （实测 破凰 / 未笄难言 同源实例峰值 8 条，跳伤按条数翻倍），2026-12-13 修。
     */
    const dotVariantOf = (s: Status | CreateStatus): string => {
      if (s.type === 'sorcery' && 'onHurt' in s && s.onHurt) return 'onHurt';
      if (s.type === 'unrest' && 'triggerOnBasic' in s && s.triggerOnBasic) return 'basic';
      if (s.type === 'panic' && 'triggerOnAttrDown' in s && s.triggerOnAttrDown) return 'attrDown';
      return 'plain';
    };
    const incomingVariant = dotVariantOf(create);
    const rivals = target.statuses.filter(
      (s) =>
        DOT_TYPES.includes(s.type) &&
        s.type === type &&
        s.sourceSkillType === sourceSkillType &&
        dotVariantOf(s) === incomingVariant
    );
    if (rivals.length > 0) {
      const powerOf = (s: Status) => {
        const st = 'stored' in s ? (s as { stored?: DotStoredDamage }).stored : undefined;
        return { damage: st?.damage, rate: 'rate' in s ? (s as { rate: number }).rate : 0 };
      };
      let strongest = rivals[0];
      let best = -Infinity;
      for (const r of rivals) {
        const p = powerOf(r);
        const v = p.damage ?? p.rate;
        if (v > best) { best = v; strongest = r; }
      }
      const oldPower = powerOf(strongest);
      // 量纲：双方都能给出「挂上时冻结的跳伤」时按跳伤比（官方比的是实际伤害强弱），
      // 否则（施法者不可解析、无 stored）回退按伤害率比
      const useDamage = stored?.damage != null && oldPower.damage != null;
      const incoming = useDamage ? stored!.damage : ('rate' in create ? (create as { rate: number }).rate : 0);
      const current = useDamage ? oldPower.damage! : oldPower.rate;
      const strongName = resolveSkill(ctx, strongest.sourceSkillId)?.name ?? strongest.sourceSkillId;
      if (incoming <= current) {
        ctx.events.push({
          type: 'status_conflict',
          unitId: target.general.id,
          statusType: type,
          sourceSkillType,
          detail: `持续伤害冲突（已有${skillTypeName(strongest.sourceSkillType)}战法【${strongName}】的${statusName(type)} ${Math.round(current)}${useDamage ? '' : '%'}，本次不更强），数值替换未生效`,
        });
        return;
      }
      // 更强 → 移除同类旧实例（含历史上已堆出的多条），由下方 pushStatus 落新实例
      target.statuses = target.statuses.filter((s) => !(rivals as Status[]).includes(s));
      for (const r of rivals) {
        ctx.events.push({ type: 'status_expired', unitId: target.general.id, statusType: r.type as StatusType });
      }
      ctx.events.push({
        type: 'status_conflict',
        unitId: target.general.id,
        statusType: type,
        sourceSkillType,
        detail: `持续伤害数值替换（${Math.round(current)}${useDamage ? '' : '%'} → ${Math.round(incoming)}${useDamage ? '' : '%'}，覆盖【${strongName}】的${statusName(type)}）`,
      });
    }
    pushStatus(ctx, target, create, sourceSkillType, sourceSkillId, casterId, stored);
    // 第 N 回合起，敌军陷入持续伤害时立即额外引发一次该伤害（衔命建功）
    const pushed = target.statuses.find(
      (s): s is Extract<Status, { type: 'sorcery' | 'burning' | 'panic' | 'unrest' | 'curse' | 'ignite' }> =>
        s.type === type &&
        s.sourceSkillId === sourceSkillId &&
        ('sourceUnitId' in s ? s.sourceUnitId : undefined) === casterId
    );
    if (pushed) triggerExtraTickOnDotApply(ctx, target, pushed);
    return;
  }

  // 受击判定标记（举义诛暴）：同战法重复施加 = **刷新剩余次数与参数**（每次发动重新给 N 次机会，
  // 不累加成 2N）；不同战法（不同 sourceSkillId）各自独立共存。不按回合递减，只由受击消耗。
  if (type === 'hurt_control') {
    const hcCreate = create as Extract<CreateStatus, { type: 'hurt_control' }>;
    const controlNames = hcCreate.controls.map(statusName).join('/');
    const existing = target.statuses.find(
      (s): s is Extract<Status, { type: 'hurt_control' }> =>
        s.type === 'hurt_control' && s.sourceSkillId === sourceSkillId
    );
    if (existing) {
      existing.charges = Math.max(existing.charges, hcCreate.charges);
      existing.rate = hcCreate.rate;
      existing.controls = [...hcCreate.controls];
      existing.controlDuration = hcCreate.duration;
      existing.sourceUnitId = casterId ?? existing.sourceUnitId;
      existing.appliedRound = ctx.currentRound;
      ctx.events.push({
        type: 'status_inflicted',
        unitId: target.general.id,
        statusType: type,
        detail: `受到下 ${existing.charges} 次伤害时，各有 ${Math.round(existing.rate * 100)}% 几率陷入${controlNames}状态之一，持续 ${existing.controlDuration} 回合`,
      });
      return;
    }
    pushStatus(ctx, target, create, sourceSkillType, sourceSkillId, casterId);
    return;
  }

  // 增减伤方向：damage_boost 按方向匹配（造成侧与受到侧各自独立，不互相冲突/累加）
  const boostDir = type === 'damage_boost' ? (create.type === 'damage_boost' ? (create.direction ?? 'taken') : undefined) : undefined;

  // 同一战法此前施加过的同名效果（damage_boost 需同方向且过滤维一致；
  // 方圆普攻减伤 vs 主动/追击增伤是两段独立效果，不得把 rate 累成 −0.032）
  const sameSource = target.statuses.find(
    (s) =>
      s.type !== 'first_aid' &&
      s.type !== 'rest' &&
      s.type === type &&
      s.sourceSkillType === sourceSkillType &&
      s.sourceSkillId === sourceSkillId &&
      (boostDir === undefined || !('direction' in s) || s.direction === boostDir) &&
      sameDamageBoostFilter(s, create)
  );
  // 同战法类型、不同战法施加的同名效果（damage_boost 需同方向）。
  // 增减伤 / 属性类必须找同号：跳过反号实例。否则 find 先命中方圆 −20% basic，
  // 大赏 +30% 被当成「正负相反、共存」，同号的 +16.8% 永远进不了取较高。
  const sameTypeUsesSign =
    type === 'damage_boost' ||
    type === 'morale_boost' || // 士气提高 / 降低：两个方向都不与任何效果冲突，由 effectiveMorale 逐实例相加（2026-10-18）
    type === 'attack_buff' || type === 'defense_buff' ||
    type === 'strategy_buff' || type === 'speed_buff';
  const incomingSign = sameTypeUsesSign ? conflictSign(statusValue(create)) : undefined;
  // 增减伤「分类键」（大类|小类）：分类不同的增伤/减伤是**不同效果**，各自共存进加算池，
  // 不得被判同类取较高吞掉（用户口径 2026-09-16：【攻击伤害提高】+【主动战法伤害提高】直接相加）。
  // 非增减伤一律 undefined → 不进这道闸门，属性类/控制类行为不变。
  const incomingClass = createClassKey(create);
  const sameType = target.statuses.find(
    (s) =>
      s.type !== 'first_aid' &&
      s.type !== 'rest' &&
      s.type === type &&
      s.sourceSkillType === sourceSkillType &&
      s.sourceSkillId !== sourceSkillId &&
      // 宝物 / 陈寿特性「与任何来源都不冲突」是对称的：它们作为**既有方**时也不能被别的战法
      // 判成同类去「取较高」，否则宝物给的一条减伤会把战法叠层吞掉（2026-10-17 报障：
      // 鲁肃 济世 5% 减伤 → 同仇敌忾每层被判「减伤冲突，数值取较高 0.05」，层数永远叠不上去）。
      !isTreasureSource(s.sourceSkillId) &&
      !isChenshouSource(s.sourceSkillId) &&
      (incomingClass === undefined || statusClassKey(s) === incomingClass) &&
      (boostDir === undefined || !('direction' in s) || s.direction === boostDir) &&
      (incomingSign === undefined || conflictSign(statusValue(s)) === incomingSign)
  );
  // 注：曾在此算过 `diffType`（不同战法类型施加的同名效果）但**从未被使用** —— 已删。
  // 引擎的冲突域刻意以 `sourceSkillType` 为界：不同战法类型的同名效果各自共存
  // （e.g. 指挥的动摇 vs 主动的动摇），见 `mechanisms.ts` 顶部「引擎侧对齐状态」。

  if (sameSource) {
    // 概率规避（列营守险）：状态类，同源重挂同样冲突——不施加、不刷新（用户口径）。
    // 旧实现会落到下方「刷新 remaining、保留旧 charges」兜底分支，等于静默续命。
    if (type === 'evade_chance') {
      ctx.events.push({
        type: 'status_conflict',
        unitId: target.general.id,
        statusType: type,
        sourceSkillType,
        detail: '规避效果冲突（已有同来源的概率规避），先施加者生效，未生效',
      });
      return;
    }
    // 次数型下一次增减伤 / 待生效暴走 / 待生效怯战：已有则不刷新，避免叠加或永控
    if (type === 'damage_boost' && create.type === 'damage_boost' && create.charges != null && !create.chargesStack) return;
    if ((type === 'rampage' || type === 'cowardice') && create.type === type && create.pendingNextAct) return;
    /**
     * 控制类（混乱 / 暴走 / 怯战 / 犹豫）：包内 `replace_type = 3`「不叠加 · 先施加者生效」——
     * **同源重挂同样不生效**：不新增实例、不刷新 `remaining`、不顺延时长，只留一条可见战报。
     * 用户 2026-10-19 口径（原话）：「包内状态类不是不可叠加吗，也就是冲突无法生效」。
     * 旧实现走下方「默认刷新」兜底（`remaining = max(旧, 新)`），等于同战法每命中一次就续命：
     * 实测【双艳】20 局里 37.3% 的控制施加都是在续时长（79 新增 / 47 刷新），控制因此可长期锁人。
     * ⚠️ 待生效（`pendingNextAct`）的暴走/怯战在上一条已静默返回，不走这里。
     */
    if (CONTROL_STATUS_TYPES.includes(type)) {
      ctx.events.push({
        type: 'status_conflict',
        unitId: target.general.id,
        statusType: type,
        sourceSkillType,
        detail: `${statusName(type)}已生效（先施加者生效，本次不生效）`,
      });
      return;
    }
    // 同战法同过滤维叠层达到 maxStacks 后不再加 rate（文德椒房 3 / 张昭 竭忠尽智 2）
    if (type === 'damage_boost' && create.type === 'damage_boost' && create.maxStacks != null) {
      const stacks = (sameSource as { stacks?: number }).stacks ?? 1;
      if (stacks >= create.maxStacks) return;
    }
    if (type === 'damage_reduce' && create.type === 'damage_reduce' && create.maxStacks != null) {
      const stacks = (sameSource as { stacks?: number }).stacks ?? 1;
      if (stacks >= create.maxStacks) return;
    }
    // （规避已在上方入口按「状态类互斥」拦截：同源重复施加同样不生效，故此处无 evasion 特例）
    // 显式叠层标记（官方文案写「可叠加」/「层数」，含 skill_range_buff 等数值型）→ 数值累加；其余默认刷新
    if (isExplicitStackCreate(create)) {
      if ('amount' in sameSource && 'amount' in create) {
        // 层数上限（兵贵神速「防御 +10，可叠加 8 次」）：已达上限不再累加
        const cap = (create as { maxStacks?: number }).maxStacks;
        if (cap != null && ((sameSource as { stacks?: number }).stacks ?? 1) >= cap) return;
        sameSource.amount += create.amount;
        if (cap != null) {
          (sameSource as { stacks?: number }).stacks = ((sameSource as { stacks?: number }).stacks ?? 1) + 1;
        }
        // 官方口径（疮痍累身截图）：同类属性增益重复施加 → 「【周泰】的攻击属性提高效果刷新了」
        if (type in ATTR_STAT_LABEL) {
          const label = ATTR_STAT_LABEL[type as keyof typeof ATTR_STAT_LABEL];
          ctx.events.push({
            type: 'status_changed',
            unitId: target.general.id,
            statusType: type,
            detail: `${label}${create.amount >= 0 ? '提高' : '降低'}效果刷新了`,
          });
        }
      } else if ('rate' in sameSource && 'rate' in create) {
        sameSource.rate += create.rate;
        // 叠层计数（银龙冲阵 / 张昭 竭忠尽智）：带上限的增减伤每层 +1
        if ((type === 'damage_boost' || type === 'damage_reduce') && 'stacks' in sameSource) {
          (sameSource as { stacks?: number }).stacks = (sameSource.stacks ?? 1) + ('stacks' in create ? (create.stacks ?? 1) : 1);
        }
      }
      if ('remaining' in sameSource) {
        sameSource.remaining = Math.max(sameSource.remaining, 'duration' in create ? remainingFromDuration(create.duration) : sameSource.remaining);
      }
      /**
       * 反击同战法重挂：刷新 appliedRound，并沿用本次 rate。
       * 否则第 2 回合 roundStartRepeat 只续 remaining，行动开始时 markStatusesOnActStart
       * 会把 appliedRound=1 当成「上回合施加」递减掉，本回合行动后反击失效。
       */
      if (sameSource.type === 'counter' && create.type === 'counter') {
        sameSource.appliedRound = ctx.currentRound;
        sameSource.rate = create.rate;
      }
      // 士气提高同战法累加需发战报（谋议宏图：8→16→32），否则回合前叠层无事件
      if (sameSource.type === 'morale_boost' && 'amount' in sameSource) {
        const durText = sameSource.remaining >= 999 ? '持续至战斗结束' : `持续 ${sameSource.remaining} 回合`;
        ctx.events.push({
          type: 'status_inflicted',
          unitId: target.general.id,
          statusType: 'morale_boost',
          detail: `${sameSource.amount < 0 ? '士气降低' : '士气提高'} ${Math.abs(sameSource.amount)} ${durText}`,
        });
      }
      if (sameSource.type === 'damage_boost' && create.type === 'damage_boost' && create.chargesStack && 'rate' in sameSource) {
        const pct = Math.round(Math.abs(sameSource.rate) * 100);
        const dirName = sameSource.direction === 'caused' ? '造成的' : '受到的';
        const verb = sameSource.rate < 0 && pct > 90 ? '大幅降低' : `${sameSource.rate >= 0 ? '提高' : '降低'} ${pct}%`;
        ctx.events.push({
          type: 'status_inflicted',
          unitId: target.general.id,
          statusType: 'damage_boost',
          detail: `下一次${dirName}伤害${verb}`,
        });
      }
      return;
    }

    // —— 默认刷新（同源重复施加同一数值型效果）——
    // 数值替换为本次的 amount / rate（不回加），remaining = max(旧, 新)（用户口径）。
    if ('amount' in sameSource && 'amount' in create) {
      sameSource.amount = create.amount;
      if ('percent' in sameSource || 'percent' in create) {
        (sameSource as { percent?: boolean }).percent = Boolean('percent' in create && create.percent);
      }
      // 属性刷新：发与首次施加同类型的事件（战报可见「降低了10（刷新）」，不新增状态实例）
      if (type in ATTR_STAT_LABEL) {
        const label = ATTR_STAT_LABEL[type as keyof typeof ATTR_STAT_LABEL];
        const pctText = 'percent' in create && create.percent ? '%' : '';
        ctx.events.push({
          type: 'status_inflicted',
          unitId: target.general.id,
          statusType: type,
          detail: `${label}${create.amount >= 0 ? '提高' : '降低'}了${Math.abs(create.amount)}${pctText}（刷新）`,
        });
      }
    } else if ('rate' in sameSource && 'rate' in create) {
      sameSource.rate = create.rate;
    }
    if ('remaining' in sameSource) {
      sameSource.remaining = Math.max(sameSource.remaining, 'duration' in create ? remainingFromDuration(create.duration) : sameSource.remaining);
    }
    // 衰减类状态（decayFifths / decayEighths）同源重挂 = 刷新：份数与满额率重置
    // （断首何怒「每回合行动时使自身受到的所有伤害降低 80%」——每回合回满额）
    refreshDecayCounters(sameSource, create);
    // 反击同战法重挂：刷新 appliedRound（原因同上；rate 已在上方替换）
    if (sameSource.type === 'counter' && create.type === 'counter') {
      sameSource.appliedRound = ctx.currentRound;
    }
    return;
  }

  // 士气增减（morale_boost，**两个方向都算**）：**不与任何效果冲突**——不同战法的士气提升/降低
  // 各自独立共存，由 `effectiveMorale` 逐实例相加。
  //   · 正值：用户 2026-09-22 口径（司马炎【谋议宏图】+8 与 司马徽【徽言龙凤】+10 同时生效）；
  //   · 负值：用户 2026-10-18 口径（原话）「士气降低/提高都是不和任何效果冲突的，可稳定触发不冲突」
  //     ——旧实现让负值走「同号取较高」，两条不同战法的士气降低互相顶掉（烈火焚舟引爆 −10 与本方
  //     其他士气削减并存时只剩一条），实测与口径不符。
  // 同源重挂仍在上方按刷新 / 显式叠层（谋议宏图 stack）处理 —— 官方未写「可叠加」的同源重复触发
  // 不累加（如烈火焚舟反复引爆，目标士气稳定 −10）。
  if (type === 'morale_boost' && create.type === 'morale_boost') {
    pushStatus(ctx, target, create, sourceSkillType, sourceSkillId, casterId);
    return;
  }

  if (sameType) {
    // 同类型不同战法：冲突
    // **状态档（包内 `conflictType 3`）= 先施加者生效、后施加者整段被拒**：不新增实例、
    // 不刷新 remaining、不顺延时长。清单唯一定义在 `statusCatalog.STATUS_CATALOG[].conflict`
    // （`isStateFirstWins` 派生），此处不再手写类型清单。
    // 旧实现手写了 8 个类型，漏登记的 援护(504) / 先手(561) / 挑衅(505) 会落到下方
    // 「数值取较高 NaN + remaining=顺延」兜底 —— 等于**后施加者部分生效**：
    //   · 援护：后施加者的 protectId 被静默丢掉（实测 A(保护张三) → B(保护李四) 仍是张三）；
    //   · 先手：A(2 回合) → B(999 回合) 结果 remaining=999，先施加者被后施加者顶掉。
    // 2026-12-13 修，依据 客户端资源表 援护 504 / 先手 561 / 挑衅 505 = conflictType 3。
    if (isStateFirstWins(type)) {
      // 控制 / 状态类：先施加者生效，后施加者被拒
      const detail = sameType.type === 'evade_chance'
        ? '规避效果冲突（已有效果），先施加者生效，未生效'
        : sameType.type === 'counter'
          ? '反击冲突（已有反击效果），先施加者生效，未生效'
          : sameType.type === 'split'
            ? '分兵冲突（已有分兵效果），先施加者生效，未生效'
            : sameType.type === 'cover'
              ? '援护冲突（已有援护效果），先施加者生效，未生效'
              : sameType.type === 'priority'
                ? '先手冲突（已有先手效果），先施加者生效，未生效'
                : `${statusName(sameType.type)}冲突（已有${skillTypeName(sameType.sourceSkillType)}战法施加的${statusName(sameType.type)}），未生效`;
      ctx.events.push({
        type: 'status_conflict',
        unitId: target.general.id,
        statusType: sameType.type,
        sourceSkillType,
        detail,
      });
      return;
    }
    // 属性四维（攻击 / 防御 / 谋略 / 速度）与增减伤、士气共用「同号才冲突」的分桶判定，变量先算好。
    const isAttrBuff =
      sameType.type === 'attack_buff' || sameType.type === 'defense_buff' ||
      sameType.type === 'strategy_buff' || sameType.type === 'speed_buff';
    const isBoost = sameType.type === 'damage_boost';
    const isMorale = sameType.type === 'morale_boost';
    const incomingVal = statusValue(create);
    const curVal = statusValue(sameType);

    // ── 属性四维 → 官方规则二「数值替换」────────────────────────────────────────
    // 依据（双重印证）：
    //   ① 官方攻略《活用战法冲突规则助你出奇制胜》(stzb.163.com) 规则二原文：
    //      「同类战法的增减属性效果，冲突规则是数值替换」「效果更高的会保留」；
    //      同文对「同类战法」的定义 = 同为被动 / 指挥 / 主动 / 追击四大类之一
    //      → 与本引擎以 `sourceSkillType` 为冲突域的口径一致。
    //   ② 客户端资源表机制字典（`src/data/mechanisms.ts`）：攻击 101 / 防御 102 / 谋略 103 / 速度 104
    //      提高、201~204 降低，`conflictType` **全部 = 0（属性替换）**。
    // 属性提高（101 系）与降低（201 系）是**不同机制码** → 正负相反不冲突，由下方「正负相反→共存」处理；
    // 同号（同为提高 / 同为降低）才是「同类效果」→ 单实例、数值替换。
    //
    // 两处旧实现错位（2026-12-13 修）：
    //   · 「效果更高」拿**裸值**比大小 → 降属性方向整体反了（amount 为负）：
    //     实测 指挥降攻 −30(3T) → 指挥降攻 −20(3T) 的结果是 amount = −20 ——
    //     **更弱的减益把更强的减益顶掉了**。现按幅度绝对值比较（降 30% 强于降 20%）。
    //   · 更弱 / 同等者仍走 `remaining = max(旧, 新)` → 弱效果给强效果续命
    //     （实测 +30(1T) → +20(9T) 结果成了 9T）。官方「效果更高的会保留」→
    //     弱者整段不生效，**时长也不刷新**；同等同理（官方「已存在同等…无法刷新」）。
    if (isAttrBuff && conflictSign(incomingVal) === conflictSign(curVal)) {
      const incomingPow = Math.abs(incomingVal);
      const curPow = Math.abs(curVal);
      const dim = 'percent' in create && create.percent ? '%' : '';
      const fmtV = (v: number) => `${v}${dim}`;
      if (incomingPow > curPow) {
        // 效果更高的替换：数值与全部量纲字段跟新走，时长取**新状态**的（数值替换 ≠ 叠时长）
        applyAttrReplaceWinner(sameType, create);
        if ('remaining' in sameType && 'duration' in create) {
          sameType.remaining = remainingFromDuration(create.duration);
        }
        if ('appliedRound' in sameType) sameType.appliedRound = ctx.currentRound;
        sameType.sourceSkillType = sourceSkillType;
        sameType.sourceSkillId = sourceSkillId;
        if (casterId) (sameType as { sourceUnitId?: string }).sourceUnitId = casterId;
        ctx.events.push({
          type: 'status_conflict',
          unitId: target.general.id,
          statusType: sameType.type,
          sourceSkillType,
          detail: `${statusName(sameType.type)}冲突，数值替换 ${fmtV(curVal)} → ${fmtV(incomingVal)}（效果更高的保留）`,
        });
      } else {
        ctx.events.push({
          type: 'status_conflict',
          unitId: target.general.id,
          statusType: sameType.type,
          sourceSkillType,
          detail: `${statusName(sameType.type)}冲突，已有${incomingPow === curPow ? '同等' : '更高'}的效果（${fmtV(curVal)}），后施加的 ${fmtV(incomingVal)} 无法生效`,
        });
      }
      return;
    }

    // 增减伤（damage_boost）：**同分类键 + 同类型不同战法**才冲突、数值取较高替换（用户确认——大赏三军 30% 与
    // 奋疾先登叠层同为指挥增伤互相冲突替换，不叠加）。分类键（大类|小类，见 damageClassKey）不同 →
    // 两者在 sameType 查找阶段就已错过，走下方「不同类型各自共存」新增独立实例、进同一加算池。
    // 奋疾先登自身的层数计数与满层触发攻击
    // 独立于增伤状态冲突（actLayerCounters 战法级计数），层照叠、满 5 层照砍。
    // 银龙冲阵等带 stacks 上限的增减伤各自独立计数（施加方自行封顶）。
    // **正负号相反（增伤 vs 减伤，如无心恋战 -30% 与奋疾先登叠层 +32%）不冲突、各自共存**，
    // 由 buffMult 单一总和模型互相抵消（率土增伤减伤加算）——避免「增伤冲突」误报与减伤被替换吞掉。
    if ((isAttrBuff || isBoost || isMorale) && conflictSign(incomingVal) !== conflictSign(curVal)) {
      // 正负相反 → 不冲突，新增独立实例共存（增伤与减伤由 buffMult 单一总和模型互相抵消）
      pushStatus(ctx, target, create, sourceSkillType, sourceSkillId, casterId);
      return;
    }
    // 增益（或同号属性类）：数值替换取较高，持续取较长
    // 数值档「取较高」按**幅度绝对值**比较（2026-12-13 修）：
    // 负值在这里表示「反向效果」——减伤方向的负 rate、受到恢复降低的负 rate。
    // 旧实现直接比裸值，「减伤 −30% vs −20%」会判成 −20 更高 → **更弱的减益把更强的顶掉**
    // （与属性四维同一个 bug，实测 damage_boost −30%→−20% 结果剩 −0.2）。
    // 正负相反的情况在上方「正负相反 → 共存」已拦掉，走到这里的必然同号，取绝对值不会混淆方向。
    const incomingPow = Math.abs(incomingVal);
    const curPow = Math.abs(curVal);
    if (incomingPow > curPow) {
      // 属性四维已在上面「数值替换」分支前置 return，这里只剩增减伤 / 恢复 / 发动率 / 士气 / 无视防御
      if (sameType.type === 'damage_reduce' || sameType.type === 'damage_boost' || sameType.type === 'heal_boost' || sameType.type === 'trigger_boost' || sameType.type === 'morale_boost' || sameType.type === 'ignore_def') {
        // 维度不同（点数 vs 百分比）无法直接比较时，后施加者替换
        const sameDim =
          ('amount' in sameType && 'amount' in create) &&
          ('percent' in sameType ? Boolean(sameType.percent) : false) ===
            ('percent' in create ? Boolean(create.percent) : false);
        if (sameDim) {
          if ('amount' in sameType && 'amount' in create) sameType.amount = create.amount;
          else if ('rate' in sameType && 'rate' in create) sameType.rate = create.rate;
        } else {
          // 异维替换：直接替换数值与模式
          if ('amount' in sameType && 'amount' in create) {
            sameType.amount = create.amount;
            (sameType as { percent?: boolean }).percent = Boolean('percent' in create && create.percent);
          } else if ('rate' in sameType && 'rate' in create) {
            sameType.rate = create.rate;
          }
        }
        if (create.type === 'trigger_boost' && sameType.type === 'trigger_boost') {
          sameType.skillTypes = create.skillTypes;
          sameType.additive = create.additive;
          // ⚠️ 过滤维必须「有则写、无则清」—— `sameType` 是**已存在的状态对象**，只在胜出时改字段，
          //    若新状态没带某过滤维而旧状态带过，旧值会残留到新状态上。后果：宝物「英勇 / 筹算 /
          //    熟虑 / 机敏」与「甚陷不惧」「侵掠如火」等发动率提升互相覆盖时，过滤维错配 →
          //    发动率词条静默失效（或反过来错误地全战法生效）。
          sameType.mainSkillOnly = create.mainSkillOnly;
          sameType.attackSkillsOnly = create.attackSkillsOnly;
          sameType.strategySkillsOnly = create.strategySkillsOnly;
          sameType.damageSkillsOnly = create.damageSkillsOnly;
          sameType.preparedOnly = create.preparedOnly;
          sameType.expireAfterOwnAct = create.expireAfterOwnAct;
          sameType.charges = create.charges;
        }
        // 增减伤过滤元数据随胜者走（与 trigger_boost.skillTypes 同理）：有则写入，缺省则清掉败者残留
        if (
          (create.type === 'damage_boost' && sameType.type === 'damage_boost') ||
          (create.type === 'damage_reduce' && sameType.type === 'damage_reduce')
        ) {
          applyDamageFilterFromWinner(sameType, create);
          // 衰减类状态（decayFifths / decayEighths）胜者重挂 = 刷新：份数与满额率重置
          refreshDecayCounters(sameType, create);
        }
        sameType.sourceSkillId = sourceSkillId;
        if (casterId) (sameType as { sourceUnitId?: string }).sourceUnitId = casterId;
      }
    }
    // （规避无 remaining / duration 字段，已在入口按状态类互斥拦截，不走到这里）
    if ('remaining' in sameType && 'duration' in create) {
      sameType.remaining = Math.max(sameType.remaining, remainingFromDuration(create.duration));
    }
    ctx.events.push({
      type: 'status_conflict',
      unitId: target.general.id,
      statusType: sameType.type,
      sourceSkillType,
      detail: `${statusName(sameType.type)}冲突，数值取较高 ${incomingPow > curPow ? incomingVal : curVal}（更弱的无法覆盖更强的）`,
    });
    return;
  }

  // ── 控制附带效果落地 ──────────────────────────────────────────────────────
  // 走到这里说明本次控制已通过全部冲突判定、确定会施加，此时才消耗宝物机会 / 挂上减益。
  if (pendingExtend && 'duration' in create && typeof create.duration === 'number') {
    const { extend, caster, add } = pendingExtend;
    if (add > 0) {
      const before = create.duration;
      create = { ...create, duration: before + add } as CreateStatus;
      // 控制延长是玩家需要看见的战报（尤其观星是概率触发，掷骰结果必须可追溯）
      ctx.events.push({
        type: 'treasure_proc',
        unitId: caster.general.id,
        skillId: extend.sourceSkillId,
        detail: `【${statusName(type)}】时长延长 ${add} 回合（${before} → ${before + add} 回合）`,
      });
    }
    extend.charges -= 1;
    if (extend.charges <= 0) caster.statuses = caster.statuses.filter((s) => s !== extend);
  }
  if (pendingAmplify && 'duration' in create && typeof create.duration === 'number') {
    const { amplify, caster } = pendingAmplify;
    pushStatus(
      ctx,
      target,
      { type: 'damage_boost', rate: amplify.rate, duration: create.duration, direction: 'taken' },
      amplify.sourceSkillType,
      amplify.sourceSkillId,
      caster.general.id,
    );
  }

  // 不同类型：各自计数共存（新增独立实例）
  pushStatus(ctx, target, create, sourceSkillType, sourceSkillId, casterId);
}

/** 特殊负面效果清单（审时定计）：挑衅 / 围困 / 控制四类（官方式列举口径，配合本法段二推定）。 */
export function triggerSpecialDebuffBefore(ctx: CombatContext, target: UnitState, statusType: StatusType): void {
  if (ctx.resolvingSpecialDebuff) return;
  if (!SPECIAL_DEBUFF_TYPES.includes(statusType)) return;
  // 目标的对侧 = 携带者所在侧（目标的敌方为我军）
  const casters = target.side === 'my' ? ctx.enemyTeam : ctx.myTeam;
  for (const caster of casters) {
    if (!caster.alive) continue;
    for (const id of caster.general.commandSkillIds) {
      const skill = resolveSkill(ctx, id);
      if (skill?.type !== 'command' || !skill.specialDebuffBefore) continue;
      const morale = effectiveMorale(caster);
      const rate = moraleTriggerRate(morale, skill.specialDebuffBefore.rate);
      const success = ctx.rng.chance(rate);
      ctx.events.push({
        type: 'skill_trigger',
        unitId: caster.general.id,
        targetId: target.general.id,
        skillId: skill.id,
        skillName: skill.name,
        success,
        rate: Math.round(rate * 100),
        baseRate: Math.round(skill.specialDebuffBefore.rate * 100),
        morale,
      });
      if (!success) continue;
      ctx.resolvingSpecialDebuff = true;
      try {
        executeSkillOutputs(ctx, caster, skill, [target], skill.specialDebuffBefore.output);
      } finally {
        ctx.resolvingSpecialDebuff = false;
      }
    }
  }
}

/**
 * 「我军全体被施加挑衅/围困/控制效果时」抵御（审时定计，XP程昱）：目标为某存活携带者的**同侧**单位
 * 且本次状态在 `statuses` 清单内时，按 `rate` 判定（士气修正）；命中则该次施加**整段取消**并返回 true
 * （调用方直接 return，不落状态、不刷新、不叠加）。
 */
/**
 * 「我军群体受到的前 N 次伤害或控制效果，每次有 rate 几率规避 / 抵御，N 次结束后惩罚造成伤害最高者」
 * （七擒七纵）：我军**共享**一个计数，`kind:'damage'` = 受到伤害实例、`kind:'control'` = 将被施加控制。
 * 每次判定都消耗 1 次计数（无论成败）——官方「前 7 次…每次都有 50% 几率」，7 次结束后立即惩罚。
 * 返回 true = 本次整段化解（伤害 = 完全规避 / 控制 = 抵御不落状态）。
 */
export function resolveInstanceGuard(
  ctx: CombatContext,
  victim: UnitState,
  kind: 'damage' | 'control',
  statusType?: StatusType
): boolean {
  const team = victim.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
  for (const caster of team) {
    if (!caster.alive) continue;
    for (const id of caster.general.commandSkillIds) {
      const skill = resolveSkill(ctx, id);
      const cfg = skill?.type === 'command' ? skill.instanceGuard : undefined;
      if (!skill || !cfg) continue;
      ctx.instanceGuards ??= new Map();
      const key = `${caster.general.id}:${skill.id}`;
      const state = ctx.instanceGuards.get(key) ?? { used: 0, fired: false };
      if (state.used >= cfg.count || state.fired) continue;
      const morale = effectiveMorale(caster);
      const rate = moraleTriggerRate(morale, cfg.rate);
      const success = ctx.rng.chance(rate);
      state.used += 1;
      if (state.used >= cfg.count) state.fired = true;
      ctx.instanceGuards.set(key, state);
      ctx.events.push({
        type: 'skill_trigger',
        unitId: caster.general.id,
        targetId: victim.general.id,
        skillId: skill.id,
        skillName: skill.name,
        success,
        rate: Math.round(rate * 100),
        baseRate: Math.round(cfg.rate * 100),
        morale,
      });
      if (success) {
        // 化解：伤害 = 完全规避（evasion_blocked）/ 控制 = 抵御不落状态（status_resisted）
        if (kind === 'control' && statusType) {
          ctx.events.push({ type: 'status_resisted', unitId: victim.general.id, skillId: skill.id, statusType });
        } else {
          ctx.events.push({
            type: 'evasion_blocked',
            unitId: victim.general.id,
            sourceId: '',
            remainingStacks: Math.max(0, cfg.count - state.used),
          });
        }
      }
      // 第 N 次计满 → 立即惩罚「造成伤害累计最高的敌方单体」
      if (state.fired) fireInstanceGuardPunish(ctx, caster, skill, cfg.punish);
      return success;
    }
  }
  return false;
}

/** 七擒七纵：对**造成伤害累计最高**的敌方单体结算惩罚 output（同战法距离内任意，不按距离筛选） */
export function fireInstanceGuardPunish(
  ctx: CombatContext,
  caster: UnitState,
  skill: Skill,
  punish: SkillOutput[]
): void {
  const enemies = (caster.side === 'my' ? ctx.enemyTeam : ctx.myTeam).filter((u) => u.alive);
  if (enemies.length === 0) return;
  const totals = ctx.damageDealtTotals ?? new Map<string, number>();
  const target = enemies.reduce((best, u) =>
    (totals.get(u.general.id) ?? 0) > (totals.get(best.general.id) ?? 0) ? u : best
  );
  executeSkillOutputs(ctx, caster, skill, [target], punish);
}

/**
 * 敌军全体累计造成 N 次伤害后置位（正始之变）：`applyDamage` 内按「伤害来源属于施法者对侧」计数；
 * 达到 `count` 后登记**下一回合开始**的 output（目标到点时重选）并开启 allyRecast 窗口。
 * 计数走 `ctx.enemyDamageCounters`（键 `${casterId}:${skillId}`），每场战斗只触发一次。
 */
export function inflictStatus(
  ctx: CombatContext,
  target: UnitState,
  create: CreateStatus,
  sourceSkillType: SkillType,
  sourceSkillId: string,
  casterId?: string
): void {
  inflictStatusCore(ctx, target, create, sourceSkillType, sourceSkillId, casterId);
  const amount = 'amount' in create ? (create as { amount?: number }).amount : undefined;
  if (create.type === 'morale_boost' && amount != null && amount > 0) {
    triggerOnMoraleRaise(ctx, target);
  }
}

/**
 * 同源 damage_boost 只有过滤维（来源 / 战法类型 / 伤害类型 / 有无 charges）一致才视为同一条、允许累加。
 * charges 只比「有/无」，不比具体次数。过滤维不同则视为独立效果（火兽冲锋常驻 vs 次数刀）。
 * 非 damage_boost 一律视为可累加。
 */
/** 伤害类型中文口径（疮痍累身按类型分轨的文案）：率土只有「攻击伤害 / 策略攻击伤害」两类 */
export function applySelfPhysBoost(ctx: CombatContext, unit: UnitState, skill: Extract<Skill, { type: 'passive' }>): void {
  const cfg = skill.selfPhysBoost;
  if (!cfg) return;
  inflictStatus(
    ctx,
    unit,
    {
      type: 'damage_boost',
      rate: cfg.perStack,
      duration: cfg.duration,
      direction: 'caused',
      damageType: 'physical',
      stacks: 1,
      maxStacks: cfg.maxStacks,
      attackScaled: cfg.attackScaled,
    },
    skill.type,
    skill.id,
    unit.general.id
  );
}

/** 次数型分兵：每次分兵攻击消耗 1 次，charges 耗尽则移除（鱼鳞/飒沓如星） */
export function executeDamageChain(
  ctx: CombatContext,
  caster: UnitState,
  skill: Skill,
  targets: UnitState[],
  out: Extract<SkillOutput, { kind: 'physical_damage' } | { kind: 'strategy_damage' }>
): void {
  if (!out.chain) return;
  let p = out.chain.chance;
  while (p > 0) {
    const morale = effectiveMorale(caster);
    const rate = moraleTriggerRate(morale, p);
    const success = ctx.rng.chance(rate);
    ctx.events.push({
      type: 'skill_trigger',
      unitId: caster.general.id,
      skillId: skill.id,
      skillName: skill.name,
      success,
      rate: Math.round(rate * 100),
      baseRate: Math.round(p * 100),
      morale,
    });
    if (!success) break;
    const { chain: _omit, ...rest } = out;
    // sameTarget（乘胜追击「对攻击目标再次发动攻击」）：沿用本段目标池；缺省按战法距离随机单体
    const next: SkillOutput = out.chain.sameTarget
      ? { ...rest, chain: undefined }
      : { ...rest, chain: undefined, targetMode: 'random_single' };
    executeSkillOutputs(ctx, caster, skill, targets, [next]);
    p -= out.chain.decay;
    if (out.chain.decay <= 0) break;
  }
}

/**
 * 战法链（连环计）：最外层发动时依次把**其他已注册战法**的 output 当作本战法效果执行
 * （官方「每个战法的效果与原战法在同等级下效果相同」→ 直接用注册表里该战法的 output，事件归属该战法）。
 * 每步条件在**该步执行时**求值：前一步可能降主目标谋略（伐谋）或给主目标挂暴走（迷阵命中主目标），
 * 从而影响后一步（迷阵 / 落雷）是否结算——顺序不可预先求值。
 */
export function runChainSkills(ctx: CombatContext, caster: UnitState, skill: Skill, targets: UnitState[]): void {
  const chain = 'chainSkills' in skill ? skill.chainSkills : undefined;
  if (!chain || chain.length === 0) return;
  const enemies = caster.side === 'my' ? ctx.enemyTeam : ctx.myTeam;
  const primary = targets[0]; // 本战法主目标 = 连环计目标
  for (const step of chain) {
    if (step.requireTargetStrategyBelowSelf) {
      if (!primary || !primary.alive) continue;
      if (effectiveStat(primary, 'strategy') >= effectiveStat(caster, 'strategy')) continue;
    }
    if (step.requireTargetStatus) {
      if (!primary || !primary.alive || !hasStatus(primary, step.requireTargetStatus)) continue;
    }
    const ref = resolveSkill(ctx, step.skillId);
    if (!ref) continue;
    const pool: UnitState[] =
      step.targetMode === 'random_single'
        ? skillTargets(ctx, caster, rampageAwarePool(ctx, caster, enemies), ref.range ?? skill.range, 'random_single')
        : primary
          ? [primary]
          : [];
    if (pool.length === 0) continue;
    ctx.events.push({
      type: 'skill_target',
      unitId: caster.general.id,
      skillId: ref.id,
      targetIds: pool.map((t) => t.general.id),
    });
    ctx.events.push({
      type: 'skill_cast',
      unitId: caster.general.id,
      skillId: ref.id,
      skillName: ref.name,
    });
    executeSkillOutputs(ctx, caster, ref, pool, ref.output, false);
    if (!caster.alive) break;
  }
}

/**
 * 随机战法组（河内世泽「随机发动落雷、迷阵、溃堤、夹攻中的一种，并再次随机发动伐谋、雀伏、火辎、
 * 毒泉中的一种」）：最外层发动时，**每组**各随机取 1 个已注册主动战法，依次执行其 `output`。
 *  - 选敌距离统一取本战法 `range`（官方「发动的战法有效距离为 4」）；
 *  - 目标按**被引用战法自身**的 targetSide / targetMode / groupCount（「每个战法的效果与原战法在
 *    同等级下效果相同」）；
 *  - 准备段被跳过（只执行 output，官方「跳过准备回合」）；
 *  - 事件 / 战报归属**被引用战法**（skill_target + skill_cast，同 chainSkills 口径）。
 */
export function runChainSkillPickGroups(ctx: CombatContext, caster: UnitState, skill: Skill): void {
  const groups = 'chainSkillPickGroups' in skill ? skill.chainSkillPickGroups : undefined;
  if (!groups || groups.length === 0) return;
  const allies = caster.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
  const enemies = caster.side === 'my' ? ctx.enemyTeam : ctx.myTeam;
  for (const group of groups) {
    const refs = group.skillIds
      .map((id) => resolveSkill(ctx, id))
      .filter((s): s is Extract<Skill, { type: 'active' }> => !!s && s.type === 'active');
    if (refs.length === 0) continue;
    const ref = refs[ctx.rng.int(refs.length)];
    if (!ref) continue;
    const source = ('targetSide' in ref && ref.targetSide === 'ally' ? allies : enemies).filter((u) => u.alive);
    const pool =
      ref.targetMode === 'self'
        ? [caster]
        : skillTargets(ctx, caster, source, skill.range, ref.targetMode, ref.groupCount ?? 2);
    if (pool.length === 0) continue;
    ctx.events.push({
      type: 'skill_target',
      unitId: caster.general.id,
      skillId: ref.id,
      targetIds: pool.map((t) => t.general.id),
    });
    ctx.events.push({
      type: 'skill_cast',
      unitId: caster.general.id,
      skillId: ref.id,
      skillName: ref.name,
    });
    // 战法觉醒（15 级口径）：当**本战法**被登记为觉醒时，由本链发动的战法按觉醒倍率结算。
    // 倍率沿用率土等级斜率：15 级 = 0.5 + 0.5×14/9，相对满级（10 级 = 1.0）⇒ ≈ 1.27778。
    const awakenMult = ctx.awakenedSkillIds?.includes(skill.id) ? 0.5 + 0.5 * (14 / 9) : 1;
    const chainOuts =
      awakenMult === 1
        ? ref.output
        : ref.output.map((o) => {
            let next = o;
            // 直接伤害段：数值在段级 rate
            if ('rate' in next && typeof next.rate === 'number') {
              next = { ...next, rate: next.rate * awakenMult };
            }
            // DoT / 状态类段（火辎 / 毒泉）：真实数值在 status.rate，同样按觉醒倍率放大
            const st = 'status' in next ? (next.status as { rate?: number } | undefined) : undefined;
            if (st && typeof st.rate === 'number') {
              next = { ...next, status: { ...st, rate: st.rate * awakenMult } } as typeof o;
            }
            return next;
          });
    executeSkillOutputs(ctx, caster, ref, pool, chainOuts, true);
    if (!caster.alive) break;
  }
}

/**
 * 随机复制发动（奇门遁甲）：最外层发动时收集**除施法者自身外**敌我全体存活单位的主动战法
 * （`activeSkillIds` 去重，仅注册表里 `type === 'active'` 者，含准备型主动），用 `ctx.rng` 随机取 1 个，
 * 直接执行其 `output`（**跳过准备段与发动率判定**）——事件/战报归属**被复制战法**
 * （skill_target + skill_cast，同 runChainSkills 口径）；无候选则空转（不抛错、不发事件）。
 * 目标池按**被复制战法自身**的 `targetMode` / `targetSide`（缺省 enemy）/ `range ?? skill.range` /
 * `groupCount` 用 `skillTargets` 现算；`targetMode === 'self'` 时固定为施法者自身；空池则不发事件。
 * `targets` 仅为与 runChainSkills 调用点同签名保留（复制哪一战法不知道会命中谁，无法沿用本战法目标池）。
 */
export function runCopyRandomActive(ctx: CombatContext, caster: UnitState, skill: Skill, targets: UnitState[]): void {
  void targets;
  if (!('copyRandomActive' in skill) || !skill.copyRandomActive) return;
  const seen = new Set<string>();
  const candidates: Extract<Skill, { type: 'active' }>[] = [];
  for (const unit of [...ctx.myTeam, ...ctx.enemyTeam]) {
    if (!unit.alive || unit.general.id === caster.general.id) continue;
    for (const id of unit.general.activeSkillIds) {
      if (seen.has(id)) continue;
      seen.add(id);
      const ref = resolveSkill(ctx, id);
      if (ref && ref.type === 'active') candidates.push(ref);
    }
  }
  if (candidates.length === 0) return;
  const ref = candidates[ctx.rng.int(candidates.length)];
  if (!ref) return;
  const allies = caster.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
  const enemies = caster.side === 'my' ? ctx.enemyTeam : ctx.myTeam;
  let pool: UnitState[];
  if (ref.targetMode === 'self') {
    pool = [caster];
  } else {
    const source = ref.targetSide === 'ally' ? allies : enemies;
    pool = skillTargets(ctx, caster, source, ref.range ?? skill.range, ref.targetMode, ref.groupCount ?? 2);
  }
  if (pool.length === 0) return;
  ctx.events.push({
    type: 'skill_target',
    unitId: caster.general.id,
    skillId: ref.id,
    targetIds: pool.map((t) => t.general.id),
  });
  ctx.events.push({
    type: 'skill_cast',
    unitId: caster.general.id,
    skillId: ref.id,
    skillName: ref.name,
  });
  executeSkillOutputs(ctx, caster, ref, pool, ref.output, false);
}

/** 【扬砂】额外普攻单次行动上限（安全阀：层数可在额外普攻中继续累计） */
export function triggerHealOnDamageCommands(
  ctx: CombatContext,
  source: UnitState,
  target: UnitState,
  damage: number,
  damageType?: DamageType
): void {
  if (damage <= 0 || source.side === target.side) return; // 只算对敌军的伤害（暴走打自己人不算）
  const team = source.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
  for (const holder of team) {
    if (!holder.alive) continue;
    for (const id of holder.general.commandSkillIds) {
      const skill = resolveSkill(ctx, id);
      const cfg = skill?.type === 'command' ? skill.healOnDamage : undefined;
      if (!cfg) continue;
      // 生效窗口：第 N 回合起（酒池肉林「第 4 回合开始」）/ 只对携带者本人的伤害（「使自身造成攻击伤害时」）
      if (cfg.startRound != null && ctx.currentRound < cfg.startRound) continue;
      if (cfg.selfOnly && source.general.id !== holder.general.id) continue;
      // ① 士气降低：全队累计上限内逐次施加（施加模板带 stack: true → 显式叠层、同源累加）
      //    官方未写「可叠加」；用户 2026-09-19 确认可叠加（9 次 → −45），故显式标注而非特判保留
      if (cfg.moraleReduce && cfg.moraleReduce > 0) {
        ctx.healOnDamageTriggers ??= new Map<string, number>();
        const key = `${holder.general.id}:${skill!.id}`;
        const used = ctx.healOnDamageTriggers.get(key) ?? 0;
        if (used < (cfg.maxTriggers ?? Number.POSITIVE_INFINITY)) {
          ctx.healOnDamageTriggers.set(key, used + 1);
          inflictStatus(
            ctx,
            target,
            { type: 'morale_boost', amount: -cfg.moraleReduce, duration: 999, stack: true },
            skill!.type,
            skill!.id,
            holder.general.id
          );
        }
      }
      // ② 攻心：仅攻击伤害（普攻 / 物理主动 / 追击 / 分兵 / 反击等 physical 路径）
      if (damageType === 'physical') {
        const rate =
          roundRate(scaledValue(cfg.healRate, cfg.growthRate ?? 0, effectiveStat(holder, 'strategy'))) / 100;
        const want = Math.round(damage * rate);
        if (want > 0) {
          const before = source.troops;
          const healed = recoverTroops(ctx, source, want);
          if (healed > 0) {
            ctx.events.push({
              type: 'heal',
              sourceId: holder.general.id,
              targetId: source.general.id,
              skillId: skill!.id,
              skillName: skill!.name,
              amount: healed,
              before,
              after: source.troops,
            });
          }
        }
      }
    }
  }
}

/**
 * 【扬砂】层数累计（伏波扬砂）：我军（含携带者）每次普攻命中后，把该次伤害的**增减伤净幅度**
 * （百分点，`buffMult(...) − 1` ×100，含兵种克制减伤）累入计数器；每满 `threshold` 扣阈值 +1 层，
 * 层数达到 `maxStacks` 后不再累计（官方「最多叠加 20 层」）。
 * 计数走 `ctx.stacksConsumeCounters`（整场累计不重置；施法者阵亡后不再累计）。
 */
export function noteTakenMagnitude(ctx: CombatContext, victim: UnitState, mods: DamageModifiers): void {
  if (!victim.alive) return;
  const sumOf = (arr: DamageModifierSource[]): number => arr.reduce((a, s) => a + s.rate, 0);
  const mult = buffMult(1 + sumOf(mods.caused), 1 + sumOf(mods.taken), sumOf(mods.reduce));
  const points = (mult - 1) * 100;
  if (!Number.isFinite(points) || points === 0) return;
  const team = victim.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
  for (const holder of team) {
    if (!holder.alive) continue;
    for (const id of holder.general.commandSkillIds) {
      const skill = resolveSkill(ctx, id);
      if (!skill || skill.type !== 'command' || !skill.takenMagnitudeTrigger) continue;
      const cfg = skill.takenMagnitudeTrigger;
      if (ctx.currentRound > cfg.endRound) continue;
      const locked = ctx.lockedCommands.find((l) => l.skill.id === skill.id && l.casterId === holder.general.id);
      if (!locked || !locked.targets.includes(victim)) continue;
      ctx.takenMagnitudeCounters ??= new Map();
      const key = `${victim.general.id}:${holder.general.id}:${skill.id}`;
      const state = ctx.takenMagnitudeCounters.get(key) ?? { acc: 0 };
      state.acc += points;
      ctx.takenMagnitudeCounters.set(key, state);
      while (state.acc >= cfg.threshold && victim.alive) {
        state.acc -= cfg.threshold;
        const morale = effectiveMorale(holder);
        const rate = moraleTriggerRate(morale, cfg.chance);
        const success = ctx.rng.chance(rate);
        ctx.events.push({
          type: 'skill_trigger',
          unitId: holder.general.id,
          skillId: skill.id,
          skillName: skill.name,
          targetId: victim.general.id,
          success,
          rate: Math.round(rate * 100),
          baseRate: Math.round(cfg.chance * 100),
          morale,
        });
        if (!success) continue;
        // 以受击者为行动者结算：恢复自身（target:'self'）、并对敌方随机单体施加降伤
        executeSkillOutputs(ctx, victim, skill, [victim], cfg.output);
      }
    }
  }
}

/**
 * 玉玺账本（僭号天子）：取受击者一侧、持有者存活的账本（我方全体受击都走这一份；持有者阵亡则不再转移）。
 */
export function healOnStacksReduceLost(ctx: CombatContext, unit: UnitState, skill: StacksReducePassive): void {
  const cfg = skill.stacksReduceHeal;
  if (!cfg) return;
  if (hasStatus(unit, 'siege')) {
    ctx.events.push({ type: 'siege_blocked', unitId: unit.general.id, skillId: skill.id });
    return;
  }
  const rate = roundRate(scaledValue(cfg.healRate, cfg.healGrowthRate, effectiveStat(unit, 'strategy')));
  const amount = calcHealAmount(unit.troops, rate);
  const before = unit.troops;
  const healed = recoverTroops(ctx, unit, amount);
  if (healed > 0) {
    ctx.events.push({
      type: 'heal',
      sourceId: unit.general.id,
      targetId: unit.general.id,
      skillId: skill.id,
      skillName: skill.name,
      amount: healed,
      before,
      after: unit.troops,
    });
  }
}

/** 百战无怯·每回合开始 / 受击后：掉 1 层并回血（0 层不掉也不回血） */
export function loseStacksReduceOnEvent(ctx: CombatContext, unit: UnitState): void {
  if (!unit.alive) return;
  for (const id of unit.general.passiveSkillIds) {
    const skill = resolveSkill(ctx, id);
    if (skill?.type !== 'passive' || !skill.stacksReduceHeal) continue;
    if (!passesCasterPosition(skill, unit)) continue;
    const lost = changeStacksReduce(ctx, unit, skill, -1);
    if (lost < 0) healOnStacksReduceLost(ctx, unit, skill);
  }
}

/** 百战无怯·造成伤害后 +1 层（封顶 maxStacks） */
export function triggerCastKindHooks(
  ctx: CombatContext,
  actor: UnitState,
  kind: 'active' | 'pursuit',
  castSkill?: Skill
): void {
  if (!actor.alive) return;
  // ① 乘间击隙
  for (const id of actor.general.commandSkillIds) {
    const skill = resolveSkill(ctx, id);
    const cfg = skill?.afterMainActiveStacks;
    if (!skill || !cfg) continue;
    if (kind !== 'active') continue;
    if (!castSkill || castSkill.id !== actor.general.mainSkillId) continue;
    /**
     * 叠层次数用**独立计数器**（`ctx.mainActiveCastCounters`，同 奋疾先登 actLayerCounters 口径），
     * 不读增伤状态的 `stacks`（用户 2026-10-19 报障）：乘间击隙是**指挥**战法，其 15% 攻击增伤
     * 会与同属指挥的增伤（始计 20% 等）判「数值取较高」而被拒；旧实现拿状态 stacks 当计数，
     * 冲突后永远读到 0 → 整场既不叠层也不出伤。现在「增伤状态尽力施加（可被冲突吃掉）」与
     * 「层照叠、满 3 层照出伤」解耦；被动 / 主动型增伤本来就不与指挥增伤冲突（冲突域按战法类型划分）。
     */
    ctx.mainActiveCastCounters ??= new Map();
    const key = `${actor.general.id}:${skill.id}`;
    const casts = (ctx.mainActiveCastCounters.get(key) ?? 0) + 1;
    // 本次发动对应的增伤层：同源叠层（可能因指挥增伤冲突被判定不生效，不影响计数）
    inflictStatus(ctx, actor, cfg.status, skill.type, skill.id, actor.general.id);
    if (casts >= cfg.maxStacks) {
      // 满层：先按当前增伤打出一次群体攻击（目标由段内 targetMode 重选），随后清空增伤与计数
      // 战报可见性（用户 2026-10-20 报障 3）：满层这一次是真实「发动」，必须打出 skill_cast，
      // 否则详细战报里只有一串无归属的伤害行，翻不到「乘间击隙满 3 层发动一次攻击」这一步。
      ctx.events.push({
        type: 'skill_cast',
        unitId: actor.general.id,
        skillId: skill.id,
        skillName: skill.name,
      });
      executeSkillOutputs(ctx, actor, skill, [actor], cfg.triggerOutput);
      actor.statuses = actor.statuses.filter(
        (s) => !(s.type === 'damage_boost' && s.sourceSkillId === skill.id)
      );
      ctx.events.push({ type: 'status_expired', unitId: actor.general.id, statusType: 'damage_boost' });
      ctx.mainActiveCastCounters.set(key, 0);
      continue;
    }
    ctx.mainActiveCastCounters.set(key, casts);
  }
  // ② 勠力同心（大营发动 → 前锋/中军叠层）+ 胜兵求战（任意友军主动 → 自身叠层）
  const allies = actor.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
  for (const holder of allies) {
    if (!holder.alive) continue;
    for (const id of holder.general.commandSkillIds) {
      const skill = resolveSkill(ctx, id);
      if (!skill) continue;
      const cfg = skill.dapingCastBuff;
      if (cfg && cfg.actorPositions.includes(actor.general.position)) {
        for (const t of allies) {
          if (!t.alive || !cfg.targetPositions.includes(t.general.position)) continue;
          inflictStatus(ctx, t, cfg.status, skill.type, skill.id, holder.general.id);
        }
      }
      if (kind === 'active' && skill.allyActiveCastStack) {
        inflictStatus(ctx, holder, skill.allyActiveCastStack.status, skill.type, skill.id, holder.general.id);
      }
      const allyCast = skill.type === 'command' ? skill.afterAllyCast : undefined;
      if (allyCast && allyCast.kinds.includes(kind)) {
        if (allyCast.startRound == null || ctx.currentRound >= allyCast.startRound) {
          executeSkillOutputs(ctx, holder, skill, [actor], allyCast.output);
        }
      }
    }
  }
}

/**
 * 「敌军行动后」监听（卞夫人【俭仪蹈和】`afterEnemyAct`）：
 * 施法者**锁定的敌军**每成功发动主动战法 / 打出普通攻击后，由存活施法者按 `chance` 判定一次
 * （走士气修正），命中则使**该敌军自身**随机陷入 `statuses` 中的 1 种。
 * 与 `afterAllyCast` 方向相反：监听者位于发动者的**敌方**阵容。
 */
export function triggerAfterEnemyActWatch(ctx: CombatContext, actor: UnitState, kind: 'active' | 'basic'): void {
  const opposing = actor.side === 'my' ? ctx.enemyTeam : ctx.myTeam;
  for (const holder of opposing) {
    if (!holder.alive) continue;
    for (const id of holder.general.commandSkillIds) {
      const skill = resolveSkill(ctx, id);
      const cfg = skill?.type === 'command' ? skill.afterEnemyAct : undefined;
      if (!skill || !cfg) continue;
      if (!cfg.kinds.includes(kind)) continue;
      if (cfg.startRound != null && ctx.currentRound < cfg.startRound) continue;
      if (cfg.endRound != null && ctx.currentRound > cfg.endRound) continue;
      // 只监听本战法锁定的目标（一类指挥准备阶段登记的 targets；无登记时不做限制）
      const locked = ctx.lockedCommands.find((l) => l.skill.id === skill.id && l.casterId === holder.general.id);
      if (locked && !locked.targets.includes(actor)) continue;
      const morale = effectiveMorale(holder);
      const rate = moraleTriggerRate(morale, cfg.chance);
      const success = ctx.rng.chance(rate);
      ctx.events.push({
        type: 'skill_trigger',
        unitId: holder.general.id,
        skillId: skill.id,
        skillName: skill.name,
        success,
        rate: Math.round(rate * 100),
        baseRate: Math.round(cfg.chance * 100),
        morale,
        targetId: actor.general.id,
      });
      if (!success) continue;
      const pick = cfg.statuses[ctx.rng.int(cfg.statuses.length)];
      inflictStatus(ctx, actor, pick, skill.type, skill.id, holder.general.id);
      if (!actor.alive) return;
    }
  }
}

/**
 * 一类指挥整段发动率（百家靖边·镇静）。一次判定，命中后本次锁定目标全部结算。
 * @param ctx 战斗上下文
 * @param unit 携带者
 * @param skill 指挥战法
 * @param base 基础发动率 0~1
 */
export function triggerDealPunish(ctx: CombatContext, source: UnitState): void {
  const marks = ctx.dealPunishMarks?.filter((m) => m.holderId === source.general.id) ?? [];
  if (marks.length === 0 || !source.alive) return;
  ctx.dealPunishMarks = ctx.dealPunishMarks!.filter((m) => m.holderId !== source.general.id);
  for (const m of marks) {
    if (!source.alive) break;
    const caster = castUnit(ctx, m.casterId);
    const skill = resolveSkill(ctx, m.skillId);
    if (!caster || !caster.alive || !skill) continue;
    const hit: DamageHitContext = { damageSource: 'skill', damageType: 'strategy', skillType: skill.type, skillId: skill.id };
    const { causedMult, takenMult } = damageBoosts(ctx, caster, source, hit);
    const reduce = sumReduce(ctx, source, hit, caster) + troopCounterReduceOf(caster, source);
    const { damage, breakdown } = calcDamage(
      {
        damageType: 'strategy',
        rate: m.rate,
        attackerAttack: effectiveStat(caster, 'attack'),
        attackerStrategy: effectiveStat(caster, 'strategy'),
        attackerTroops: caster.troops,
        targetDefense: effectiveStat(source, 'defense'),
        targetStrategy: effectiveStat(source, 'strategy'),
        mult: buffMult(causedMult, takenMult, reduce),
      },
      ctx.rng
    );
    const capped = applyTroopCap(damage, source.troops);
    const dpMods = collectDamageModifiers(ctx, caster, source, true, hit);
    ctx.events.push({
      type: 'damage',
      sourceId: caster.general.id,
      targetId: source.general.id,
      skillId: skill.id,
      skillName: skill.name,
      damageType: 'strategy',
      damage: capped,
      breakdown,
      modifiers: dpMods,
    });
    applyDamage(ctx, source, capped, caster, 'strategy', 'skill', dpMods, { skillType: skill.type });
  }
}

/**
 * 「每回合自身首次造成伤害后」钩子（以直报怨）：按「回合 × 战法 × 施法者」去重，
 * 命中则对**本次伤害目标**执行 output（每次实际扣兵 > 0 计一次）。
 */
export function triggerDealFirstPerRound(ctx: CombatContext, source: UnitState, target: UnitState): void {
  if (!source.alive || !target.alive) return;
  for (const id of [...source.general.commandSkillIds, ...source.general.passiveSkillIds]) {
    const skill = resolveSkill(ctx, id);
    if (!skill?.dealFirstPerRound) continue;
    if (!passesCasterPosition(skill, source)) continue;
    ctx.dealFirstKeys ??= new Set();
    const key = `${ctx.currentRound}:${skill.id}:${source.general.id}`;
    if (ctx.dealFirstKeys.has(key)) continue;
    ctx.dealFirstKeys.add(key);
    executeSkillOutputs(ctx, source, skill, [target], skill.dealFirstPerRound.output);
  }
}

/**
 * 直调 `inflictStatus` 路径的 status 也要按属性缩放。
 *
 * `executeSkillOutputs` 会在结算前统一做缩放；但少数机制（如 `allyDealStack`）直接把
 * status 定义交给 `inflictStatus`，绕过了那条通道 ⇒ 带 `growthRate` 的段不会生效。
 * 这里补上同一套口径：
 *   - rate 走 `roundRate(scaledValue(rate * 100, growthRate, attr)) / 100`（与 executeSkillOutputs
 *     的小数 rate 分支同口径；百分比数值口径的段由调用方保证量纲）
 *   - 点数类 amount → 四舍五入（同 executeSkillOutputs 的 attr 分支）
 * 缩放标记沿用既有约定：必须显式给 `strategyScaled` / `attackScaled` / … 之一才缩放。
 */
export function triggerAllyDealStack(ctx: CombatContext, source: UnitState, damageType?: DamageType): void {
  if (!source.alive) return;
  // 键 = `战法:轨序`：同一战法的多条轨各自独立判定，但同一条轨在载体身上的多份状态只算一次
  const seen = new Set<string>();
  for (const s of [...source.statuses]) {
    const skill = resolveSkill(ctx, s.sourceSkillId);
    const raw = skill?.allyDealStack;
    if (!skill || !raw) continue;
    const cfgs = Array.isArray(raw) ? raw : [raw];
    const casterId = 'sourceUnitId' in s ? s.sourceUnitId : undefined;
    for (const [idx, cfg] of cfgs.entries()) {
      // 只认该条轨的跟踪状态（type + direction + damageType）；战法在两侧各挂一套状态时不串轨
      if (!isDealStackTrack(s, cfg.initialStatus ?? cfg.status)) continue;
      const key = `${skill.id}#${idx}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (cfg.damageType && cfg.damageType !== damageType) continue;
      // 窗口 / 士气门槛（悬权而动「战斗前 2 回合」「士气低于 160 时」）
      if (cfg.endRound != null && ctx.currentRound > cfg.endRound) continue;
      if (cfg.requireMoraleBelow != null && effectiveMorale(source) >= cfg.requireMoraleBelow) continue;
      if (cfg.rate != null) {
        // 按几率叠层（反间 / 知己知彼）：走**原施法者**士气修正，逐次发 skill_trigger
        const caster = casterId ? castUnit(ctx, casterId) : undefined;
        const morale = caster ? effectiveMorale(caster) : 100;
        const rate = moraleTriggerRate(morale, cfg.rate);
        const success = ctx.rng.chance(rate);
        ctx.events.push({
          type: 'skill_trigger',
          unitId: casterId ?? source.general.id,
          targetId: source.general.id,
          skillId: skill.id,
          skillName: skill.name,
          success,
          rate: Math.round(rate * 100),
          baseRate: Math.round(cfg.rate * 100),
          morale,
        });
        if (!success) continue;
      }
      // 直调路径补缩放：施法者取原施加者（sourceUnitId），取不到时退回携带者
      const scaleOwner = casterId ? castUnit(ctx, casterId) : undefined;
      inflictStatus(ctx, source, scaleDirectStatus(cfg.status, scaleOwner ?? source), skill.type, skill.id, casterId);
      if (!source.alive) return;
    }
  }
}

/**
 * 「试图发动追击战法时」钩子（势无虚动 / 众谋不懈）：按携带者（被动 + 指挥）逐个执行 `output`，
 * 目标池缺省 = 本次追击的攻击目标（段内 `target:'self'` 可落回自身）。
 */
export function triggerTroopThresholdBuff(ctx: CombatContext, target: UnitState): void {
  if (!target.alive) return;
  for (const id of target.general.passiveSkillIds) {
    const skill = resolveSkill(ctx, id);
    if (skill?.type !== 'passive' || !skill.troopThresholdBuff) continue;
    if (!passesCasterPosition(skill, target)) continue;
    const cfg = skill.troopThresholdBuff;
    const pct = (target.troops / target.general.maxTroops) * 100;
    ctx.troopThresholdKeys ??= new Set();
    let fired = false;
    for (const t of cfg.thresholds) {
      if (!(pct < t)) continue;
      const key = `${skill.id}:${target.general.id}:${t}`;
      if (ctx.troopThresholdKeys.has(key)) continue;
      ctx.troopThresholdKeys.add(key);
      fired = true;
    }
    if (!fired) continue;
    // 同源发动率提升已在身上 → 该**段**不再重复施加（甚陷不惧「多档同时跨越只算一次」）；
    // 其余段照常结算（登锋陷阵：每档都要新增 1 层规避，只挡 trigger_boost 段）。
    const hasSameBoost = target.statuses.some((s) => s.type === 'trigger_boost' && s.sourceSkillId === skill.id);
    const output = hasSameBoost
      ? cfg.output.filter(
          (o) => !(o.kind === 'inflict_status' && !Array.isArray(o.status) && o.status.type === 'trigger_boost')
        )
      : cfg.output;
    if (output.length === 0) continue;
    executeSkillOutputs(ctx, target, skill, [target], output);
  }
}

/**
 * 一类指挥·每回合开始前按几率判定（锦车持节）：命中执行 `roundStartChance.output`（段级可重选目标），
 * 登记本回合已触发（`ctx.roundStartChanceFired`，供回合末 `roundEndOutput` 结算）；未命中不发任何状态。
 * 由 combat.ts 回合开始时调用（`triggerImperialDecrees` 之后、单位行动之前）。
 */
export function triggerAllyTroopThreshold(ctx: CombatContext, watched: UnitState): void {
  if (!watched.alive) return;
  const mates = watched.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
  for (const holder of mates) {
    if (!holder.alive) continue;
    for (const id of holder.general.commandSkillIds) {
      const skill = resolveSkill(ctx, id);
      const cfg = skill?.type === 'command' ? skill.allyTroopThreshold : undefined;
      if (!skill || !cfg) continue;
      if (cfg.watchPosition !== watched.general.position) continue;
      if (cfg.casterPositions && !cfg.casterPositions.includes(holder.general.position)) continue;
      if (!passesCasterPosition(skill, holder)) continue;
      const pct = (watched.troops / watched.general.maxTroops) * 100;
      ctx.allyTroopThresholdKeys ??= new Set();
      let fired = false;
      for (const t of cfg.thresholds) {
        if (!(pct < t)) continue;
        const key = `${skill.id}:${holder.general.id}:${t}`;
        if (ctx.allyTroopThresholdKeys.has(key)) continue;
        ctx.allyTroopThresholdKeys.add(key);
        fired = true;
      }
      if (!fired) continue;
      ctx.events.push({
        type: 'status_changed',
        unitId: holder.general.id,
        statusType: 'cover',
        detail: `【${skill.name}】${watched.general.position}兵力首次跌破阈值 → 援护友军并降低自身受到的伤害`,
      });
      executeSkillOutputs(ctx, holder, skill, [holder], cfg.output);
    }
  }
}

/**
 * 被动「每回合自身行动时恢复 N 次」（胜敌益强）：按当前回合取 `tiers` 中 `startRound ≤ 回合` 的最后一项，
 * 逐次按恢复公式结算（围困拦截；恢复率受防御缩放，未确认成长率时按基值）。
 */
export function executeSkillOutputs(
  ctx: CombatContext,
  caster: UnitState,
  skill: Skill,
  targets: UnitState[],
  outputs?: SkillOutput[],
  /** 重复施加奖励防自递归（诸葛锦囊：追加结算 repeatBonus.output 时置 true） */
  skipRepeat = false,
  /**
   * 结算属性来源（监听类通例）：友军行动触发的战法（ally_act / ally_before_active），
   * 伤害按**触发者**的谋略/攻击/兵力与增减伤结算，而战报归属（unitId）仍是战法携带者。
   * 缺省 = caster（既有调用全部零回归）；after_first_active / afterActive 的触发者本就是携带者，无需传。
   * 注意：skipRepeat 占第 6 位，本参数为第 7 位——监听类调用点须写 `..., false, actor`。
   */
  statSource?: UnitState
): void {
  // 象兵「野性」：指挥战法产生的任何效果都对它无效（敌我双方一视同仁）。
  // 注意：targets 允许为空数组（监听类战法自行选目标，如七步释嫌），故这里**不能**因空数组提前 return。
  if (skill.type === 'command' && targets.length > 0) targets = filterCommandTargets(targets, skill.type);
  // 重复施加奖励（诸葛锦囊「若发动时目标已有诸葛锦囊效果，则额外恢复目标一定兵力」）：
  // 发动时逐目标判定——目标身上已带本战法施加的状态则追加结算 repeatBonus.output。
  // skipRepeat 防自递归；在入口处按「每次发动」结算一次，不随 output 段数重复。
  if (!skipRepeat && skill.repeatBonus && skill.repeatBonus.output.length > 0) {
    for (const t of targets) {
      if (!t.alive) continue;
      if (!t.statuses.some((st) => st.sourceSkillId === skill.id)) continue;
      executeSkillOutputs(ctx, caster, skill, [t], skill.repeatBonus.output, true);
    }
  }
  const list = outputs ?? skill.output;
  // 象兵「野性」：指挥战法产生的**任何**效果对它无效（含我方指挥增益、含选目标阶段未过滤干净的旁路）。
  // 放在输出遍历前统一过滤一次，覆盖 inflict_status / heal / grant_* / 伤害段等所有 kind。
  if (skill.type === 'command' && targets.length > 0) {
    targets = targets.filter((t) => {
      if (!elephantImmuneToCommand(skill.type, t)) return true;
      ctx.events.push({ type: 'command_immune_blocked', unitId: t.general.id, skillId: skill.id });
      return false;
    });
  }
  // 战法链（连环计）：仅最外层发动执行（nested 调用都带显式 outputs，故不会递归触发）
  if (!outputs) runChainSkills(ctx, caster, skill, targets);
  // 随机战法组（河内世泽）：同样仅最外层执行
  if (!outputs) runChainSkillPickGroups(ctx, caster, skill);
  // 延迟到后续回合开始的 output（当阳桥 / 正始之变）：仅最外层登记
  if (!outputs) scheduleDelayedRoundOutputs(ctx, caster, skill);
  // 随机复制发动（奇门遁甲）：同样仅最外层执行；显式 outputs 传入被复制战法 → 其自身 chain/copy 不递归
  if (!outputs) runCopyRandomActive(ctx, caster, skill, targets);
  // 奇正之势：登记「攻击最高友军首次试图发动主动战法时」待发标记（仅最外层发动）
  if (!outputs) registerAllyActiveAttemptMark(ctx, caster, skill);
  /** 属性/兵力/增减伤的读取来源；缺省与施法者同体（旧口径） */
  const statU = statSource ?? caster;
  /** 上两段伤害输出的实际目标，供 onlyIfOverlapPrevious（怀德畏威重合混乱）取交集 */
  let prevDamageTargetIds: string[] = [];
  let lastDamageTargetIds: string[] = [];
  const rememberDamageTargets = (ids: string[]) => {
    prevDamageTargetIds = lastDamageTargetIds;
    lastDamageTargetIds = ids;
  };
  for (const out of list) {
    // 策略伤害的「多次发动」（千机谋变「对敌军单体发动 4~6 次策略攻击，每次攻击目标独立判定」）：
    // 物理伤害在下方主循环内自带 hitI 循环；策略伤害走**独立目标循环**、外层没有 repeats，
    // 故在此按次递归结算（skipRepeat=true 防自递归），每次按段级 targetMode 独立重选目标。
    if (out.kind === 'strategy_damage' && out.repeats != null) {
      const times = Array.isArray(out.repeats)
        ? ctx.rng.intInclusive(out.repeats[0], out.repeats[1])
        : out.repeats;
      const enemies = caster.side === 'my' ? ctx.enemyTeam : ctx.myTeam;
      const single = { ...out, repeats: undefined } as SkillOutput;
      for (let i = 0; i < times; i++) {
        const tgt = out.targetMode
          ? skillTargets(ctx, caster, rampageAwarePool(ctx, caster, enemies), skill.range, out.targetMode, (out as { groupCount?: number }).groupCount)
          : targets;
        if (tgt.length === 0) break;
        executeSkillOutputs(ctx, caster, skill, tgt, [single], true, statSource);
      }
      continue;
    }
    if (out.kind === 'physical_damage') {
      if (out.startRound != null && ctx.currentRound < out.startRound) continue;
      if (out.endRound != null && ctx.currentRound > out.endRound) continue;
    }
    if (out.kind === 'conditional') {
      // 典藏战法【追加】段：条件命中才把 outputs 当作本战法输出继续结算（同一 targets / statSource）。
      // skipRepeat=true：外层已按「每次发动」结算过 repeatBonus，内层不再重复。
      if (outputConditionMatches(ctx, caster, out.require, out.unless)) {
        executeSkillOutputs(ctx, caster, skill, targets, out.outputs, true, statSource);
      }
      continue;
    }
    if (out.kind === 'random_pick') {
      const picked = ctx.rng.pickN(out.options, out.count);
      executeSkillOutputs(ctx, caster, skill, targets, picked.flat());
      continue;
    }
    if (out.kind === 'combo_tag') {
      // 子战法段（光武中兴）：按子战法自己的距离/目标数选池 → 结算其效果 → 计入本回合集合；
      // 集齐 `roundCombo.keys` 后结算奖励段并清空集合。
      let subTargets = targets;
      if (out.targetSide) {
        const foes = (caster.side === 'my' ? ctx.enemyTeam : ctx.myTeam).filter((u) => u.alive);
        const friends = (caster.side === 'my' ? ctx.myTeam : ctx.enemyTeam).filter((u) => u.alive);
        const base = out.targetSide === 'enemy' ? foes : out.targetSide === 'ally' ? friends : [caster];
        subTargets = skillTargets(
          ctx,
          caster,
          base,
          skill.range,
          out.targetMode ?? 'random_single',
          out.groupCount
        );
      }
      // 子战法名标注：本段结算期间产生的伤害 / 状态事件统统打上 `subSkill`，
      // 战报才能区分落雷 / 落石 / 绝水遏敌（否则三者在战报里都显示成「光武中兴」）。
      const evStart = ctx.events.length;
      executeSkillOutputs(ctx, caster, skill, subTargets, out.outputs);
      if (out.label) {
        for (let i = evStart; i < ctx.events.length; i++) {
          const ev = ctx.events[i] as { type: string; skillId?: string; subSkill?: string; detail?: string };
          if (ev.subSkill) continue;
          if (ev.type === 'damage' && ev.skillId !== skill.id) continue;
          if (ev.type !== 'damage' && ev.type !== 'status_inflicted') continue;
          ev.subSkill = out.label;
          // 状态文案里把「光武中兴」换成「光武中兴·落石」，文本战报与网页战报同款可读
          if (ev.type === 'status_inflicted' && typeof ev.detail === 'string') {
            ev.detail = ev.detail.split(`【${skill.name}】`).join(`【${skill.name}·${out.label}】`);
          }
        }
      }
      const combo = skill.roundCombo;
      if (!combo || combo.keys.length === 0) continue;
      ctx.roundComboKeys ??= new Map();
      const comboKey = `${caster.general.id}:${skill.id}`;
      let state = ctx.roundComboKeys.get(comboKey);
      if (!state || state.round !== ctx.currentRound) {
        state = { round: ctx.currentRound, keys: new Set<string>() };
        ctx.roundComboKeys.set(comboKey, state);
      }
      state.keys.add(out.key);
      if (!combo.keys.every((k) => state.keys.has(k))) continue;
      // 集齐：结算奖励段（敌军全体士气降低），清空本回合集合以便下回合重新累计
      ctx.roundComboKeys.delete(comboKey);
      const foes = (caster.side === 'my' ? ctx.enemyTeam : ctx.myTeam).filter((u) => u.alive);
      ctx.events.push({
        type: 'skill_trigger',
        unitId: caster.general.id,
        skillId: skill.id,
        skillName: skill.name,
        success: true,
        rate: 100,
        baseRate: 100,
        morale: effectiveMorale(caster),
      });
      executeSkillOutputs(ctx, caster, skill, foes, combo.outputs, true);
      continue;
    }
    if (out.kind === 'chance_group') {
      const morale = effectiveMorale(caster);
      // 按造成伤害次数递增发动率（霸王渡江：40% + 3%/层，最多 5 层）
      const boostCfg = skill.chanceBoostPerDamage;
      const stacks = boostCfg
        ? Math.min(boostCfg.maxStacks, ctx.skillDamageCounters?.get(`${caster.general.id}:${skill.id}`) ?? 0)
        : 0;
      const baseChance = boostCfg ? out.chance + boostCfg.increment * stacks : out.chance;
      const rate = moraleTriggerRate(morale, Math.min(1, baseChance));
      const success = ctx.rng.chance(rate);
      ctx.events.push({
        type: 'skill_trigger',
        unitId: caster.general.id,
        skillId: skill.id,
        skillName: skill.name,
        success,
        rate: Math.round(rate * 100),
        baseRate: Math.round(Math.min(1, baseChance) * 100),
        morale,
      });
      if (success) executeSkillOutputs(ctx, caster, skill, targets, out.outputs);
      continue;
    }
    // 独立发动率（被动/主动/追击/指挥；击势 65%、举抑臧否 60%、望风而降 50%、乘胜追击首次连锁 60%、
    // 指挥 roundStartRepeat chance）：士气修正后判定，失败则跳过该段
    // before_active 指挥（运筹决胜）已在 triggerBeforeActiveCommands 逐段判定，此处不再重复
    // recipient 代打改在每人上 roll，不走整段一次判定（先声夺人等非代打仍走此处）
    // 输出未显式给 chance 时，可退回战法级「随回合递增几率」（将门有将：30% 起、每回合 +10%、封顶 100%）
    const explicitChance = 'chance' in out && out.chance != null ? out.chance : null;
    // 段级「随回合递增/递减几率」覆盖（统军畏慎：两段各自 80%−10%/回合 与 30%+10%/回合）；
    // 缺省退回战法级 roundRampingChance（将门有将）。下限 0、上限 100%（递减段到 0 后恒不发动）。
    const segRamp = 'roundRampingChance' in out ? out.roundRampingChance : undefined;
    const rampCfg = segRamp ?? skill.roundRampingChance;
    const outChance =
      explicitChance ??
      (rampCfg ? Math.max(0, Math.min(1, rampCfg.base + rampCfg.increment * (ctx.currentRound - 1))) : null);
    if (
      (skill.type === 'passive' ||
        skill.type === 'active' ||
        skill.type === 'pursuit' ||
        (skill.type === 'command' && skill.roundTrigger !== 'before_active')) &&
      outChance != null &&
      !(out.kind === 'physical_damage' && out.attacker === 'recipient')
    ) {
      const morale = effectiveMorale(caster);
      const rate = moraleTriggerRate(morale, outChance);
      const success = ctx.rng.chance(rate);
      ctx.events.push({
        type: 'skill_trigger',
        unitId: caster.general.id,
        skillId: skill.id,
        skillName: skill.name,
        success,
        rate: Math.round(rate * 100),
        baseRate: Math.round(outChance * 100),
        morale,
      });
      if (!success) continue;
    }
    // 单输出目标池：target:'self' → 施法者；targetMode 覆盖 → 按战法距离重新选敌/友军目标
    const enemies = caster.side === 'my' ? ctx.enemyTeam : ctx.myTeam;
    const allies = caster.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
    const outTarget = out.kind === 'positional_physical_damage' || out.kind === 'morale_branch' || out.kind === 'detonate_sorcery_marks' || out.kind === 'grant_cover' || out.kind === 'mark_deal_punish' || out.kind === 'mark_position_snipe' || out.kind === 'schedule_strike' ? undefined : out.target;
    const outMode =
      out.kind === 'physical_damage' || out.kind === 'strategy_damage' ? out.targetMode : undefined;
    const outIgnoreRange =
      (out.kind === 'physical_damage' || out.kind === 'strategy_damage') && 'ignoreRange' in out && out.ignoreRange;
    const outExplicitRange =
      (out.kind === 'physical_damage' || out.kind === 'strategy_damage') && 'range' in out && out.range != null
        ? out.range
        : undefined;
    const outRange = outIgnoreRange ? Number.POSITIVE_INFINITY : (outExplicitRange ?? skill.range);
    // 属性吸取（黄天余音）/ 分流治疗（合流、三军之众、利兵谋胜）/ 段级阵营伤害（自擅江表：友军段 + 敌军段）：
    // inflict_status / heal / physical_damage / strategy_damage 可带 targetSide/targetMode 单输出目标池覆盖
    const isDamageOut = out.kind === 'physical_damage' || out.kind === 'strategy_damage';
    const outSide =
      out.kind === 'inflict_status' || out.kind === 'heal' || out.kind === 'mark_position_snipe' || isDamageOut
        ? out.targetSide
        : undefined;
    const outSideMode =
      out.kind === 'inflict_status' || out.kind === 'heal' || out.kind === 'mark_position_snipe'
        ? out.targetMode
        : undefined;
    // 伤害段的「段级阵营」用伤害段自己的 range/targetMode（outRange / outMode）
    const sideRange = isDamageOut ? outRange : skill.range;
    const sideMode = outSideMode ?? (isDamageOut ? outMode : undefined) ?? 'random_single';
    const allyPool =
      (out.kind === 'heal' || out.kind === 'inflict_status') && out.excludeSelf
        ? allies.filter((u) => u.general.id !== caster.general.id)
        : allies;
    // 性别预过滤（美人计「随机使敌军单体**男武将**…」/ 辞后定朝）：
    // 必须在**随机选人之前**剔除，否则会先随机到不符性别者、再被过滤掉而整段落空
    const genderPre =
      out.kind === 'inflict_status' && out.requireGender
        ? (u: UnitState) => u.general.gender === out.requireGender
        : undefined;
    const enemyPickPool = genderPre ? enemies.filter(genderPre) : enemies;
    const allyPickPool = genderPre ? allyPool.filter(genderPre) : allyPool;
    // 暴走：**任何**目标池（敌方段 / 友军段 / 默认段）都并入敌我全体（不含自己）——
    // 用户 2026-10-18 二次口径：治疗、增益、二类指挥一经暴走同样敌我不分。
    const rampageMixedPool = hasStatus(caster, 'rampage') ? mixedPool(ctx, caster) : undefined;
    const rampagePickPool =
      rampageMixedPool && genderPre ? rampageMixedPool.filter(genderPre) : rampageMixedPool;
    let pool =
      outTarget === 'self'
        ? [caster]
        : outSide === 'self'
          ? [caster]
          : outSide === 'enemy'
            ? skillTargets(
                ctx,
                caster,
                rampagePickPool ?? enemyPickPool,
                sideRange,
                sideMode,
                'groupCount' in out ? out.groupCount : undefined
              )
            : outSide === 'ally'
              ? skillTargets(
                  ctx,
                  caster,
                  rampagePickPool ?? allyPickPool,
                  sideRange,
                  sideMode,
                  'groupCount' in out ? out.groupCount : undefined
                )
              : outMode
                ? skillTargets(ctx, caster, rampageMixedPool ?? enemies, outRange, outMode, 'groupCount' in out ? out.groupCount : undefined)
                : targets;
    // 伤害段选敌覆盖（兼弱攻昧：有效距离内生效防御/谋略最低者；四世三公走代打路径自理）
    // 注：代打路径（attacker:'recipient'）稍后会把自己的池重置为战法目标，不受此处影响。
    if ((out.kind === 'physical_damage' || out.kind === 'strategy_damage') && out.targetPick) {
      pool = pickEnemyByDamageTargetPick(ctx, caster, enemies, outRange, out.targetPick);
    }
    // 站位定向伤害段（万军取首「对敌方大营」）：直接锁定该站位的存活敌军，不按 targetMode 重选
    if ((out.kind === 'physical_damage' || out.kind === 'strategy_damage') && out.positions && out.positions.length > 0) {
      pool = enemies.filter((u) => u.alive && out.positions!.includes(u.general.position) && !elephantImmuneToCommand(skill.type, u));
    }
    // 恢复段选人覆盖（知人待士「我军兵力最低单体恢复一定兵力」）：按**当前兵力**取最低的存活友军
    // （含施法者自身；与 inflict_status.targetPick 的池无关，直接锁定 1 人）
    if (out.kind === 'heal' && out.targetPick === 'lowest_troops_ally') {
      const alive = (rampagePickPool ?? allyPickPool).filter((u) => u.alive);
      pool = alive.length ? [alive.reduce((best, u) => (u.troops < best.troops ? u : best))] : [];
    }
    // 兵力阈值条件（段级 troopRatio）：不满足的目标从本段目标池剔除
    // （巧音唤蝶「兵力低于初始 50% 时恢复 82%」/ 持玺兴兵「兵力低于初始 50% 才恢复」）
    if ('troopRatio' in out && out.troopRatio) {
      const cond = out.troopRatio;
      pool = pool.filter((t) => troopRatioMatches(t, cond));
    }
    // 「谋略低于自身」的目标过滤（潜谋远计：对谋略低于自身的敌军全体）——按生效谋略逐目标比较
    if (out.kind === 'strategy_damage' && out.requireTargetStrategyBelowSelf) {
      const selfStrategy = effectiveStat(caster, 'strategy');
      pool = pool.filter((t) => effectiveStat(t, 'strategy') < selfStrategy);
    }
    // 性别过滤（辞后定朝：男性 / 女性武将各自一段）——无性别数据的单位不匹配任何一段
    if (out.kind === 'inflict_status' && out.requireGender) {
      pool = pool.filter((u) => u.general.gender === out.requireGender);
    }
    // 「谋略低于自身」的目标过滤（状态段版：西施·绮阁飘香「当该武将谋略属性低于自身时，
    // 令其下一次造成的攻击或策略伤害大幅度降低」）——与 damage 段同口径
    if (out.kind === 'inflict_status' && out.requireTargetStrategyBelowSelf) {
      const selfStrategy = effectiveStat(caster, 'strategy');
      pool = pool.filter((t) => effectiveStat(t, 'strategy') < selfStrategy);
    }
    // 站位过滤（美人计：仅大营获得「造成的所有伤害提升 14%」）
    if (out.kind === 'inflict_status' && out.requirePositions) {
      pool = pool.filter((u) => out.requirePositions!.includes(u.general.position));
    }
    // 逐目标状态门槛（九变之利：控制分支 / 持续性伤害分支 / 否则分支）——
    // 三条段各自过滤同一批锁定目标，于是每个目标只会吃到与其当前状态相符的那一条
    if (out.kind === 'inflict_status' && out.requireTargetStatuses && out.requireTargetStatuses.length > 0) {
      const need = out.requireTargetStatuses;
      pool = pool.filter((u) => u.statuses.some((st) => need.includes(st.type)));
    }
    if (out.kind === 'inflict_status' && out.unlessTargetStatuses && out.unlessTargetStatuses.length > 0) {
      const ban = out.unlessTargetStatuses;
      pool = pool.filter((u) => !u.statuses.some((st) => ban.includes(st.type)));
    }
    // 阵营过滤（合纵连横「对非自身阵营的武将普通攻击后…使目标陷入围困」）：同阵营目标不结算本段。
    // 「自身」取**实际行动者**（监听类调用传 statSource = 触发者，缺省与 caster 同体）
    if (out.kind === 'inflict_status' && out.targetFactionNotSelf) {
      pool = pool.filter((u) => u.general.faction !== statU.general.faction);
    }
    // 怀德畏威：混乱只打「友军随机单体攻击 ∩ 自身群体策略」重合目标，不再按战法整体目标重选
    if (out.kind === 'inflict_status' && out.onlyIfOverlapPrevious) {
      const overlap = new Set(lastDamageTargetIds.filter((id) => prevDamageTargetIds.includes(id)));
      pool = ctx.myTeam.concat(ctx.enemyTeam).filter((u) => u.alive && overlap.has(u.general.id));
    }
    // 地公将军：整段开关——上一段伤害的命中目标中存在妖术（sorcery）/ 妖术诅咒（curse）才结算本段
    if (
      out.kind === 'inflict_status' &&
      out.requireAnyPrevDamageTargetStatus &&
      out.requireAnyPrevDamageTargetStatus.length > 0
    ) {
      const prevTargets = ctx.myTeam
        .concat(ctx.enemyTeam)
        .filter((u) => u.alive && lastDamageTargetIds.includes(u.general.id));
      const hit = prevTargets.some((u) =>
        u.statuses.some((st) => out.requireAnyPrevDamageTargetStatus!.includes(st.type))
      );
      if (!hit) continue;
    }
    // 状态段的目标选取覆盖（缚父临危 / 举抑臧否）：
    // ① 按武将名匹配「吕布」等；② 我军某属性最高单体（含施法者自身）；③ 敌军某属性最低单体（无视距离）
    // 定军山：受标者 = 我军攻击属性最高单体（含施法者自身）
    if (out.kind === 'mark_position_snipe' && out.targetPick === 'highest_attack_ally') {
      const best = highestStatAlly(allies, 'attack');
      pool = best ? [best] : [];
    }
    if (out.kind === 'inflict_status' && out.targetPick) {
      const pick = out.targetPick;
      if (pick === 'ally_named') {
        pool = allies.filter((u) => u.alive && u.general.name === out.targetPickName);
      } else if (pick === 'highest_attack_ally') {
        const best = highestStatAlly(allies, 'attack'); // 含施法者自身（「自身及友军攻击属性最高的单体」）
        pool = best ? [best] : [];
      } else if (pick === 'highest_troops_enemy') {
        // 始计「敌方兵力最多单体」：按**当前兵力**比较，无视距离
        const alive = enemies.filter((u) => u.alive);
        pool = alive.length ? [alive.reduce((best, u) => (u.troops > best.troops ? u : best))] : [];
      } else if (pick === 'lowest_troops_ally') {
        // 磐阵善守「我军兵力最低的武将」：按**当前兵力**比较，含施法者自身（heal 同款口径）
        const alive = allies.filter((u) => u.alive);
        pool = alive.length ? [alive.reduce((low, u) => (u.troops < low.troops ? u : low))] : [];
      } else if (pick === 'highest_morale_ally') {
        // 悬权而动「友军士气最高单体」：按**当前生效士气**比较，含施法者自身（仓库 ally 池口径，推定）
        const alive = allies.filter((u) => u.alive);
        pool = alive.length
          ? [alive.reduce((best, u) => (effectiveMorale(u) > effectiveMorale(best) ? u : best))]
          : [];
      } else {
        const [, mode, stat, side] = /^(highest|lowest)_(attack|defense|strategy)_(ally|enemy)$/.exec(pick) ?? [];
        if (mode && stat && side) {
          pool = pickStatUnit(
            (side === 'ally' ? allies : enemies).filter((u) => u.alive),
            stat as 'attack' | 'defense' | 'strategy',
            mode === 'highest' ? 'highest' : 'lowest'
          );
        }
      }
    }
    // 攻击距离外（雪奋短兵）：池 = 存活敌军中距离 > 施法者当前攻击距离者，覆盖本段其他选靶
    if (out.kind === 'inflict_status' && out.targetOutsideAttackRange) {
      const range = attackRangeOf(caster);
      pool = enemies.filter((e) => e.alive && distanceBetween(ctx, caster, e) > range);
    }
    // 三军夺帅 / 地公将军：本段状态打在**上一段伤害**的同一批命中目标上（不按本段 targetMode 重选）
    if (out.kind === 'inflict_status' && out.sameTargetsAsLastDamage) {
      pool = ctx.myTeam
        .concat(ctx.enemyTeam)
        .filter((u) => u.alive && lastDamageTargetIds.includes(u.general.id));
    }
    if (out.kind === 'inflict_status' && out.positions && out.positions.length > 0) {
      // 阵营池：缺省敌军（落首箭混乱打大营）；targetSide:'ally' 时改按友军站位筛（怀橘遗亲：大营 / 前锋中军）
      const sidePool =
        out.targetSide === 'ally'
          ? caster.side === 'my'
            ? ctx.myTeam
            : ctx.enemyTeam
          : out.targetSide === 'self'
            ? [caster]
            : caster.side === 'my'
              ? ctx.enemyTeam
              : ctx.myTeam;
      let positioned = sidePool.filter((u) => u.alive && out.positions!.includes(u.general.position));
      // 「除自己外」的池（怀橘遗亲：自身单列，友军单体不含自己）
      if (out.excludeSelf) positioned = positioned.filter((u) => u.general.id !== caster.general.id);
      // 站位筛选后仍须遵守本段目标模式：单体（含随机）只取 1 个
      // （怀橘遗亲「我军除大营外友军单体」= 随机 1 名前锋/中军）
      if ((out.targetMode === 'single' || out.targetMode === 'random_single') && positioned.length > 1) {
        const idx = out.targetMode === 'random_single' ? ctx.rng.int(positioned.length) : 0;
        pool = [positioned[idx]];
      } else {
        pool = positioned;
      }
    }
    // recipient 代打：忽略 targetMode 从敌军重建的池，用锁定/战法目标（友军）再滤兵种
    // （physical_damage：怀德畏威 / 四世三公；strategy_damage：守静却敌「使我军全体各造成一次策略伤害」）
    if (
      (out.kind === 'physical_damage' || out.kind === 'strategy_damage') &&
      out.attacker === 'recipient'
    ) {
      pool = targets;
    }
    // 施法者站位条件（疮痍累身：仅「位于前锋及中军时」才援护友军全体）：
    // 与该段是否结算绑定，不满足则整段跳过（减伤段无此字段，故不受限）
    if (
      out.kind === 'inflict_status' &&
      out.casterPositions &&
      out.casterPositions.length > 0 &&
      !out.casterPositions.includes(caster.general.position)
    ) {
      continue;
    }
    if ('troopTypes' in out && out.troopTypes && out.troopTypes.length > 0) {
      // 按**有效兵系**过滤：二级兵种转换后取该二级兵种的兵系（蛮兵 → 步兵系；用户 2026-09-22）
      pool = pool.filter((u) => out.troopTypes!.includes(effectiveTroopLine(u.general)));
    }
    // 站位限定（孙坚·遗志「使我军**前锋**步兵或弓兵恢复极大量兵力」）：
    // 与 inflict_status.positions 同口径，在**恢复前**先筛目标池。
    if ('positions' in out && out.positions && out.positions.length > 0) {
      pool = pool.filter((u) => out.positions!.includes(u.general.position));
    }
    // 段级按阵营过滤锁定目标（率尔方雅）：不经重选池，直接取**本战法整体目标**中同侧/对侧/自身者，
    // 使「同一批敌我混合目标」按阵营分派不同段（先混合抽 3 个 → 友军段增伤+代打、敌军段随机控制）
    if ('lockedSide' in out && out.lockedSide) {
      const side = out.lockedSide;
      pool = pool.filter((u) => {
        if (!u.alive) return false;
        if (side === 'self') return u.general.id === caster.general.id;
        const sameSide = u.side === caster.side;
        return side === 'ally' ? sameSide : !sameSide;
      });
    }
    switch (out.kind) {
      case 'detonate_sorcery_marks': {
        // 破凰：引爆敌军全体身上由本战法施加的「受击触发妖术」剩余次数
        // （剩余 N 次 → 连打 N 次挂上时冻结的妖术伤害，随后移除该状态；无存量则空转）
        for (const foe of enemies) {
          if (!foe.alive) continue;
          const marks = foe.statuses.filter(
            (s): s is Extract<Status, { type: 'sorcery' }> =>
              s.type === 'sorcery' && s.onHurt === true && s.sourceSkillId === skill.id
          );
          if (marks.length === 0) continue;
          // 先移除标记再逐次结算（结算伤害走 applyDamage 不会再触发本标记）
          foe.statuses = foe.statuses.filter(
            (s) => !(s.type === 'sorcery' && s.onHurt === true && s.sourceSkillId === skill.id)
          );
          for (const mark of marks) {
            for (let k = 0; k < (mark.charges ?? 0); k++) {
              if (!foe.alive) break;
              dealDotDamage(ctx, foe, mark);
            }
          }
        }
        break;
      }
      case 'mark_position_snipe': {
        // 定军山：给本段目标池（我军攻击属性最高单体）注册「首次伤害 / 首次普攻 40% 选中敌军大营」标记
        ctx.positionSnipes ??= [];
        for (const t of pool) {
          if (!t.alive) continue;
          ctx.positionSnipes = ctx.positionSnipes.filter((s) => s.unitId !== t.general.id);
          ctx.positionSnipes.push({
            unitId: t.general.id,
            casterId: caster.general.id,
            skillId: skill.id,
            position: out.position,
            chance: out.snipeChance,
          });
        }
        break;
      }
      case 'physical_damage': {
        if (out.attacker === 'recipient') {
          const atkRange = out.range ?? skill.range;
          const selectedIds: string[] = [];
          // 代打者挑选：highest_attack = 只由我军攻击属性最高者出手（四世三公「额外…」段）
          const riders =
            out.attackerPick === 'highest_attack'
              ? (() => {
                  const alive = pool.filter((u) => u.alive);
                  if (alive.length === 0) return [] as UnitState[];
                  return [
                    alive.reduce((best, u) =>
                      effectiveStat(u, 'attack') > effectiveStat(best, 'attack') ? u : best
                    ),
                  ];
                })()
              : pool;
          for (const rider of riders) {
            if (!rider.alive) continue;
            if (out.chance != null) {
              const morale = effectiveMorale(caster);
              const rate = moraleTriggerRate(morale, out.chance);
              const success = ctx.rng.chance(rate);
              ctx.events.push({
                type: 'skill_trigger',
                unitId: caster.general.id,
                skillId: skill.id,
                skillName: skill.name,
                success,
                rate: Math.round(rate * 100),
                baseRate: Math.round(out.chance * 100),
                morale,
                targetId: rider.general.id,
              });
              if (!success) continue;
            }
            // 选敌覆盖：lowest_defense = 直接取存活敌军中防御最低者（无视距离；四世三公「对敌军防御最低单体」段）
            const foes =
              out.targetPick === 'lowest_defense'
                ? (() => {
                    const alive = enemies.filter((e) => e.alive);
                    if (alive.length === 0) return [] as UnitState[];
                    return [
                      alive.reduce((best, u) =>
                        effectiveStat(u, 'defense') < effectiveStat(best, 'defense') ? u : best
                      ),
                    ];
                  })()
                : skillTargets(ctx, rider, enemies, atkRange, resolveCombatTargetMode(out.targetMode, 'random_single'), out.groupCount);
            let riderAttacked = false;
            for (const raw of foes) {
              if (!raw.alive) continue;
              const t = redirectPhysicalHit(ctx, raw);
              if (!t.alive) continue;
              riderAttacked = true;
              selectedIds.push(t.general.id);
              // 代打伤害按代打者属性孰高定轨（徽言龙凤「由攻击或谋略属性中较高的属性决定」）：
              // 生效攻击 > 生效谋略 → 攻击伤害（attackRate），否则策略伤害（strategyRate）
              const byHigher = out.recipientDamageByHigherStat;
              const useStrategy = byHigher
                ? effectiveStat(rider, 'strategy') >= effectiveStat(rider, 'attack')
                : false;
              const damageType: DamageType = useStrategy ? 'strategy' : 'physical';
              triggerStackBuff(ctx, rider, t, damageType);
              // 战法自带「无视规避」时，消耗制标记（缚父临危）照样要被这次伤害用掉
              if (out.ignoresEvasion) consumeIgnoreEvasionCharge(ctx, rider);
              else if (consumeEvasion(ctx, t, rider.general.id)) continue;
              const atk = effectiveStat(rider, 'attack');
              const def = useStrategy ? t.general.defense : physicalTargetDefense(rider, t);
              const hit: DamageHitContext = { damageSource: 'skill', damageType, skillType: skill.type, skillId: skill.id };
              const { causedMult, takenMult } = damageBoosts(ctx, rider, t, hit);
              const counterReduce = out.ignoresTroopCounter ? 0 : troopCounterReduceOf(rider, t);
              const reduce = sumReduce(ctx, t, hit, rider) + counterReduce;
              const rate = byHigher
                ? useStrategy
                  ? byHigher.strategyRate
                  : byHigher.attackRate
                : Array.isArray(out.rate)
                  ? ctx.rng.intInclusive(out.rate[0], out.rate[1])
                  : out.rate;
              const { damage, breakdown } = calcDamage(
                {
                  damageType,
                  rate,
                  attackerAttack: atk,
                  attackerStrategy: effectiveStat(rider, 'strategy'),
                  attackerTroops: rider.troops,
                  targetDefense: def,
                  targetStrategy: t.general.strategy,
                  mult: buffMult(causedMult, takenMult, reduce),
                },
                ctx.rng
              );
              const capped = applyTroopCap(damage, t.troops);
              const rideMods = collectDamageModifiers(ctx, rider, t, true, hit, { ignoresTroopCounter: out.ignoresTroopCounter });
              ctx.events.push({
                type: 'damage',
                sourceId: rider.general.id,
                targetId: t.general.id,
                skillId: skill.id,
                skillName: skill.name,
                damageType,
                damage: capped,
                breakdown,
                modifiers: rideMods,
              });
              applyDamage(ctx, t, capped, rider, damageType, 'skill', rideMods, { skillType: skill.type });
            }
            if (riderAttacked) consumeAttackCharges(ctx, rider, { damageSource: 'skill', damageType: 'physical', skillType: skill.type });
          }
          rememberDamageTargets(selectedIds);
          executeDamageChain(ctx, caster, skill, targets, out);
          break;
        }
        const allyPick =
          out.attacker === 'highest_attack_ally' && out.attackerExcludeSelf
            ? allies.filter((a) => a.general.id !== caster.general.id)
            : allies;
        const source =
          out.attacker === 'lowest_strategy_ally'
            ? lowestStrategyAlly(allies, caster)
            : out.attacker === 'highest_attack_ally'
              ? highestStatAlly(allyPick, 'attack')
              : caster;
        if (!source) {
          rememberDamageTargets([]);
          break;
        }
        let attacked = false;
        const selectedIds: string[] = [];
        // 天子诏令：主动战法本回合首次伤害强制选中点名目标（无视距离）；代打段（recipient）在上面分支内
        // 单独结算并 break，故此处只需判战法类型（不会消耗代打者的首击判定）
        if (skill.type === 'active') {
          const decreeT = decreeForceTarget(ctx, caster);
          const snipeT = consumePositionSnipe(ctx, caster, 'damage');
          const forcedT = decreeT ?? snipeT;
          if (forcedT) pool = [forcedT];
        }
        const times = Array.isArray(out.repeats)
          ? ctx.rng.intInclusive(out.repeats[0], out.repeats[1])
          : (out.repeats ?? 1);
        for (let hitI = 0; hitI < times; hitI++) {
          const hitPool =
            hitI === 0
              ? pool
              : out.targetMode
                ? skillTargets(
                    ctx,
                    caster,
                    enemies,
                    out.ignoreRange ? Number.POSITIVE_INFINITY : skill.range,
                    out.targetMode,
                    out.groupCount
                  )
                : pool;
          for (const raw of hitPool) {
            if (!raw.alive) continue;
            const t = redirectPhysicalHit(ctx, raw);
            if (!t.alive) continue;
            // 不受敌方指挥战法影响（藤甲突击）：指挥战法伤害段对其整段跳过
            if (skill.type === 'command' && caster.side !== t.side && hasCommandImmune(ctx, t)) {
              ctx.events.push({ type: 'command_immune_blocked', unitId: t.general.id, skillId: skill.id });
              continue;
            }
            attacked = true;
            selectedIds.push(t.general.id);
            // 常驻伤害前叠层（持节镇西）：伤害源叠攻击、受击者叠防御
            triggerStackBuff(ctx, source, t, 'physical');
            // 规避：默认免疫一次伤害；ignoresEvasion 时无视；ignoresEvasionFirstRepeat 仅第 1 次无视（华雄）
            const ignoreEv =
              out.ignoresEvasion === true || (out.ignoresEvasionFirstRepeat === true && hitI === 0);
            if (ignoreEv) consumeIgnoreEvasionCharge(ctx, source);
            else if (consumeEvasion(ctx, t, source.general.id)) continue;
            const atk = effectiveStat(source, 'attack');
            const def = physicalTargetDefense(source, t, out.ignoresDefense === true);
            const hit: DamageHitContext = {
              damageSource: 'skill',
              damageType: 'physical',
              skillType: skill.type,
              skillId: skill.id,
              ...(out.asAttack ? { attack: true as const } : {}),
            };
            const { causedMult, takenMult } = damageBoosts(ctx, source, t, hit);
            const counterReduce = out.ignoresTroopCounter ? 0 : troopCounterReduceOf(source, t);
            const reduce = sumReduce(ctx, t, hit, source) + counterReduce;
            // 每次发动后伤害率递增（及锋而试）：加在输出段 rate 上（不封顶、整场累计）
            // 每次 repeats 逐次递增伤害率（银龙孤胆）：第 i 次（i 从 0 起）额外 +i×ratePerRepeat 个百分点
            // 自身兵力比例替换伤害率（亡命一搏）：低于初始 25% → 460%
            const baseRate =
              out.rateBySelfTroopRatio && troopRatioMatches(source, out.rateBySelfTroopRatio.cond)
                ? out.rateBySelfTroopRatio.rate
                : out.rate;
            const rate =
              (Array.isArray(baseRate) ? ctx.rng.intInclusive(baseRate[0], baseRate[1]) : baseRate) +
              damageRatePerCastBonus(ctx, caster, skill, 'ratePerCast' in out ? out.ratePerCast : undefined) +
              hitI * (out.ratePerRepeat ?? 0);
            const { damage, breakdown } = calcDamage(
              {
                damageType: 'physical',
                rate,
                attackerAttack: atk,
                attackerStrategy: source.general.strategy,
                attackerTroops: source.troops,
                targetDefense: def,
                targetStrategy: t.general.strategy,
                mult: buffMult(causedMult, takenMult, reduce),
              },
              ctx.rng
            );
            const capped = applyTroopCap(damage, t.troops);
            const physMods = collectDamageModifiers(ctx, source, t, true, hit, { ignoresTroopCounter: out.ignoresTroopCounter });
            ctx.events.push({
              type: 'damage',
              sourceId: source.general.id,
              // 借谋略最低友军攻击（怀德畏威）：杀伤统计归属施法者
              creditToId: source.general.id === caster.general.id ? undefined : caster.general.id,
              targetId: t.general.id,
              skillId: skill.id,
              skillName: skill.name,
              damageType: 'physical',
              damage: capped,
              breakdown,
              modifiers: physMods,
            });
            applyDamage(ctx, t, capped, source, 'physical', 'skill', physMods, { skillType: skill.type });
            // 按造成伤害次数递增发动率（霸王渡江）：本战法每造成 1 次伤害计 1 层（上限 maxStacks）
            if (skill.chanceBoostPerDamage && capped > 0) {
              ctx.skillDamageCounters ??= new Map();
              const key = `${source.general.id}:${skill.id}`;
              const used = ctx.skillDamageCounters.get(key) ?? 0;
              if (used < skill.chanceBoostPerDamage.maxStacks) {
                ctx.skillDamageCounters.set(key, used + 1);
              }
            }
            // 首次攻击标记（辕门射戟）：对本次攻击目标施加「造成攻击伤害降低」debuff（damage_boost caused 负值，
            // buffMult 10% 伤害下限 → 强制目标造成伤害降为 min 10%），持续 duration 回合；第二次攻击独立选目标不受影响
            if (out.markCausedReduce && t.alive) {
              inflictStatus(
                ctx,
                t,
                {
                  type: 'damage_boost',
                  // 远端 PR #1：辕门射戟的减伤只作用于物理伤害
                  damageType: 'physical',
                  rate: out.markCausedReduce.rate,
                  duration: out.markCausedReduce.duration,
                  direction: 'caused',
                  // 包内 532「攻击伤害降低」：官方「进行攻击的伤害」→ 与闪击同口径，只压攻击类伤害
                  ...(out.markCausedReduce.attackOnly ? { attackOnly: true as const } : {}),
                },
                skill.type,
                skill.id,
                caster.general.id
              );
            }
            // 受击增伤标记（银龙冲阵：首次攻击的目标受到伤害提高）：
            // 受施法者攻击属性缩放（20% 基础，每点攻击 +0.1%），持续至战斗结束，最多叠加 3 层
            if (out.markTakenBoost && t.alive) {
              const scaled = roundRate(
                scaledValue(out.markTakenBoost.rate, out.markTakenBoost.growthRate, effectiveStat(caster, 'attack'))
              );
              const layerRate = scaled / 100;
              const existing = t.statuses.find(
                (s): s is Extract<Status, { type: 'damage_boost' }> =>
                  s.type === 'damage_boost' && s.direction === 'taken' && s.sourceSkillId === skill.id
              );
              if (existing && (existing.stacks ?? 1) >= out.markTakenBoost.maxStacks) {
                // 已达叠加上限：不再施加
              } else {
                inflictStatus(
                  ctx,
                  t,
                  { type: 'damage_boost', rate: layerRate, duration: out.markTakenBoost.duration, direction: 'taken', stacks: 1 },
                  skill.type,
                  skill.id,
                  caster.general.id
                );
              }
            }
          }
        }
        rememberDamageTargets(selectedIds);
        if (attacked) consumeAttackCharges(ctx, source, { damageSource: 'skill', damageType: 'physical', skillType: skill.type });
        // 西陵克晋：代打者结算后按自身当前兵力恢复（每次发动一段恢复一次，不随目标数叠加）
        if (attacked && out.healSource) healDamageSource(ctx, skill, caster, source, out.healSource.rate);
        executeDamageChain(ctx, caster, skill, targets, out);
        break;
      }
      case 'strategy_damage': {
        const selectedIds: string[] = [];
        // 天子诏令：主动战法本回合首次伤害强制选中点名目标（无视距离）
        if (skill.type === 'active' && out.attacker !== 'recipient') {
          const decreeT = decreeForceTarget(ctx, caster);
          const snipeT = consumePositionSnipe(ctx, caster, 'damage');
          const forcedT = decreeT ?? snipeT;
          if (forcedT) pool = [forcedT];
        }
        // 代打者（西陵克晋）：我军当前谋略属性最高者出手；缺省 = statU（既有口径零回归）
        const stratRider =
          out.attacker === 'highest_strategy_ally' ? highestStatAlly(allies, 'strategy') : undefined;
        if (out.attacker === 'highest_strategy_ally' && !stratRider) {
          rememberDamageTargets([]);
          break;
        }
        // recipient 代打（守静却敌「使我军全体对随机敌军单体造成一次策略伤害」）：池 = 本战法锁定友军，
        // 每名友军各按**自身**属性/增减伤出手一次、目标逐人独立重选（不耗行动、不受混乱）。
        const riders: Array<UnitState | undefined> =
          out.attacker === 'recipient' ? pool.filter((u) => u.alive) : [stratRider];
        if (out.attacker === 'recipient' && riders.length === 0) {
          rememberDamageTargets([]);
          break;
        }
        for (const rider of riders) {
          const stratSrc = rider ?? statU;
          const stratActor = rider ?? caster;
          // recipient：逐人按自身距离重选敌军单体（覆盖外层池）；其余路径沿用外层池
          const foePool =
            rider && out.targetMode
              ? skillTargets(
                  ctx,
                  rider,
                  enemies,
                  outRange,
                  resolveCombatTargetMode(out.targetMode, 'random_single'),
                  out.groupCount
                )
              : pool;
          for (const t of foePool) {
            if (!t.alive) continue;
            // 不受敌方指挥战法影响（藤甲突击）：指挥战法的伤害段对该目标整段跳过
            if (skill.type === 'command' && caster.side !== t.side && hasCommandImmune(ctx, t)) {
              ctx.events.push({ type: 'command_immune_blocked', unitId: t.general.id, skillId: skill.id });
              continue;
            }
            if (out.requireStatuses?.length && !out.requireStatuses.some((st) => hasStatus(t, st))) continue;
            selectedIds.push(t.general.id);
            // 常驻伤害前叠层（持节镇西）：施法者叠谋略、受击者叠防御
            triggerStackBuff(ctx, stratSrc, t, 'strategy');
            // 规避：默认免疫一次伤害；ignoresEvasion 时无视
            if (out.ignoresEvasion) consumeIgnoreEvasionCharge(ctx, stratSrc);
            else if (consumeEvasion(ctx, t, stratSrc.general.id)) continue;
            // 叠层后再读生效谋略（与攻击伤害先叠攻击再读 effectiveStat 对齐；
            // 群体逐目标叠层，每段伤害吃到截至本目标的全部层）
            const effStrategy = effectiveStat(stratSrc, 'strategy');
            // 每次发动后伤害率递增（及锋而试）：先加算再走受谋略缩放
            let rate = out.rate + damageRatePerCastBonus(ctx, caster, skill, 'ratePerCast' in out ? out.ratePerCast : undefined);
            if (out.strategyScaled && out.growthRate !== undefined) {
              rate = roundRate(scaledValue(rate, out.growthRate, effStrategy));
            }
            // 策略伤害浮动（敛微穷极）：率 × 当前收敛区间内均匀随机系数（区间随回合线性收敛到 mid）
            const flux = getStatus(stratSrc, 'strategy_flux');
            if (flux && flux.type === 'strategy_flux') {
              const t01 = Math.max(0, 1 - (ctx.currentRound - 1) / Math.max(1, flux.convergeRounds - 1));
              const low = flux.mid - (flux.mid - flux.low) * t01;
              const high = flux.mid + (flux.high - flux.mid) * t01;
              rate = rate * ((low + (high - low) * ctx.rng.next()) / 100);
            }
            const hit: DamageHitContext = {
              damageSource: 'skill',
              damageType: 'strategy',
              skillType: skill.type,
              skillId: skill.id,
              // 火积「立即受到燃烧伤害」：按燃烧公式结算，并以 dotType 参与「受到燃烧伤害提升」等过滤
              ...(out.dotFormula ? { dotType: 'burning' as DotType } : {}),
            };
            const { causedMult, takenMult } = damageBoosts(ctx, stratSrc, t, hit);
            const reduce = sumReduce(ctx, t, hit, stratSrc) + troopCounterReduceOf(stratSrc, t);
            // 无视敌方属性（机制 161）：未雨绸缪「该战法造成的伤害无视目标 30% 的谋略属性（受谋略属性影响）」
            const ignoreRaw = 'ignoreStrategyPct' in out ? out.ignoreStrategyPct : undefined;
            const ignoreGrow = 'ignoreStrategyGrowthRate' in out ? out.ignoreStrategyGrowthRate : undefined;
            const ignorePct =
              ignoreRaw != null
                ? (ignoreGrow != null
                    ? roundRate(scaledValue(ignoreRaw, ignoreGrow, effStrategy)) / 100
                    : ignoreRaw / 100)
                : 0;
            const { damage, breakdown } = calcDamage(
              {
                damageType: 'strategy',
                rate,
                attackerAttack: stratSrc.general.attack,
                attackerStrategy: effStrategy,
                attackerTroops: stratSrc.troops,
                targetDefense: t.general.defense,
                targetStrategy: strategyTargetStrategy(stratSrc, t) * (1 - ignorePct),
                mult: buffMult(causedMult, takenMult, reduce),
                isDot: out.dotFormula === true,
              },
              ctx.rng
            );
            const capped = applyTroopCap(damage, t.troops);
            const stratMods = collectDamageModifiers(ctx, stratSrc, t, true, hit);
            ctx.events.push({
              type: 'damage',
              sourceId: stratActor.general.id,
              // 代打（西陵克晋 / 守静却敌）：杀伤统计归属施法者
              creditToId: stratActor.general.id === caster.general.id ? undefined : caster.general.id,
              targetId: t.general.id,
              skillId: skill.id,
              skillName: skill.name,
              damageType: 'strategy',
              damage: capped,
              breakdown,
              modifiers: stratMods,
              // 机制 161「无视敌方属性」（未雨绸缪再次发动）：战报要能看见「无视目标 X% 谋略属性」
              ...(ignorePct > 0
                ? { ignoreStrategy: { pct: Math.round(ignorePct * 100), skillId: 'weiyu_choumou', skillName: '未雨绸缪' } }
                : {}),
            });
            applyDamage(ctx, t, capped, stratActor, 'strategy', 'skill', stratMods, { skillType: skill.type });
            // 其徐如林：本侧施加的策略伤害生效后，对目标同侧相邻敌军额外造成一次策略伤害（原伤害率 × 比例）
            // 代打段（recipient / highest_strategy_ally）由**实际出手的那名友军**口径结算
            // （否则溅射会错用施法者的兵力/谋略/增减伤；非代打路径仍传 caster，零回归）
            if (capped > 0) triggerStrategyAdjacentBonus(ctx, out.attacker ? stratActor : caster, t, rate);
          }
          if (foePool.some((t) => t.alive)) consumeAttackCharges(ctx, stratActor, { damageSource: 'skill', damageType: 'strategy', skillType: skill.type });
        }
        rememberDamageTargets(selectedIds);
        // 西陵克晋：代打者结算后按自身当前兵力恢复（每次发动一段恢复一次，不随目标数叠加）
        if (selectedIds.length > 0 && out.healSource) {
          healDamageSource(ctx, skill, caster, riders[0] ?? caster, out.healSource.rate);
        }
        executeDamageChain(ctx, caster, skill, targets, out);
        break;
      }
      case 'heal': {
        let rate = out.rate;
        if (out.strategyScaled) {
          const scaled = scaledValue(out.rate, out.growthRate, caster.general.strategy);
          rate = roundRate(scaled);
        } else if (out.defenseScaled) {
          // 胜敌益强「恢复率受防御属性影响」
          rate = roundRate(scaledValue(out.rate, out.growthRate, effectiveStat(caster, 'defense')));
        }
        for (const t of pool) {
          if (!t.alive) continue;
          // 围困：无法回复兵力
          if (hasStatus(t, 'siege')) {
            ctx.events.push({
              type: 'siege_blocked',
              unitId: t.general.id,
              skillId: skill.id,
            });
            continue;
          }
          // 无法恢复兵力（孙坚·遗志「同时无法恢复兵力」）：自身丧失恢复能力
          if (hasStatus(t, 'no_recover')) {
            ctx.events.push({
              type: 'siege_blocked',
              unitId: t.general.id,
              skillId: skill.id,
            });
            continue;
          }
          // 恢复值 = floor(round(300×施法者兵力/(3500+施法者兵力)) × 恢复率/100 × (1+恢复提高))（十面埋伏《率土秘卷一》公式）
          // 施法者兵力 = 主动恢复结算时的当前兵力；恢复提高效果（博浪抖擞/锻造仁心）未建模按 1
          const amount = calcHealAmount(caster.troops, rate);
          const before = t.troops;
          // 伤兵机制：恢复只能从伤兵池扣除（死亡兵力不可恢复）
          const healed = recoverTroops(ctx, t, amount, caster);
          if (healed > 0) {
            ctx.events.push({
              type: 'heal',
              sourceId: caster.general.id,
              targetId: t.general.id,
              skillId: skill.id,
              skillName: skill.name,
              amount: healed,
              before,
              after: t.troops,
            });
          }
          // 恢复的同时对**同一目标**追加状态（知人待士「并使其受到所有伤害减少 15%」）：
          // 在本目标恢复结算之后按同一 `t` 施加，不重选池（不受恢复改变兵力排序影响）。
          if (out.attachStatus) {
            inflictStatus(ctx, t, out.attachStatus, skill.type, skill.id, caster.general.id);
          }
          // 「每当本战法造成恢复效果时」额外触发（光武中兴：30% + 0.1%/点谋略 → 额外随机发动 1 个子战法）。
          // 只在**实际恢复 > 0** 时判定；几率按施法者谋略缩放后走士气修正。
          if (out.onHealCast && healed > 0) {
            const cfg = out.onHealCast;
            const base =
              cfg.growthRate != null
                ? cfg.chance + cfg.growthRate * Math.max(0, caster.general.strategy - 80)
                : cfg.chance;
            const clipped = Math.min(1, Math.max(0, base));
            const morale = effectiveMorale(caster);
            const castRate = moraleTriggerRate(morale, clipped);
            const cast = ctx.rng.chance(castRate);
            ctx.events.push({
              type: 'skill_trigger',
              unitId: caster.general.id,
              targetId: t.general.id,
              skillId: skill.id,
              skillName: skill.name,
              success: cast,
              rate: Math.round(castRate * 100),
              baseRate: Math.round(clipped * 100),
              morale,
            });
            if (cast) executeSkillOutputs(ctx, caster, skill, targets, cfg.outputs, true);
          }
        }
        break;
      }
      case 'grant_first_aid': {
        // 持续型急救（皇裔流离/金匮要略）：友军受击时按几率触发恢复。
        // 恢复率受施法者谋略缩放（roundRate(scaledValue(...))）；触发率战法级共享计数（每 every 次 +increment）；
        // 恢复值按施法者「挂上时兵力」冻结（十面埋伏：状态类恢复的变量取自状态被施加那一刻）
        const healRate = roundRate(scaledValue(out.healRate, out.healGrowthRate, effectiveStat(caster, 'strategy')));
        const every = out.triggerUp?.every ?? 0;
        const increment = out.triggerUp?.increment ?? 0;
        // 战法级计数器：全队共享触发率与总生效次数（懒初始化）
        ctx.firstAidCounters ??= [];
        let counter = ctx.firstAidCounters.find((c) => c.skillId === skill.id && c.casterId === caster.general.id);
        if (!counter) {
          counter = { skillId: skill.id, casterId: caster.general.id, rate: out.rate, triggerCount: 0 };
          ctx.firstAidCounters.push(counter);
        }
        for (const t of pool) {
          if (!t.alive) continue;
          inflictStatus(
            ctx,
            t,
            {
              type: 'first_aid',
              healRate,
              healGrowthRate: out.healGrowthRate,
              triggerUpEvery: every,
              triggerUpIncrement: increment,
              duration: out.duration,
              healTroops: caster.troops, // 施法者挂上时兵力（恢复值计算用，冻结）
            },
            skill.type,
            skill.id,
            caster.general.id
          );
        }
        break;
      }
      case 'inflict_status': {
        // 控制效果 +1 目标（鸾凤和鸣）：携带者本段实际打出控制（混乱/犹豫/暴走/怯战）后，
        // 额外对 1 个敌军目标生效；只在「额外目标真被新挂上该控制」时消耗标记
        // （未打出控制 / 没有额外目标 / 额外目标本就处于该控制 → 标记保留到下一次控制）
        const controlSpread = getStatus(caster, 'control_spread');
        let spreadCreate: CreateStatus | undefined;
        const hitIds: string[] = [];
        for (const t of pool) {
          if (!t.alive) continue;
          hitIds.push(t.general.id);
          // 状态数组：缺省每个目标随机 1 个（奇佐鬼谋）；applyAll 则全部施加（黄天余音四维）
          const creates: CreateStatus[] = Array.isArray(out.status)
            ? (out.applyAll ? out.status : [out.status[ctx.rng.int(out.status.length)]])
            : [out.status];
          // 按目标「攻击 vs 谋略」孰高二选一（统军畏慎）：逐目标用**生效属性**比较
          if (out.byHigherStatStatus) {
            const cfg2 = out.byHigherStatStatus;
            const useAttack = effectiveStat(t, 'attack') > effectiveStat(t, 'strategy');
            creates.length = 0;
            creates.push(useAttack ? cfg2.attack : cfg2.strategy);
          }
          for (const create of creates) {
          if (!t.alive) break;
          if (controlSpread && !spreadCreate && CONTROL_STATUS_TYPES.includes(create.type)) spreadCreate = create;
          // DoT/诅咒/引燃 类型：预缩放 rate + 冻结 caster 属性（动摇冻结攻击，其余冻结谋略）
          if (create.type === 'sorcery' || create.type === 'burning' || create.type === 'panic' || create.type === 'unrest' || create.type === 'curse' || create.type === 'ignite') {
            const effStrategy = effectiveStat(caster, 'strategy');
            const effAttack = effectiveStat(caster, 'attack');
            // 引爆判定（烈火焚舟 / 汜水关）：目标已存在「本战法」施加的同类 DoT →
            // 立即结算剩余 DoT 伤害（剩余回合数 × 每次伤害）并移除该 DoT，
            // 再对目标及其相邻单位施加更高倍率、更短持续的同类 DoT（其他战法的 DoT 不引爆）
            if (out.detonate) {
              const existing = t.statuses.find(
                (s): s is Extract<Status, { type: 'sorcery' | 'burning' | 'panic' | 'unrest' }> =>
                  s.type === create.type && s.sourceSkillId === skill.id
              );
              if (existing) {
                // 剩余回合数 × 每次伤害：2 回合燃烧 → 结算 2 次、1 回合 → 结算 1 次
                for (let k = 0; k < existing.remaining; k++) {
                  dealDotDamage(ctx, t, existing);
                  if (!t.alive) break;
                }
                t.statuses = t.statuses.filter((s) => s !== existing);
                // 引爆后：目标及其相邻单位陷入更高倍率、短持续同类 DoT（烈火焚舟：270% 持续 1 回合）
                const newRate = create.type === 'unrest'
                  ? out.detonate.rate
                  : roundRate(scaledValue(out.detonate.rate, out.detonate.growthRate ?? create.growthRate ?? 0, effStrategy));
                const burnCreate = {
                  ...create,
                  rate: newRate,
                  duration: out.detonate.duration,
                  ...(create.type === 'unrest' ? { sourceAttack: effAttack } : { sourceStrategy: effStrategy }),
                } as unknown as CreateStatus;
                if (t.alive) {
                  inflictStatus(ctx, t, burnCreate, skill.type, skill.id, caster.general.id);
                }
                if (out.detonate.adjacent) {
                  const team = t.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
                  for (const adj of adjacentUnits(t, team)) {
                    if (!adj.alive) continue;
                    inflictStatus(ctx, adj, burnCreate, skill.type, skill.id, caster.general.id);
                  }
                }
                // 引爆同时降士气（官方 200251：「并使其和相邻的敌军士气降低 10.0」）：
                // 范围 = 目标 + 同上相邻单位；官方未写可叠加 → 同源重复引爆按仓库口径刷新
                if (out.detonate.moraleDrop) {
                  const moraleCreate: CreateStatus = { type: 'morale_boost', amount: -out.detonate.moraleDrop, duration: 999 };
                  const moraleHit: UnitState[] = t.alive ? [t] : [];
                  if (out.detonate.adjacent) {
                    const team = t.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
                    for (const adj of adjacentUnits(t, team)) if (adj.alive) moraleHit.push(adj);
                  }
                  for (const u of moraleHit) {
                    inflictStatus(ctx, u, moraleCreate, skill.type, skill.id, caster.general.id);
                  }
                }
                continue;
              }
            }
            // 普通 DoT 施加：预缩放 rate + 冻结施法者属性（动摇：攻击；其余：谋略）
            const scaled = create.type === 'unrest'
              ? create.rate
              : roundRate(scaledValue(create.rate, create.growthRate, effStrategy));
            // casterId：DoT 伤害统计归属施法者
            inflictStatus(ctx, t, {
              ...create,
              rate: scaled,
              ...(create.type === 'unrest' ? { sourceAttack: effAttack } : { sourceStrategy: effStrategy }),
            } as unknown as CreateStatus, skill.type, skill.id, caster.general.id);
          } else if (create.type === 'taunt') {
            // 挑衅：强制目标普攻施法者，targetId 填施法者 id
            inflictStatus(ctx, t, { ...create, targetId: caster.general.id }, skill.type, skill.id);
          } else if (create.type === 'damage_reduce' && create.strategyScaled && create.growthRate !== undefined) {
            // 减伤受谋略影响（金匮要略 20.4% 成长 0.13/点）：百分比按 1% 粒度八舍九入后转小数
            const scaled = roundRate(scaledValue(create.rate * 100, create.growthRate, effectiveStat(caster, 'strategy'))) / 100;
            inflictStatus(ctx, t, { ...create, rate: scaled }, skill.type, skill.id, caster.general.id);
          } else if (create.type === 'damage_reduce' && create.defenseScaled && create.growthRate !== undefined) {
            /** 减伤受防御影响（蛮王御众 30%，成长率未确认 → 缺省走下方 else 用基值）：公式同受谋略，属性换生效防御 */
            const scaled = roundRate(scaledValue(create.rate * 100, create.growthRate, effectiveStat(caster, 'defense'))) / 100;
            inflictStatus(ctx, t, { ...create, rate: scaled }, skill.type, skill.id, caster.general.id);
          } else if (create.type === 'avoid_charge' && create.strategyScaled && create.growthRate !== undefined) {
            /**
             * 避锐每层减伤受谋略影响（疲兵沮意）：施加时按施法者谋略缩放并冻结（同 damage_reduce 写法）。
             * 攻击档 / 策略档分别缩放（客户端是两个独立机制位：受攻击伤害降低 / 受策略攻击伤害降低）
             */
            const scaled = roundRate(scaledValue(create.perStackRate * 100, create.growthRate, effectiveStat(caster, 'strategy'))) / 100;
            const scaledStrategy =
              create.perStackRateStrategy !== undefined
                ? roundRate(scaledValue(create.perStackRateStrategy * 100, create.growthRate, effectiveStat(caster, 'strategy'))) / 100
                : scaled;
            inflictStatus(ctx, t, { ...create, perStackRate: scaled, perStackRateStrategy: scaledStrategy }, skill.type, skill.id, caster.general.id);
          } else if (create.type === 'heal_boost' && create.strategyScaled && create.growthRate !== undefined) {
            /** 恢复提高受谋略影响（守静却敌）：百分比按 1% 粒度八舍九入后转小数（同 damage_reduce 写法） */
            const scaled = roundRate(scaledValue(create.rate * 100, create.growthRate, effectiveStat(caster, 'strategy'))) / 100;
            inflictStatus(ctx, t, { ...create, rate: scaled }, skill.type, skill.id, caster.general.id);
          } else if (create.type === 'heal_boost' && create.defenseScaled && create.growthRate !== undefined) {
            /** 恢复提高受防御影响（勇挚刚毅 5%，成长率未确认 → 缺省走下方 else 用基值）：公式同受谋略，属性换生效防御 */
            const scaled = roundRate(scaledValue(create.rate * 100, create.growthRate, effectiveStat(caster, 'defense'))) / 100;
            inflictStatus(ctx, t, { ...create, rate: scaled }, skill.type, skill.id, caster.general.id);
          } else if (create.type === 'damage_boost' && create.strategyScaled && create.growthRate !== undefined) {
            // 增减伤受谋略影响（密谋定蜀 +5% / 母仪浮梦 -40%，成长 0.15/点）：
            // 按绝对值缩放再恢复符号，使负向减伤随谋略增强（-40% 谋略 180 → -55%）
            const sign = Math.sign(create.rate) || 1;
            const scaled =
              (roundRate(scaledValue(Math.abs(create.rate) * 100, create.growthRate, effectiveStat(caster, 'strategy'))) /
                100) *
              sign;
            inflictStatus(ctx, t, { ...create, rate: scaled }, skill.type, skill.id, caster.general.id);
          } else if ((create.type === 'damage_boost' || create.type === 'damage_reduce') && create.defenseScaled && create.growthRate !== undefined) {
            /** 增减伤/减伤受防御影响（当敌制决 +8% / 一夫当关 −50%）：公式同受谋略，属性换生效防御 */
            const sign = Math.sign(create.rate) || 1;
            const scaled =
              (roundRate(scaledValue(Math.abs(create.rate) * 100, create.growthRate, effectiveStat(caster, 'defense'))) /
                100) *
              sign;
            inflictStatus(ctx, t, { ...create, rate: scaled }, skill.type, skill.id, caster.general.id);
          } else if (create.type === 'damage_boost' && create.speedScaled) {
            /** 增减伤受速度影响（攻其不备 11.6% + 成长 0.02/点）；growthRate 缺省时不缩放、用基值 */
            if (create.growthRate !== undefined) {
              const sign = Math.sign(create.rate) || 1;
              const scaled =
                (roundRate(scaledValue(Math.abs(create.rate) * 100, create.growthRate, effectiveStat(caster, 'speed'))) /
                  100) *
                sign;
              inflictStatus(ctx, t, { ...create, rate: scaled }, skill.type, skill.id, caster.general.id);
            } else {
              inflictStatus(ctx, t, create, skill.type, skill.id, caster.general.id);
            }
          } else if (
            (create.type === 'damage_boost' || create.type === 'damage_reduce') &&
            create.attackScaled
          ) {
            /** 增减伤受攻击影响（万箭 −50%、恃强 −30%）；growthRate 缺省时不缩放、用基值 */
            if (create.growthRate !== undefined) {
              const sign = Math.sign(create.rate) || 1;
              const scaled =
                (roundRate(scaledValue(Math.abs(create.rate) * 100, create.growthRate, effectiveStat(caster, 'attack'))) /
                  100) *
                sign;
              inflictStatus(ctx, t, { ...create, rate: scaled }, skill.type, skill.id, caster.general.id);
            } else {
              inflictStatus(ctx, t, create, skill.type, skill.id, caster.general.id);
            }
          } else if (create.type === 'split' && create.strategyScaled && create.growthRate !== undefined) {
            const scaled = roundRate(scaledValue(create.rate, create.growthRate, effectiveStat(caster, 'strategy')));
            inflictStatus(ctx, t, { ...create, rate: scaled }, skill.type, skill.id, caster.general.id);
          } else if (
            (create.type === 'attack_buff' || create.type === 'defense_buff' || create.type === 'strategy_buff' || create.type === 'speed_buff') &&
            ((create.strategyScaled && create.growthRate !== undefined) ||
              (create.attackScaled && create.growthRate !== undefined) ||
              (create.defenseScaled && create.growthRate !== undefined) ||
              (create.speedScaled && create.growthRate !== undefined))
          ) {
            // 属性 buff 受谋略 / 受攻击 / 受防御 / 受速度影响（其疾如风速度+41 / 魏武之世四维-15% / 道行险阻防御 −50 受攻击 /
            // 鏖兵卫主防御 +50 受防御 / 武锋攻击·谋略 −56 受速度）：
            // 实际数值 = 基础 + 成长率×(生效属性-80)；按绝对值缩放后恢复符号
            // （减益类基础值为负，效果幅度随属性增强：如 -15% 谋略216 → -35%）
            // 百分比类（percent）按 **0.1% 粒度**四舍五入（游戏内百分比显示到一位小数，如
            // 五兵之烈「防御 −36 受攻击」实测攻击 200.6 → 49.6%；1% 粒度「八舍九入」只用于
            // 伤害率/恢复率/增减伤率等 rate 字段）；点数类四舍五入。
            const attr = create.attackScaled
              ? effectiveStat(caster, 'attack')
              : create.defenseScaled
                ? effectiveStat(caster, 'defense')
                : create.speedScaled
                  ? effectiveStat(caster, 'speed')
                  : effectiveStat(caster, 'strategy');
            const scaled = scaledValue(Math.abs(create.amount), create.growthRate, attr);
            const amount = (create.percent ? Math.round(scaled * 10) / 10 : Math.round(scaled)) * Math.sign(create.amount);
            inflictStatus(ctx, t, { ...create, amount }, skill.type, skill.id);
          } else {
            // 增减伤/减伤（步步为营等）：记录施法者，供战报「增减伤统计」归因
            inflictStatus(ctx, t, create, skill.type, skill.id, caster.general.id);
          }
          }
        }
        // 控制效果 +1 目标（鸾凤和鸣）：额外命中 1 个「距离内、未在本段目标池内」的敌军。
        // 2026-10-18 用户报障「小乔给队友的状态没有正确生效，控制目标为加一」后钉死的口径：
        //   ① 额外目标优先取「当前没有该控制」的敌军 → +1 一定带来一个新的被控对象；
        //   ② 额外施加后**必发一条战报** —— 否则玩家只看到「状态解除」；
        //   ③ 只有「额外目标真的新挂了这条控制」才消耗标记；没有额外目标（敌军全在本段池内 /
        //      已阵亡 / 距离外）或额外目标本就处于该控制时，标记保留到下一次控制，不白消耗。
        // 2026-10-19 补：控制类按包内 `replace_type=3`「不叠加·先施加者生效」——已有该控制时
        // **连时长都不刷新**，故这里不再调 inflictStatus（否则会多一条同义 status_conflict）。
        if (controlSpread && spreadCreate) {
          const extra = pickExtraControlTarget(ctx, caster, skill.range, hitIds, spreadCreate.type);
          if (extra) {
            const hadControl = hasStatus(extra, spreadCreate.type);
            if (!hadControl) inflictStatus(ctx, extra, spreadCreate, skill.type, skill.id, caster.general.id);
            const landedOnExtra = !hadControl && hasStatus(extra, spreadCreate.type);
            ctx.events.push({
              type: 'status_changed',
              unitId: extra.general.id,
              statusType: spreadCreate.type,
              detail: `【${extra.general.name}】被【${skill.name}】的控制扩散额外命中（${
                hadControl ? '该目标已有此控制，先施加者生效，本次不生效' : '新增控制'
              }）`,
            });
            if (landedOnExtra) consumeControlSpread(ctx, caster, controlSpread);
          }
        }
        break;
      }
      case 'remove_buffs': {
        // 看破 / 索敌 / 驱逐 / 火积「移除其有益效果」：口径见 removeBeneficialStatuses
        // （有益判定 + 来源优先级 ≤ 自身 + undispellable 跳过）
        const selfPrio = SKILL_TYPE_PRIORITY[skill.type];
        for (const t of pool) {
          removeBeneficialStatuses(ctx, t, selfPrio);
        }
        break;
      }
      case 'grant_cover': {
        // 援护（D 主动「援护友军单体，为其抵挡普通攻击」）：
        // cover 挂施法者自身（保护者），protectId = 战法有效距离内随机 1 名友军（不含自身）
        const candidates = allies.filter((u) => u.alive && u.general.id !== caster.general.id);
        const chosen =
          candidates.length > 0
            ? skillTargets(ctx, caster, candidates, skill.range, 'random_single')[0]
            : undefined;
        if (!chosen) break;
        inflictStatus(
          ctx,
          caster,
          { type: 'cover', duration: out.duration, protectId: chosen.general.id },
          skill.type,
          skill.id
        );
        break;
      }
      case 'schedule_strike': {
        // 道行险阻：把后续段排入延迟队列，目标下次行动开始前由施法者结算
        ctx.pendingStrikes ??= [];
        for (const t of pool) {
          if (!t.alive) continue;
          ctx.pendingStrikes.push({
            targetId: t.general.id,
            casterId: caster.general.id,
            skillId: skill.id,
            output: out.output,
          });
        }
        break;
      }
      case 'mark_deal_punish': {
        // 翕处还张：给 1~2 名敌军挂「下一次造成伤害后再受一次策略伤害」标记（目标独立于主段攻击）
        const rate =
          out.strategyScaled && out.growthRate != null
            ? roundRate(scaledValue(out.rate, out.growthRate, effectiveStat(caster, 'strategy')))
            : out.rate;
        const picks = skillTargets(ctx, caster, rampageAwarePool(ctx, caster, enemies), skill.range, 'group', out.groupCount ?? 2);
        ctx.dealPunishMarks ??= [];
        for (const t of picks) {
          if (!t.alive) continue;
          ctx.dealPunishMarks.push({
            holderId: t.general.id,
            casterId: caster.general.id,
            skillId: skill.id,
            rate,
          });
        }
        break;
      }
      case 'remove_debuffs':
        removeDebuffs(ctx, pool);
        break;
      case 'remove_by_source_skill_type': {
        // 辞后定朝：移除目标身上由指定来源战法类型施加的状态（有害 + 有益都移除）
        // 垒实迎击：debuffsOnly = true 时只移除**有害**状态（主动/追击带来的负面效果）
        const fromTypes = out.skillTypes;
        const isTarget = (s: Status) =>
          fromTypes.includes(s.sourceSkillType) &&
          !('undispellable' in s && s.undispellable) &&
          (!out.debuffsOnly || DEBUFF_TYPES.includes(s.type as StatusType));
        for (const t of pool) {
          if (!t.alive) continue;
          const removed = t.statuses.filter(isTarget);
          if (removed.length === 0) continue;
          for (const s of removed) {
            ctx.events.push({ type: 'status_expired', unitId: t.general.id, statusType: s.type });
          }
          t.statuses = t.statuses.filter((s) => !isTarget(s));
          ctx.events.push({
            type: 'status_changed',
            unitId: t.general.id,
            statusType: removed[0].type,
            detail: `移除 ${removed.length} 个由${fromTypes.map((x) => skillTypeName(x)).join('/')}战法带来的效果`,
          });
        }
        break;
      }
      case 'grant_evasion':
        for (const t of pool) {
          if (!t.alive) continue;
          inflictStatus(ctx, t, { type: 'evasion', stacks: out.stacks }, skill.type, skill.id);
        }
        break;
      case 'grant_damage_boost': {
        // 受生效谋略影响（effectiveStat，含持节镇西等谋略增益层）：
        // 实际增伤% = 基础 + 成长率×(生效谋略-80)，八舍九入后转小数（0.4 = 40%）
        const scaled = scaledValue(out.rate, out.growthRate, effectiveStat(caster, 'strategy'));
        const rate = roundRate(scaled) / 100;
        const direction = out.direction ?? 'taken';
        for (const t of pool) {
          if (!t.alive) continue;
          inflictStatus(ctx, t, { type: 'damage_boost', rate, duration: out.duration, direction, stack: out.stack }, skill.type, skill.id, caster.general.id);
        }
        break;
      }
      case 'morale_branch': {
        const threshold = out.threshold ?? 100;
        // compareTo:'caster'（望风而降 / 激水之疾 / 蓄盈待竭）：与施法者当前生效士气**相对**比较——
        // 目标士气**严格低于**施法者走 low（描述「若目标士气低于自身」的成立分支），
        // 不低于（含相等）走 high（用户 2026-09-19 确认「低于」= 严格小于）。
        // compareTo:'threshold'（缺省）：> threshold 走 high（盛气横凌 / 列营守险 / 胜负先征）。
        const casterMorale = effectiveMorale(caster);
        const pickHigh = (u: UnitState): boolean =>
          out.compareTo === 'caster'
            ? effectiveMorale(u) >= casterMorale
            : effectiveMorale(u) > threshold;
        // by:'caster'（列营守险「若自身士气高昂时，规避状态的目标变为我军全体」/ 胜负先征）：
        // 按施法者自身士气**整体判定一次**，对整个目标池执行选中分支
        // （逐目标判定会按目标数重复施加同一段状态，战报出现多条重复）
        if (out.by === 'caster') {
          const branch = pickHigh(caster) ? out.high : out.low;
          executeSkillOutputs(ctx, caster, skill, pool, branch);
          break;
        }
        // 缺省 'target'：逐目标按各自士气分支（盛气横凌 / 望风而降 / 激水之疾 / 蓄盈待竭）
        for (const t of pool) {
          if (!t.alive) continue;
          const branch = pickHigh(t) ? out.high : out.low;
          executeSkillOutputs(ctx, caster, skill, [t], branch);
        }
        break;
      }
      case 'positional_physical_damage': {
        const positioned = enemies.filter((t) => out.positions.includes(t.general.position) && t.alive && !elephantImmuneToCommand(skill.type, t));
        const source = out.source === 'self' ? caster : fastestAlly(allies, caster);
        if (!source) {
          rememberDamageTargets([]);
          break;
        }
        const rate = Array.isArray(out.rate) ? ctx.rng.intInclusive(out.rate[0], out.rate[1]) : out.rate;
        let attacked = false;
        const selectedIds: string[] = [];
        for (const raw of positioned) {
          if (!raw.alive) continue;
          const t = redirectPhysicalHit(ctx, raw);
          if (!t.alive) continue;
          // 不受敌方指挥战法影响（藤甲突击）：指挥战法伤害段对其整段跳过
          if (skill.type === 'command' && caster.side !== t.side && hasCommandImmune(ctx, t)) {
            ctx.events.push({ type: 'command_immune_blocked', unitId: t.general.id, skillId: skill.id });
            continue;
          }
          attacked = true;
          selectedIds.push(t.general.id);
          triggerStackBuff(ctx, source, t, 'physical');
          const atk = effectiveStat(source, 'attack');
          const def = physicalTargetDefense(source, t);
          const hit: DamageHitContext = { damageSource: 'skill', damageType: 'physical', skillType: skill.type, skillId: skill.id };
          const { causedMult, takenMult } = damageBoosts(ctx, source, t, hit);
          const counterReduce = out.ignoresTroopCounter ? 0 : troopCounterReduceOf(source, t);
          const reduce = sumReduce(ctx, t, hit, source) + counterReduce;
          const { damage, breakdown } = calcDamage(
            {
              damageType: 'physical',
              rate,
              attackerAttack: atk,
              attackerStrategy: source.general.strategy,
              attackerTroops: source.troops,
              targetDefense: def,
              targetStrategy: t.general.strategy,
              mult: buffMult(causedMult, takenMult, reduce),
            },
            ctx.rng
          );
          const capped = applyTroopCap(damage, t.troops);
          const posMods = collectDamageModifiers(ctx, source, t, true, hit, { ignoresTroopCounter: out.ignoresTroopCounter });
          ctx.events.push({
            type: 'damage',
            sourceId: source.general.id,
            creditToId: source.general.id === caster.general.id ? undefined : caster.general.id,
            targetId: t.general.id,
            skillId: skill.id,
            skillName: skill.name,
            damageType: 'physical',
            damage: capped,
            breakdown,
            modifiers: posMods,
          });
          applyDamage(ctx, t, capped, source, 'physical', 'skill', posMods, { skillType: skill.type });
        }
        rememberDamageTargets(selectedIds);
        if (attacked) consumeAttackCharges(ctx, source, { damageSource: 'skill', damageType: 'physical', skillType: skill.type });
        break;
      }
    }
  }
}

/** 主动战法：发动率判定 → 准备检查 → 目标选择 → 执行效果 */
/**
 * 未雨绸缪（200301·主动·目标自己）：下回合开始后 2 回合内，自身**下一次造成策略伤害的
 * 主动战法**发动后可**再次发动一次** —— 跳过准备回合、造成原战法 **50%** 的伤害与恢复效果。
 *
 * 实现：`repeat_strategy` 纯标记型状态（duration 2），在主动战法结算末尾消费。
 *   · 「造成策略伤害」= 该战法 output 里存在 `strategy_damage` 段（纯控制 / 纯 DoT 不触发）；
 *   · 再发动直接执行 output（**不经准备段与发动率判定** = 跳过准备回合）；
 *   · 数值按 50% 缩放（顶层 `rate` 与 DoT 的 `status.rate` 两层，口径同战法觉醒的缩放）；
 *   · 自身不触发（防自递归）。
 *
 * ⚠️ 待确认：官方同句另有「该战法造成的伤害无视目标 30000% 的谋略属性」—— 数值存疑
 *   （疑为未除量纲的显示值），且「该战法」指未雨绸缪自身还是被再次发动的原战法尚不明确，
 *   故**未建模**，留待与游戏内实测对照后再补。
 */
export function triggerRepeatStrategy(
  ctx: CombatContext,
  unit: UnitState,
  skill: Skill,
  enemies: UnitState[],
  _allies: UnitState[]
): void {
  if (skill.type !== 'active') return;
  if (skill.id === 'weiyu_choumou') return;
  const idx = unit.statuses.findIndex((s) => s.type === 'repeat_strategy');
  if (idx < 0) return;
  const outputs = 'output' in skill ? skill.output : undefined;
  if (!outputs || outputs.length === 0) return;
  // 「造成策略伤害的主动战法」判定必须**递归**：光武中兴的伤害藏在 random_pick → combo_tag 里、
  // 道行险阻藏在 schedule_strike 里 —— 旧实现只看顶层 `kind === 'strategy_damage'`，
  // 这两类战法永远不会再发动（用户 2026-10-21 报障 ①）。
  if (!hasStrategyDamageIn(outputs)) return;
  unit.statuses.splice(idx, 1);
  const outs = scaleRecastOutputs(outputs, { pct: 30, growth: 0.15 });
  ctx.events.push({
    type: 'skill_cast',
    unitId: unit.general.id,
    skillId: skill.id,
    skillName: skill.name,
    recastBy: '未雨绸缪',
    recastRate: 0.5,
  });
  executeSkillOutputs(ctx, unit, skill, enemies, outs, true);
}

/** 递归判定输出树里是否存在策略伤害段（含 random_pick / conditional / chance_group / combo_tag / morale_branch / schedule_strike） */
export function runPostActiveCastHooks(
  ctx: CombatContext,
  unit: UnitState,
  skill: Skill,
  opts: { allowRecast?: boolean } = {}
): void {
  const allowRecast = opts.allowRecast ?? true;
  const allies = unit.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
  const enemies = unit.side === 'my' ? ctx.enemyTeam : ctx.myTeam;
  triggerAfterFirstActiveCommands(ctx, unit);
  if (allowRecast) triggerAllyRecastCommands(ctx, unit, skill);
  if (!unit.alive) return;
  triggerPassiveAfterActive(ctx, unit);
  applyTreasureAfterActive(ctx, unit, skill);
  // 三军夺帅：成功发动主动战法后触发；奉令护蜀：本侧友军行动叠层
  triggerActHooks(ctx, unit);
  // 乘间击隙 / 勠力同心：主动战法成功发动后钩子（准备战法在释放时同样算发动）
  triggerCastKindHooks(ctx, unit, 'active', skill);
  triggerAfterEnemyActWatch(ctx, unit, 'active');
  // 尽言直谏：窗口监视（被加持的**战法槽**发动 → 下回合数量升级为 3）
  triggerAllySlotBoostWatch(ctx, unit, skill.id);
  // 未雨绸缪：自身下一次「造成策略伤害的主动战法」发动后再发动一次（50% 效果）
  if (allowRecast) triggerRepeatStrategy(ctx, unit, skill, enemies, allies);
}

/** 准备完成的战法自动发动 */
export function triggerAfterFirstActiveCommands(ctx: CombatContext, unit: UnitState): void {
  if (unit.firstActiveSucceededThisRound) return;
  unit.firstActiveSucceededThisRound = true;
  if (!unit.alive) return;
  const allies = unit.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
  const enemies = unit.side === 'my' ? ctx.enemyTeam : ctx.myTeam;
  for (const id of unit.general.commandSkillIds) {
    const skill = resolveSkill(ctx, id);
    if (skill?.type !== 'command' || skill.phase !== 'round') continue;
    // 主判定时机为 after_first_active 的走 skill.output；否则仅在声明了附加段（鸾凤和鸣）时执行
    const mainAfterFirstActive = skill.roundTrigger === 'after_first_active';
    const extraOutput = skill.afterFirstActiveOutput;
    if (!mainAfterFirstActive && !(extraOutput && extraOutput.length > 0)) continue;
    const side = skill.targetSide ?? 'ally';
    const pool = side === 'ally' ? allies : enemies;
    const mode = resolveCombatTargetMode(skill.targetMode, 'group');
    const selected = skillTargets(ctx, unit, pool, skill.range, mode, skill.groupCount);
    ctx.events.push({
      type: 'skill_cast',
      unitId: unit.general.id,
      skillId: skill.id,
      skillName: skill.name,
    });
    executeSkillOutputs(ctx, unit, skill, selected, mainAfterFirstActive ? skill.output : extraOutput);
  }
}

/**
 * 再次发动的输出缩放（赐剑长驱「造成原战法 50.0% 的伤害和恢复效果」）：
 * 只缩放**伤害/恢复类数值**——物理/策略/位置伤害 rate、代打定轨两率（recipientDamageByHigherStat）、
 * DoT rate（妖术/燃烧/恐慌/诅咒/引燃）、heal.rate、grant_first_aid.healRate；
 * 属性增减 / 控制 / 增减伤等非伤害恢复段保持原样。chance_group / random_pick / morale_branch 递归处理。
 * 说明：战法链（连环计 chainSkills）等元机制段不在本口径内（再次发动只缩放战法自身 output）。
 */
export function triggerAllyRecastCommands(
  ctx: CombatContext,
  actor: UnitState,
  cast: Skill,
  /** 追击战法再次发动的目标（追击由普攻命中触发，`executeSkillWithTargets` 不处理追击） */
  castTarget?: UnitState
): void {
  if (cast.type !== 'active' && cast.type !== 'pursuit') return; // 缺省只认主动（赐剑长驱）；正始之变含追击
  const team = actor.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
  const enemies = actor.side === 'my' ? ctx.enemyTeam : ctx.myTeam;
  for (const caster of team) {
    if (!caster.alive) continue; // 施法者兵力为 0 后不再生效
    for (const id of caster.general.commandSkillIds) {
      const skill = resolveSkill(ctx, id);
      if (skill?.type !== 'command' || !skill.allyRecast) continue;
      const cfg = skill.allyRecast;
      // 来源战法类型过滤（正始之变：主动 + 追击；缺省仅主动 = 赐剑长驱口径）
      const allowed = cfg.skillTypes ?? ['active'];
      if (!allowed.includes(cast.type)) continue;
      // 生效窗口（正始之变：敌军伤害达标后的那一回合内才生效；赐剑长驱未登记窗口 = 整场）
      if (!recastWindowActive(ctx, caster, skill)) continue;
      if (!cfg.everyCast) {
        ctx.allyRecastOnceKeys ??= new Set();
        const onceKey = `${ctx.currentRound}:${skill.id}:${caster.general.id}:${actor.general.id}`;
        if (ctx.allyRecastOnceKeys.has(onceKey)) continue;
        ctx.allyRecastOnceKeys.add(onceKey);
      }

      const base = roundRate(scaledValue(cfg.rate, cfg.growthRate ?? 0, effectiveStat(caster, 'strategy'))) / 100;
      const morale = effectiveMorale(caster);
      const rate = moraleTriggerRate(morale, base);
      const success = ctx.rng.chance(rate);
      ctx.events.push({
        type: 'skill_trigger',
        unitId: caster.general.id,
        targetId: actor.general.id,
        skillId: skill.id,
        skillName: skill.name,
        success,
        rate: Math.round(rate * 100),
        baseRate: Math.round(base * 100),
        morale,
      });
      if (!success) continue;
      // 再次发动：跳过所有准备回合（直接执行输出）、重选目标，伤害/恢复按 factor 缩放
      const recast = {
        ...(structuredClone(cast) as Skill),
        output: scaleDamageHealOutputs(cast.output, cfg.factor),
      } as Skill;
      if (cast.type === 'pursuit') {
        // 追击：重打同一目标（不重走普攻命中链）
        if (!castTarget || !castTarget.alive) continue;
        executeSkillOutputs(ctx, actor, recast, [castTarget], recast.output);
        triggerPursuitCastHooks(ctx, actor, recast, castTarget, false);
        continue;
      }
      executeSkillWithTargets(
        ctx,
        actor,
        recast,
        enemies,
        team,
        hasStatus(actor, 'rampage') ? mixedPool(ctx, actor) : enemies
      );
      // 「再次发动」也算一次【发动战法】（用户 2026-10-20 报障 2/3）：走完整钩子链，但不许再触发再次发动
      runPostActiveCastHooks(ctx, actor, recast, { allowRecast: false });
    }
  }
}

/**
 * 友军行动叠层（奉令护蜀）：本侧每次成功发动普攻 / 主动 / 追击后，给带 `allyActStacks` 被动的**其他**友军
 * 挂 / 叠加 1 层 `pending_stacks`（**不含行动者自身**——官方「任意友军」与「我军全体」措辞刻意区分，待复核）。
 * 每层数值在**首次叠层**时按持有者生效攻击 / 生效防御缩放后冻结（受攻击 / 受防御；成长率未确认时按基值）。
 */
export function triggerActHooks(ctx: CombatContext, actor: UnitState): void {
  triggerPassiveAfterAct(ctx, actor);
  triggerAllyActStacks(ctx, actor);
}

/** 叠 1 层待发（奉令护蜀）：首次叠层时冻结「每层增伤 / 每层减伤」，此后**增伤层与减伤层各 +1**
 *  （各自上限 maxStacks；用户 2026-10-19 口径：两段计数器独立，互不消耗）。 */
export function triggerPassiveAfterAct(ctx: CombatContext, unit: UnitState): void {
  if (!unit.alive) return;
  const enemies = unit.side === 'my' ? ctx.enemyTeam : ctx.myTeam;
  for (const id of unit.general.passiveSkillIds) {
    const skill = resolveSkill(ctx, id);
    if (skill?.type !== 'passive' || !skill.afterAct) continue;
    ctx.events.push({
      type: 'skill_cast',
      unitId: unit.general.id,
      skillId: skill.id,
      skillName: skill.name,
    });
    executeSkillOutputs(ctx, unit, skill, enemies, skill.afterAct.output);
  }
}

/**
 * 宝物「谋断」（掩日）：**第 N 次**发动需要准备的（主）主动战法时，跳过 1 个准备回合。
 * 时点：在 `jump_prep` 判定之前挂 `jump_prep(rate=1)`，本次发动即直接释放、不进准备。
 */
export function applyTreasureAfterActive(ctx: CombatContext, unit: UnitState, skill: Skill): void {
  const allies = unit.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
  const isMainSkill = !!unit.general.mainSkillId && skill.id === unit.general.mainSkillId;
  for (const u of allies) {
    if (!u.alive) continue;
    for (const s of [...u.statuses]) {
      if (s.type === 'treasure_after_main') {
        if (!isMainSkill || s.stacks >= s.maxStacks) continue;
        s.stacks += 1;
        inflictStatus(
          ctx,
          u,
          { type: 'damage_boost', rate: s.perStack, duration: 999, direction: 'caused', damageType: 'physical' },
          s.sourceSkillType,
          s.sourceSkillId,
          u.general.id,
        );
      } else if (s.type === 'treasure_ally_active_heal') {
        const key = `${u.general.id}:${s.sourceSkillId}`;
        ctx.treasureActiveCounters ??= new Map();
        const n = (ctx.treasureActiveCounters.get(key) ?? 0) + 1;
        ctx.treasureActiveCounters.set(key, n);
        if (n % s.every !== 0) continue;
        const before = u.troops;
        const healed = recoverTroops(ctx, u, calcHealAmount(u.troops, s.rate), u);
        if (healed > 0) {
          ctx.events.push({
            type: 'heal',
            sourceId: u.general.id,
            targetId: u.general.id,
            skillId: s.sourceSkillId,
            skillName: statusName('treasure_ally_active_heal') ?? s.sourceSkillId,
            amount: healed,
            before,
            after: u.troops,
          });
        }
      }
    }
  }
}

/**
 * 被动「发动主动战法后」触发（九伐中原）：**每次**主动战法成功释放后结算（不限本回合首次，
 * 与二类指挥 after_first_active 区分）。maxTriggers = 整场战斗可发动次数上限（九伐中原 9 次），
 * 计数走战法级计数器 ctx.afterActiveCounters（整场累计、不随回合重置）。
 * 目标池：交给 output 段的 targetMode 重选（缺省传入对侧全体存活作为兜底）。
 */
export function triggerPassiveAfterActive(ctx: CombatContext, unit: UnitState): void {
  if (!unit.alive) return;
  const enemies = unit.side === 'my' ? ctx.enemyTeam : ctx.myTeam;
  for (const id of unit.general.passiveSkillIds) {
    const skill = resolveSkill(ctx, id);
    if (skill?.type !== 'passive' || !skill.afterActive) continue;
    const cfg = skill.afterActive;
    // 每回合只触发一次（藤甲突击「每回合首次发动主动战法后」）
    if (cfg.oncePerRound) {
      ctx.afterActiveRoundKeys ??= new Set();
      const rk = `${ctx.currentRound}:${skill.id}:${unit.general.id}`;
      if (ctx.afterActiveRoundKeys.has(rk)) continue;
      ctx.afterActiveRoundKeys.add(rk);
    }
    if (cfg.maxTriggers != null) {
      ctx.afterActiveCounters ??= new Map();
      const key = `${unit.general.id}:${skill.id}`;
      const used = ctx.afterActiveCounters.get(key) ?? 0;
      if (used >= cfg.maxTriggers) continue;
      ctx.afterActiveCounters.set(key, used + 1);
    }
    ctx.events.push({
      type: 'skill_cast',
      unitId: unit.general.id,
      skillId: skill.id,
      skillName: skill.name,
    });
    executeSkillOutputs(ctx, unit, skill, enemies, cfg.output);
  }
}

export function executeSkillWithTargets(
  ctx: CombatContext,
  unit: UnitState,
  skill: Skill,
  enemies: UnitState[],
  allies: UnitState[],
  attackPool: UnitState[]
): void {
  if (skill.type === 'pursuit') {
    // 追击战法由普攻命中触发，不在此处理
    return;
  }
  // 发动率递减计数：本战法实际释放一次（威力上即「发动一次」，准备主动在释放时计一次）
  if (skill.triggerRateDecayPerCast) {
    ctx.skillCastCounters ??= new Map();
    const key = `${unit.general.id}:${skill.id}`;
    ctx.skillCastCounters.set(key, (ctx.skillCastCounters.get(key) ?? 0) + 1);
  }

  const targetMode = skill.targetMode;
  let targets: UnitState[];
  if (targetMode === 'self') {
    targets = [unit];
  } else {
    // 暴走：战法目标不分敌我（含友军/敌军）
    const rampage = hasStatus(unit, 'rampage');
    // 增益类效果（清 debuff / 上规避 / 治疗 / 正向属性 buff）作用于友军（非暴走时）。
    // 负值属性 buff（debuff，amount<0）作用于敌军；target:'self' 的输出只作用于施法者自身，不决定战法整体目标池
    const selfBuff = skill.output.some(
      (o) =>
        o.kind !== 'positional_physical_damage' &&
        o.kind !== 'morale_branch' &&
        o.kind !== 'random_pick' &&
        o.kind !== 'chance_group' &&
        o.kind !== 'conditional' &&
        o.kind !== 'detonate_sorcery_marks' &&
        o.kind !== 'grant_cover' &&
        o.kind !== 'mark_deal_punish' &&
        o.kind !== 'mark_position_snipe' &&
        o.kind !== 'schedule_strike' &&
        o.kind !== 'combo_tag' &&
        o.target !== 'self' &&
        // 单输出已覆盖目标池的 heal/inflict 不决定战法整体目标（利兵谋胜：伤敌 + 治友）
        !('targetSide' in o && o.targetSide) &&
        (o.kind === 'remove_debuffs' ||
          o.kind === 'grant_evasion' ||
          o.kind === 'heal' ||
          (o.kind === 'inflict_status' &&
            (Array.isArray(o.status) ? o.status : [o.status]).some(
              (st) =>
                (st.type === 'attack_buff' && (st.amount ?? 0) > 0) ||
                (st.type === 'defense_buff' && (st.amount ?? 0) > 0) ||
                (st.type === 'strategy_buff' && (st.amount ?? 0) > 0) ||
                (st.type === 'speed_buff' && (st.amount ?? 0) > 0) ||
                st.type === 'damage_reduce' ||
                st.type === 'evasion'
            )))
    );
    // targetSide 覆盖：'enemy'=对敌施放（闭月等防御减益）、'ally'=对友施放；缺省按启发式
    const targetSide = 'targetSide' in skill ? skill.targetSide : undefined;
    // 暴走：**一切需要选取目标**的战法效果都敌我不分（用户 2026-10-18 二次口径：
    // 治疗 / 增益 / 二类指挥同样如此 —— 例：乐进【奋疾先登】被挂暴走后会砍到队友）。
    // 唯一例外是 `targetMode:'self'` 与段级 `target:'self'`：不选目标，恒为自身。
    const rampageMixed = rampage;
    const pool =
      // 敌我同池（率尔方雅「对自身以外的随机 3 名武将」）：双方存活单位、不含施法者自身
      skill.targetPool === 'mixed'
        ? mixedPool(ctx, unit)
        : rampageMixed
          ? attackPool
          : targetSide === 'enemy'
          ? enemies
          : targetSide === 'ally'
            ? allies
            : rampage
              ? attackPool
              : selfBuff
                ? allies
                : enemies;
    targets = skillTargets(ctx, unit, pool, skill.range, targetMode, skill.groupCount ?? 2);
    // 战法级「目标数 +1」（五兵之烈【弓】）：选目标阶段掷一次（士气修正 + skill_trigger），
    // 命中则从「战法有效距离内、未选中」的存活单位中随机补 1 个；本次发动的全部输出段共用扩大后的池。
    const bonus = skill.bonusGroupTargets;
    if (bonus && outputConditionMatches(ctx, unit, bonus.condition)) {
      const morale = effectiveMorale(unit);
      const rate = moraleTriggerRate(morale, bonus.rate);
      const success = ctx.rng.chance(rate);
      ctx.events.push({
        type: 'skill_trigger',
        unitId: unit.general.id,
        skillId: skill.id,
        skillName: skill.name,
        success,
        rate: Math.round(rate * 100),
        baseRate: Math.round(bonus.rate * 100),
        morale,
      });
      const picked = new Set(targets.map((t) => t.general.id));
      const candidates = unitsInSkillRange(ctx, unit, pool, skill.range).filter(
        (u) => !picked.has(u.general.id)
      );
      if (success && candidates.length > 0 && targets.length > 0) {
        targets = [...targets, candidates[ctx.rng.int(candidates.length)]];
      }
    }
  }

  ctx.events.push({
    type: 'skill_target',
    unitId: unit.general.id,
    skillId: skill.id,
    targetIds: targets.map((t) => t.general.id),
  });
  if (targets.length === 0) return;
  if (skill.teamTroopFilter && !teamPassesTroopFilter(
    unit.side === 'my' ? ctx.myTeam : ctx.enemyTeam,
    skill.teamTroopFilter
  )) return;
  // 阵营条件（合纵连横）：我军出战 3 将阵营两两不同，否则整次不生效
  if (skill.teamFactionDistinct && !teamFactionsDistinct(unit.side === 'my' ? ctx.myTeam : ctx.enemyTeam)) return;
  // 阵营条件（面和心阋）：我军出战 3 将阵营不完全相同（至少两名不同），否则整次不生效
  if (skill.teamFactionNotAllSame && !teamFactionsNotAllSame(unit.side === 'my' ? ctx.myTeam : ctx.enemyTeam)) return;
  // 兵系条件（形兵之极）：我军出战 3 将兵系两两不同，否则整次不生效
  if (skill.teamTroopDistinct && !teamTroopsDistinct(unit.side === 'my' ? ctx.myTeam : ctx.enemyTeam)) return;
  // 基础攻击距离条件（计险远近）：我军出战 3 将基础攻击距离两两不同，否则整次不生效
  if (skill.teamAttackRangeDistinct && !teamAttackRangesDistinct(unit.side === 'my' ? ctx.myTeam : ctx.enemyTeam)) return;
  // 性别条件（美人计）：我军出战 3 将须全为指定性别，否则整次不生效
  if (skill.teamGenderFilter && !teamGendersMatch(unit.side === 'my' ? ctx.myTeam : ctx.enemyTeam, skill.teamGenderFilter)) return;

  ctx.events.push({
    type: 'skill_cast',
    unitId: unit.general.id,
    skillId: skill.id,
    skillName: skill.name,
  });
  executeSkillOutputs(ctx, unit, skill, targets);
  // 每次成功发动后计数 +1（及锋而试 / 自擅江表**段级**递增；结算中读到的即此前发动次数）
  if (skill.damageRatePerCast != null || hasRatePerCastSegment(skill.output)) {
    ctx.skillCastCounters ??= new Map();
    const key = `${unit.general.id}:${skill.id}`;
    ctx.skillCastCounters.set(key, (ctx.skillCastCounters.get(key) ?? 0) + 1);
  }
}

/** 追击战法：普攻命中后，对命中目标执行 */
export function triggerPursuitCastHooks(
  ctx: CombatContext,
  unit: UnitState,
  skill: Skill,
  castTarget?: UnitState,
  allowRecast = true
): void {
  if (allowRecast) triggerAllyRecastCommands(ctx, unit, skill, castTarget);
  // 三军夺帅：成功发动追击战法后触发；奉令护蜀：本侧友军行动叠层
  triggerActHooks(ctx, unit);
  // 乘间击隙 / 勠力同心：追击战法成功发动后钩子
  triggerCastKindHooks(ctx, unit, 'pursuit', skill);
}

// ─── 普通攻击 ───

/** 普通攻击选敌：被挑衅时强制打挑衅者，否则在攻击距离内随机。
 *  ⚠️ 援护（cover）**不在这里**结算 —— 它必须发生在「本次普攻真正确定打谁」之后（`dealAttack`）。
 *     旧实现放在本函数里，只覆盖「随机选中的那个目标恰好被保护」这一条路径；
 *     连击第二刀 / 追击 / 分兵 / 劲弩横扫这些路径会绕过援护
 *     （2026-10-17 用户报障：连击第二刀不受援护影响、追击目标不跟随援护者）。
 *  挑衅：攻击者身上有 taunt 状态 → 强制普攻挑衅者（targetId）。
 *  暴走：目标池改为敌我全体（不含自己）——攻击距离内没有敌军时仍会照常普攻友军
 *     （用户 2026-10-19 报障：曹彰在大营、敌军只剩大营，攻击距离 2 内的我军前锋/中军可被打）。
 *  援护：`cover` 状态挂在**保护者**身上、`protectId` 指向被保护者（缺省 = 援护友军全体）；
 *        保护者只能从**受击方队伍**里找（`findCoverGuard`），绝不可是攻击者自家队友。 */
export function triggerFirstAidOnHurt(ctx: CombatContext, target: UnitState): void {
  // 致死一击（兵力已归零）或已阵亡：不判定急救，避免「打死又复活」
  if (!target.alive || target.troops <= 0) return;
  const aids = target.statuses.filter((s) => s.type === 'first_aid') as Extract<Status, { type: 'first_aid' }>[];
  for (const aid of aids) {
    ctx.firstAidCounters ??= [];
    const counter = ctx.firstAidCounters.find((c) => c.skillId === aid.sourceSkillId && c.casterId === aid.sourceUnitId);
    if (!counter) continue; // 计数器缺失（单元测试直构状态）：不触发
    // 触发率受施法者士气修正（一类指挥生效几率，如 50% × 士气系数 1.12 = 56%）
    const rate = moraleTriggerRate(casterMorale(ctx, aid.sourceUnitId), counter.rate / 100);
    if (!ctx.rng.chance(rate)) continue; // 触发率判定（皇裔流离 50%）

    const skill = resolveSkill(ctx, aid.sourceSkillId);
    // 恢复值 = floor(round(单位伤害(施法者挂上时兵力)) × 恢复率/100 × (1+恢复提高))：
    // 恢复率与施法者兵力均在挂上时冻结（十面埋伏《率土秘卷一》）；直构状态（无 healTroops）回退目标当前兵力
    const amount = calcHealAmount(aid.healTroops ?? target.troops, aid.healRate);
    if (hasStatus(target, 'siege')) {
      // 围困：无法回复兵力（判定成功但恢复被拦截，仍计生效次数）
      ctx.events.push({
        type: 'siege_blocked',
        unitId: target.general.id,
        skillId: aid.sourceSkillId,
      });
    } else {
      const before = target.troops;
      // 伤兵机制：恢复只能从伤兵池扣除（死亡兵力不可恢复；受伤即刻入池，受击恢复立即可用）
      const healed = recoverTroops(ctx, target, amount, castUnit(ctx, aid.sourceUnitId));
      if (healed > 0) {
        ctx.events.push({
          type: 'heal',
          sourceId: aid.sourceUnitId,
          targetId: target.general.id,
          skillId: aid.sourceSkillId,
          skillName: skill?.name ?? aid.sourceSkillId,
          amount: healed,
          before,
          after: target.troops,
        });
      }
    }
    // 总生效次数 +1；每达到 triggerUpEvery 次 → 触发率 +triggerUpIncrement（可叠加：50→55→60…）
    counter.triggerCount += 1;
    if (aid.triggerUpEvery > 0 && counter.triggerCount % aid.triggerUpEvery === 0) {
      counter.rate += aid.triggerUpIncrement;
      ctx.events.push({
        type: 'status_inflicted',
        unitId: target.general.id,
        statusType: 'first_aid',
        detail: `持续型急救生效几率提升至 ${counter.rate}%（累计生效 ${counter.triggerCount} 次）`,
      });
    }
  }
}

/** 百分比钳制到 [0, 100]（伤兵机制的两个固定率共用） */
export function applyOnHealEffect(
  ctx: CombatContext,
  caster: UnitState,
  skill: Skill,
  cfg: OnHealConfig,
  victim: UnitState
): void {
  ctx.events.push({
    type: 'skill_cast',
    unitId: caster.general.id,
    skillId: skill.id,
    skillName: skill.name,
  });
  if (cfg.applyTo === 'self') {
    executeSkillOutputs(ctx, caster, skill, [caster], cfg.output);
    return;
  }
  if (cfg.applyTo === 'victim') {
    executeSkillOutputs(ctx, caster, skill, [victim], cfg.output);
    return;
  }
  const team = caster.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
  const allies = team.filter((a) => a.alive);
  executeSkillOutputs(ctx, caster, skill, allies, cfg.output);
}

/**
 * 受恢复触发（赏顺伐逆）：`recoverTroops` 实际恢复 > 0 后判定。
 * 群体奶再走 `recoverTroops` 时由 `resolvingHealHooks` 防重入，避免自己奶自己再套一层。
 */
export function triggerOnHeal(ctx: CombatContext, target: UnitState): void {
  if (ctx.resolvingHealHooks) return;
  ctx.resolvingHealHooks = true;
  try {
    const all = ctx.myTeam.concat(ctx.enemyTeam);
    for (const caster of all) {
      const ids = [...caster.general.commandSkillIds, ...caster.general.passiveSkillIds];
      for (const id of ids) {
        const skill = resolveSkill(ctx, id);
        if (!skill || (skill.type !== 'command' && skill.type !== 'passive') || !skill.onHeal) continue;
        const cfg = skill.onHeal;
        if (!caster.alive && !skill.retainAfterDeath) continue;
        if (!matchOnHealVictim(cfg, caster, target)) continue;
        const rolled = rollOnHeal(ctx, caster, cfg);
        if ((cfg.rate ?? 1) < 1) {
          ctx.events.push({
            type: 'skill_trigger',
            unitId: caster.general.id,
            targetId: target.general.id,
            skillId: skill.id,
            skillName: skill.name,
            success: rolled.success,
            rate: Math.round(rolled.rate * 100),
            baseRate: Math.round(rolled.baseRate * 100),
            morale: effectiveMorale(caster),
          });
        }
        if (!rolled.success) continue;
        applyOnHealEffect(ctx, caster, skill, cfg, target);
      }
    }
  } finally {
    ctx.resolvingHealHooks = false;
  }
}

/** 恢复兵力（heal/持续急救统一入口）：配置了伤兵机制时只能从伤兵池恢复——死亡兵力（totalDead）不可恢复，
 *  实际恢复量 = min(请求量, 伤兵池剩余, 兵力缺口) 且扣减伤兵池；
 *  未配置机制（直接构造 ctx 的单元测试）时保持旧行为：恢复只受兵力上限限制。
 *  已阵亡或兵力已为 0 时返回 0（不可复活）。
 *  实际恢复 > 0 后走 `triggerOnHeal`（主动奶 / 持续急救 / 休整共用）。
 *
 *  **「恢复提高效果统一入口」**：请求量在算 recoverable 之前先按携带者的 `heal_boost` 状态加成 ——
 *  `demand = floor(amount × (1 + Σheal_boost.rate))`。这是全引擎唯一收口处（主动 heal / 休整 rest /
 *  持续急救 first_aid / 每回合恢复 recoverEachRound / 代打 healSource 均经此函数），
 *  故新状态 heal_boost（勇挚刚毅「受到恢复效果提升」）只需在这里加一次，所有恢复途径统一受益。 */
export function recoverTroops(ctx: CombatContext, target: UnitState, amount: number, caster?: UnitState): number {
  // 已阵亡（兵力 0）不可被急救/休整/主动恢复复活
  if (!target.alive || target.troops <= 0) return 0;
  // 受恢复方（heal_boost）+ 施法方（宝物 仁心/矜节 heal_out_boost）两边加成，统一收口
  // 另加宝物「不懈」：自身每低于初始兵力 stepPct%（缺省 15%）→ 受到的恢复效果提升 perStep（多档累加）
  const lostPct = target.general.maxTroops > 0
    ? ((target.general.maxTroops - target.troops) / target.general.maxTroops) * 100
    : 0;
  const lowTroopsBoost = target.statuses
    .filter((s): s is Extract<Status, { type: 'heal_low_troops' }> => s.type === 'heal_low_troops')
    .reduce((a, s) => a + Math.floor(lostPct / (s.stepPct ?? 15)) * s.perStep, 0);
  const boost =
    target.statuses.filter((s) => s.type === 'heal_boost').reduce((a, s) => a + s.rate, 0) +
    (caster ? caster.statuses.filter((s) => s.type === 'heal_out_boost').reduce((a, s) => a + s.rate, 0) : 0) +
    lowTroopsBoost;
  const demand = boost > 0 ? Math.floor(amount * (1 + boost)) : amount;
  const pool = ctx.woundedMortality ? Math.min(target.wounded, target.general.maxTroops - target.troops) : target.general.maxTroops - target.troops;
  const recoverable = Math.max(0, Math.min(demand, pool));
  if (recoverable > 0) {
    target.troops += recoverable;
    if (ctx.woundedMortality) target.wounded -= recoverable;
  }
  if (recoverable > 0 && caster) applyTreasureHealOnTarget(ctx, caster, target);
  if (recoverable > 0) triggerOnHeal(ctx, target);
  return recoverable;
}

/** 宝物「济世」：携带者每造成一次恢复 → 被恢复者获得一条「受到伤害降低」（**无限叠加**，下一次受伤后全部清空） */
export function applyTreasureHealOnTarget(ctx: CombatContext, caster: UnitState, target: UnitState): void {
  for (const s of caster.statuses) {
    if (s.type !== 'heal_trigger_reduce') continue;
    inflictStatus(
      ctx,
      target,
      { type: 'damage_reduce', rate: s.rate, duration: 999, stack: true, consumeOnHurt: true },
      s.sourceSkillType,
      s.sourceSkillId,
      caster.general.id,
    );
  }
}

export function triggerDealExtraStrike(ctx: CombatContext, source: UnitState, target: UnitState): void {
  for (const id of source.general.passiveSkillIds) {
    const skill = resolveSkill(ctx, id);
    const cfg = skill?.type === 'passive' ? skill.dealExtraStrike : undefined;
    if (!skill || !cfg) continue;
    const morale = effectiveMorale(source);
    const rate = moraleTriggerRate(morale, cfg.chance);
    const success = ctx.rng.chance(rate);
    ctx.events.push({
      type: 'skill_trigger',
      unitId: source.general.id,
      targetId: target.general.id,
      skillId: skill.id,
      skillName: skill.name,
      success,
      rate: Math.round(rate * 100),
      baseRate: Math.round(cfg.chance * 100),
      morale,
    });
    if (!success) continue;
    executeSkillOutputs(ctx, source, skill, [target], cfg.output);
  }
}

/**
 * 避锐消耗后的附加效果（疲兵沮意「避锐效果生效后有 50% 几率令敌军单体陷入燃烧状态（伤害率 150%，
 * 受谋略），持续 1 回合，并使其后续受到疲兵沮意的燃烧伤害伤害率提升 80%，可叠加至战斗结束」）：
 * 由消耗该层的施法者按 `avoidOnConsume.chance` 判定（士气修正，同 actLayer 口径），命中则对
 * **战法距离内随机敌军单体**结算 output —— 燃烧与「受到本战法燃烧伤害提升」同源叠层落在同一目标。
 */
export function triggerAvoidConsume(ctx: CombatContext, status: Extract<Status, { type: 'avoid_charge' }>): void {
  const skill = resolveSkill(ctx, status.sourceSkillId);
  if (skill?.type !== 'command' || !skill.avoidOnConsume) return;
  const caster = status.sourceUnitId ? castUnit(ctx, status.sourceUnitId) : undefined;
  if (!caster) return;
  const enemies = caster.side === 'my' ? ctx.enemyTeam : ctx.myTeam;
  const pool = skillTargets(ctx, caster, rampageAwarePool(ctx, caster, enemies), skill.range, 'random_single');
  if (pool.length === 0) return;
  const target = pool[0];
  const morale = effectiveMorale(caster);
  const rate = moraleTriggerRate(morale, skill.avoidOnConsume.chance);
  const success = ctx.rng.chance(rate);
  ctx.events.push({
    type: 'skill_trigger',
    unitId: caster.general.id,
    targetId: target.general.id,
    skillId: skill.id,
    skillName: skill.name,
    success,
    rate: Math.round(rate * 100),
    baseRate: Math.round(skill.avoidOnConsume.chance * 100),
    morale,
  });
  if (!success) return;
  executeSkillOutputs(ctx, caster, skill, [target], skill.avoidOnConsume.output);
}

export function triggerIgniteOnHurt(ctx: CombatContext, target: UnitState): void {
  const ignites = target.statuses.filter((s): s is Extract<Status, { type: 'ignite' }> => s.type === 'ignite');
  if (ignites.length === 0) return;
  // 先移除标记（一次性），再结算伤害（结算伤害走 applyDamage 不会再触发本标记）
  target.statuses = target.statuses.filter((s) => s.type !== 'ignite');
  for (const ignite of ignites) {
    dealDotDamage(ctx, target, ignite);
    if (!target.alive) break;
  }
}

/** 受击触发妖术（破凰「条件妖术」）：携带者每受到 1 次伤害额外引发 1 次妖术伤害
 *  （挂上时冻结 stored，滞后触发），charges 递减、用尽即移除；
 *  与 remaining 持续回合两者先到先失效。
 *  结算前**临时移除本标记**再打伤害——否则本次妖术伤害走 applyDamage 会再次触发本标记，
 *  一次受击就把剩余次数全部吃掉（对照 ignite 一次性标记的「先移除再结算」）。 */
export function triggerSorceryMarkOnHurt(ctx: CombatContext, target: UnitState): void {
  const marks = target.statuses.filter(
    (s): s is Extract<Status, { type: 'sorcery' }> => s.type === 'sorcery' && s.onHurt === true
  );
  for (const mark of marks) {
    if (!target.alive) break;
    const left = (mark.charges ?? 0) - 1;
    target.statuses = target.statuses.filter((x) => x !== mark);
    dealDotDamage(ctx, target, mark);
    if (!target.alive) break;
    if (left > 0) {
      mark.charges = left;
      target.statuses.push(mark);
    } else {
      ctx.events.push({ type: 'status_expired', unitId: target.general.id, statusType: 'sorcery' });
    }
  }
}

/**
 * 受击判定标记（举义诛暴「敌军群体受到下 2 次伤害时，都有 50.0% 几率陷入怯战、犹豫、混乱、暴走状态之一」）：
 * 携带者每次实际扣兵后消耗 1 次机会、各掷一次判定（走施法者士气修正，逐次发 skill_trigger / skill_trigger 同口径）；
 * 命中则从 `controls` 随机 1 种控制挂给携带者（持续 `controlDuration` 回合，走 inflictStatus 的常规冲突规则）。
 * 与破凰的条件妖术同型：**先消耗次数再判定**，判定失败也消耗；用尽即移除，不按回合递减。
 * 控制施加不产生伤害 → 无递归风险。
 */
export function triggerHurtControlMark(ctx: CombatContext, target: UnitState): void {
  const marks = target.statuses.filter(
    (s): s is Extract<Status, { type: 'hurt_control' }> => s.type === 'hurt_control'
  );
  for (const mark of marks) {
    if (!target.alive) break;
    const caster = mark.sourceUnitId ? castUnit(ctx, mark.sourceUnitId) : undefined;
    const morale = caster ? effectiveMorale(caster) : 100;
    // 施法者已阵亡时仍保留标记（战法已发动），按基础率判定（士气缺省 100）
    const rate = moraleTriggerRate(morale, mark.rate);
    const success = ctx.rng.chance(rate);
    ctx.events.push({
      type: 'skill_trigger',
      unitId: caster?.general.id ?? target.general.id,
      targetId: target.general.id,
      skillId: mark.sourceSkillId,
      skillName: resolveSkill(ctx, mark.sourceSkillId)?.name ?? mark.sourceSkillId,
      success,
      rate: Math.round(rate * 100),
      baseRate: Math.round(mark.rate * 100),
      morale,
    });
    if (success && mark.controls.length > 0) {
      const pick = mark.controls[ctx.rng.int(mark.controls.length)];
      inflictStatus(
        ctx,
        target,
        { type: pick, duration: mark.controlDuration },
        mark.sourceSkillType,
        mark.sourceSkillId,
        mark.sourceUnitId
      );
    }
    const left = mark.charges - 1;
    if (left > 0) {
      mark.charges = left;
    } else {
      target.statuses = target.statuses.filter((x) => x !== mark);
      ctx.events.push({ type: 'status_expired', unitId: target.general.id, statusType: 'hurt_control' });
    }
  }
}

/**
 * 普攻触发动摇（威震逍遥「使敌军群体陷入动摇状态，发动或受到普通攻击后产生一定逃兵（伤害率 125.0%），
 * 该效果最多生效 2 次，持续 2 回合」）：携带者**发动**普攻（`normalAttack` 收尾）
 * 或**受到**普攻（`applyDamage` 实际扣兵后）时各触发 1 次逃兵，`charges` 次用尽即移除。
 * 与「行动时每回合跳伤」的既有动摇（`unrest` 缺省口径）互不影响；跳伤可被规避（张辽【追加】另行豁免）。
 */
export function triggerUnrestOnBasic(ctx: CombatContext, unit: UnitState): void {
  const marks = unit.statuses.filter(
    (s): s is Extract<Status, { type: 'unrest' }> => s.type === 'unrest' && s.triggerOnBasic === true
  );
  for (const mark of marks) {
    if (!unit.alive) break;
    const left = (mark.charges ?? 0) - 1;
    unit.statuses = unit.statuses.filter((x) => x !== mark);
    dealDotDamage(ctx, unit, mark);
    if (!unit.alive) break;
    if (left > 0) {
      mark.charges = left;
      unit.statuses.push(mark);
    } else {
      ctx.events.push({ type: 'status_expired', unitId: unit.general.id, statusType: 'unrest' });
    }
  }
}

/**
 * 属性下降触发恐慌（袭屯夺气「在被成功施加属性下降效果时损失一定兵力（伤害率 87%），最多生效 4 次，
 * **每种属性单独计算**」；官方原文是恐慌 DoT，不是动摇）：携带者被施加攻击/防御/谋略/速度**下降**状态时
 * （`inflictStatusCore` 属性分支在「成功施加之前」调用，与举贤决机 `triggerOnAttrChange` 同点），
 * 逐条 `triggerOnAttrDown` 恐慌各跳 1 次；每种属性独立计数（`chargesPerAttr`，缺省 4），该属性用尽后
 * 不再触发（恐慌本体仍保留到 `remaining` 到期）。跳伤沿用「挂上时冻结」的 stored 伤害（同 DoT 口径）。
 */
export function triggerPanicOnAttrDown(ctx: CombatContext, unit: UnitState, attrType: StatusType): void {
  const marks = unit.statuses.filter(
    (s): s is Extract<Status, { type: 'panic' }> => s.type === 'panic' && s.triggerOnAttrDown === true
  );
  for (const mark of marks) {
    if (!unit.alive) break;
    const per = mark.chargesPerAttr ?? 4;
    const counts = (mark.attrDownCounts ??= {});
    if ((counts[attrType] ?? 0) >= per) continue;
    counts[attrType] = (counts[attrType] ?? 0) + 1;
    dealDotDamage(ctx, unit, mark);
  }
}

/**
 * 「每受到 N 次伤害」触发（蛮王御众）：受伤者携带 `hurtEvery` 的被动时累计受击次数，
 * 每满 `hits` 次对携带者（施法者）结算一次该配置的 output。
 * 调用点：`applyDamage` 扣兵后、受击 hook（triggerOnHurt）之后，外层包 `ctx.resolvingHurtHooks`
 * ——触发段打出的伤害不再回灌计数/受击钩子（防递归）。
 */
export function triggerPassiveHurtEvery(ctx: CombatContext, victim: UnitState): void {
  for (const id of victim.general.passiveSkillIds) {
    const skill = resolveSkill(ctx, id);
    if (skill?.type !== 'passive' || !skill.hurtEvery) continue;
    ctx.hurtEveryCounters ??= new Map();
    const key = `${victim.general.id}:${skill.id}`;
    const count = (ctx.hurtEveryCounters.get(key) ?? 0) + 1;
    ctx.hurtEveryCounters.set(key, count);
    if (count % skill.hurtEvery.hits !== 0) continue;
    ctx.events.push({
      type: 'skill_exec',
      unitId: victim.general.id,
      detail: `【${victim.general.name}】执行来自【${victim.general.name}】的【${skill.name}】效果（累计受到 ${count} 次伤害）！`,
    });
    let outputs = skill.hurtEvery.output;
    if (skill.id === 'manwang_yuzhong') {
      const allies = (victim.side === 'my' ? ctx.myTeam : ctx.enemyTeam).filter((a) => a.general.id !== victim.general.id);
      const top = highestStatAlly(allies, 'attack');
      const troop = top?.general.secondaryTroop;
      if (troop && MANWANG_TROOPS.has(troop)) {
        outputs = outputs.map((o) =>
          o.kind === 'physical_damage' && typeof o.rate === 'number' ? { ...o, chance: 1, rate: o.rate + 120 } : o
        );
      }
    }
    executeSkillOutputs(ctx, victim, skill, [victim], outputs);
  }
}

/**
 * 受击触发的「来源距离」上限：`sourceMaxDistance`（官方「受到 N 距离内敌军的伤害」）记的是**战法面板距离**，
 * 实际可达距离随 `skill_range_buff`（合纵连横「我军全体战法距离 +1」）与二级兵种「骑射」同幅增长 ——
 * 与 `target.skillRangeOf` 同一口径（用户 2026-10-17 报障：典韦经战法距离 +1 达 3 距离，仍反击不到敌方大营）。
 * 例：舍身卫主 range 2 / sourceMaxDistance 2，+1 后判定上限 3。
 */
export function triggerOnHurt(
  ctx: CombatContext,
  victim: UnitState,
  source?: UnitState,
  damageType?: DamageType,
  damageSource?: 'basic' | 'skill',
  timing: 'before_damage' | 'after_damage' = 'after_damage'
): { thisHitReduce: number; evasionBlocked: boolean } {
  const none = { thisHitReduce: 0, evasionBlocked: false };
  if (ctx.resolvingHurtHooks) return none;
  ctx.resolvingHurtHooks = true;
  /** 剩余伤害系数，多条 thisHitReduce 各自乘算 (1 − rate) */
  let remaining = 1;
  let evasionBlocked = false;
  try {
    const all = ctx.myTeam.concat(ctx.enemyTeam);
    for (const caster of all) {
      const ids = [...caster.general.commandSkillIds, ...caster.general.passiveSkillIds];
      for (const id of ids) {
        const skill = resolveSkill(ctx, id);
        if (!skill || (skill.type !== 'command' && skill.type !== 'passive') || !skill.onHurt) continue;
        if (!passesCasterPosition(skill, caster)) continue; // 站位条件（潜谋远计：仅前锋/中军生效）
        if (!caster.alive && !skill.retainAfterDeath) continue;
        const cfgs = Array.isArray(skill.onHurt) ? skill.onHurt : [skill.onHurt];
        for (const cfg of cfgs) {
          const hookTiming = cfg.timing ?? 'after_damage';
          if (hookTiming !== timing) continue;
          if (cfg.damageSource === 'basic' && damageSource === 'skill') continue;
          if (cfg.startRound != null && ctx.currentRound < cfg.startRound) continue;
          if (cfg.endRound != null && ctx.currentRound > cfg.endRound) continue;
          if (!matchOnHurtVictim(ctx, skill, cfg, caster, victim)) continue;
          // 站位条件（美人计：仅前锋）
          if (cfg.victimPositions && !cfg.victimPositions.includes(victim.general.position)) continue;
          if (cfg.damageKind && damageType && cfg.damageKind !== damageType) continue;
          if (cfg.onlyIfActed && !victim.hasActedThisRound) continue;
          // 攻击距离门槛（雪奋短兵：攻击距离 ≤1 后不再触发「受击 50% 规避」）
          if (cfg.casterAttackRangeAbove != null && attackRangeOf(caster) <= cfg.casterAttackRangeAbove) continue;
          if (cfg.onlyIfSourceTauntsVictim) {
            if (!source || !source.alive) continue;
            if (!source.statuses.some((s) => s.type === 'taunt' && s.targetId === victim.general.id)) continue;
          }
          if (cfg.applyTo === 'source' || cfg.sourceMaxDistance != null) {
            if (!source || !source.alive || source.side === caster.side) continue;
            // 上限一律走 `onHurtSourceMaxDistance`：显式声明的按声明，没声明的按携带者攻击距离
            // （2026-11-29：原来没声明就不判定，导致 2 距离的将站大营也能反击 3 距离外的敌人）
            if (distanceBetween(ctx, caster, source) > onHurtSourceMaxDistance(caster, skill, cfg)) continue;
          }
          if (cfg.oncePerRound) {
            ctx.hurtOnceKeys ??= new Set();
            const key = `${ctx.currentRound}:${skill.id}:${caster.general.id}:${victim.general.id}`;
            if (ctx.hurtOnceKeys.has(key)) continue;
            ctx.hurtOnceKeys.add(key);
          }
          // 兵力阈值（持玺兴兵：「若其兵力低于初始兵力 50%」）——判定受伤者实时兵力
          if (cfg.troopRatio && !troopRatioMatches(victim, cfg.troopRatio)) continue;
          // 整场触发次数上限（持玺兴兵：「该效果共可触发 3 次」）——按「战法 × 施法者」整场累计
          if (cfg.maxTriggers != null) {
            ctx.hurtTriggerCounters ??= new Map();
            const tKey = `${caster.general.id}:${skill.id}`;
            if ((ctx.hurtTriggerCounters.get(tKey) ?? 0) >= cfg.maxTriggers) continue;
          }
          // 首次受击必触发，且额外触发 1 次（疮痍累身：
          // 「首次受到伤害时，该效果必定触发且额外触发1次」）
          let guaranteedFirst = false;
          if (cfg.firstGuaranteed) {
            ctx.hurtFirstKeys ??= new Set();
            const firstKey = `${skill.id}:${caster.general.id}:${victim.general.id}`;
            if (!ctx.hurtFirstKeys.has(firstKey)) {
              ctx.hurtFirstKeys.add(firstKey);
              guaranteedFirst = true;
            }
          }
          const rolls = (cfg.rolls ?? 1) + (guaranteedFirst ? 1 : 0);
          for (let i = 0; i < rolls; i++) {
            const rolled = rollOnHurt(ctx, caster, skill, cfg);
            // 首次必中：覆盖判定结果，但 rate/baseRate 仍取原值供战报显示
            const hitOk = guaranteedFirst || rolled.success;
            if ((cfg.rate ?? 1) < 1 || cfg.rateStrategyScaled) {
              ctx.events.push({
                type: 'skill_trigger',
                unitId: caster.general.id,
                targetId: victim.general.id,
                skillId: skill.id,
                skillName: skill.name,
                success: hitOk,
                rate: Math.round(rolled.rate * 100),
                baseRate: Math.round(rolled.baseRate * 100),
                morale: effectiveMorale(caster),
              });
            }
            if (!hitOk) continue;
            if (cfg.maxTriggers != null) {
              ctx.hurtTriggerCounters ??= new Map();
              const tKey = `${caster.general.id}:${skill.id}`;
              ctx.hurtTriggerCounters.set(tKey, (ctx.hurtTriggerCounters.get(tKey) ?? 0) + 1);
            }
            // 官方口径（疮痍累身）：自带 output 的受击战法在每次触发时先出一行
            // 「【周泰】执行来自【周泰】的【疮痍累身】效果！」——仅此类战法推送，
            // 盲侯/陷储/同仇等「output 落在战法整体」的既有受击战法事件流不变（零回归）
            if (cfg.output && cfg.output.length > 0) {
              ctx.events.push({
                type: 'skill_exec',
                unitId: victim.general.id,
                detail: `【${victim.general.name}】执行来自【${caster.general.name}】的【${skill.name}】效果！`,
              });
            }
            if (timing === 'before_damage') {
              if (cfg.thisHitReduce != null) remaining *= 1 - cfg.thisHitReduce;
              const outs = cfg.output;
              if (outs && outs.length > 0) {
                applyOnHurtEffect(ctx, caster, skill, cfg, victim, source);
                if (outs.some((o) => o.kind === 'grant_evasion')) {
                  if (consumeEvasion(ctx, victim, source?.general.id ?? '')) {
                    evasionBlocked = true;
                    return { thisHitReduce: 1 - remaining, evasionBlocked: true };
                  }
                }
              }
            } else {
              applyOnHurtEffect(ctx, caster, skill, cfg, victim, source);
              // 施法者自身落点（持玺兴兵：「同时自身攻击、谋略属性下降 30」）
              if (cfg.selfOutput && cfg.selfOutput.length > 0) {
                executeSkillOutputs(ctx, caster, skill, [caster], cfg.selfOutput);
              }
            }
          }
        }
      }
    }
  } finally {
    ctx.resolvingHurtHooks = false;
  }
  return { thisHitReduce: 1 - remaining, evasionBlocked };
}

/** 受击触发：受伤者是否匹配战法 victim 侧（含一类指挥 locked 锁定目标） */
export function applyOnHurtEffect(
  ctx: CombatContext,
  caster: UnitState,
  skill: Skill,
  cfg: OnHurtConfig,
  victim: UnitState,
  source?: UnitState
): void {
  if (cfg.applyTo === 'steal') {
    if (!source || !cfg.steal || source.general.id === victim.general.id) return;
    const stats = cfg.steal.stats;
    const pick = stats[ctx.rng.int(stats.length)];
    const type = STEAL_STAT_TYPE[pick];
    inflictStatus(ctx, source, { type, amount: -cfg.steal.amount, duration: cfg.steal.duration }, skill.type, skill.id, caster.general.id);
    inflictStatus(ctx, victim, { type, amount: cfg.steal.amount, duration: cfg.steal.duration }, skill.type, skill.id, caster.general.id);
    return;
  }

  if (cfg.maxStacks && (cfg.applyTo === 'victim' || cfg.applyTo === 'source')) {
    const dest = cfg.applyTo === 'source' ? source : victim;
    if (!dest) return;
    const existing = dest.statuses.find((s) => s.type === 'damage_boost' && s.sourceSkillId === skill.id);
    const stacks = existing && 'stacks' in existing ? (existing.stacks ?? 1) : 0;
    if (stacks >= cfg.maxStacks) return;
  }

  ctx.events.push({
    type: 'skill_cast',
    unitId: caster.general.id,
    skillId: skill.id,
    skillName: skill.name,
  });

  if (cfg.applyTo === 'skill_targets') {
    const enemies = caster.side === 'my' ? ctx.enemyTeam : ctx.myTeam;
    const targetMode = 'targetMode' in skill ? skill.targetMode : 'group';
    const mode =
      targetMode === 'single' ||
      targetMode === 'nearest' ||
      targetMode === 'random_single' ||
      targetMode === 'farthest' ||
      targetMode === 'group' ||
      targetMode === 'all'
        ? targetMode
        : 'group';
    const targets = skillTargets(ctx, caster, rampageAwarePool(ctx, caster, enemies), skill.range, mode, 'groupCount' in skill ? skill.groupCount : 2);
    executeSkillOutputs(ctx, caster, skill, targets, cfg.output);
    return;
  }

  if (cfg.applyTo === 'source') {
    if (!source || !source.alive) return;
    executeSkillOutputs(ctx, caster, skill, [source], cfg.output);
    return;
  }

  if (cfg.applyTo === 'victim') {
    executeSkillOutputs(ctx, caster, skill, [victim], cfg.output);
    return;
  }

  if (cfg.applyTo === 'allies_within') {
    const team = victim.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
    const within = cfg.withinDistance ?? 1;
    const allies = team.filter((a) => {
      if (!a.alive && a.general.id !== victim.general.id) return false;
      if (sameSideDistance(ctx, victim, a) > within) return false;
      if (!cfg.maxStacks) return true;
      const existing = a.statuses.find((s) => s.type === 'damage_boost' && s.sourceSkillId === skill.id);
      const stacks = existing && 'stacks' in existing ? (existing.stacks ?? 1) : 0;
      return stacks < cfg.maxStacks;
    });
    if (allies.length === 0) return;
    executeSkillOutputs(ctx, caster, skill, allies, cfg.output);
  }
}

/**
 * 普攻实际扣兵后结算反击：按 dealAttack 同口径对来源打攻击。
 * 调用方须已设 `resolvingHurtHooks`，使本次 applyDamage 不再套 before/after/counter。
 * 不消耗 counter 状态。
 */
export function settleCounterOnHurt(ctx: CombatContext, holder: UnitState, attacker: UnitState): void {
  // 宝物「强击」：攻击方在前 N 回合内普通攻击不触发反击
  if (attacker.statuses.some((s) => s.type === 'no_retaliate' && s.remaining > 0)) return;
  const counters = holder.statuses.filter(
    (s): s is Extract<Status, { type: 'counter' }> => s.type === 'counter'
  );
  for (const status of counters) {
    if (!attacker.alive) break;
    const atk = effectiveStat(holder, 'attack');
    const def = physicalTargetDefense(holder, attacker);
    const hit: DamageHitContext = { damageSource: 'skill', damageType: 'physical', skillType: 'command' };
    const { causedMult, takenMult } = damageBoosts(ctx, holder, attacker, hit);
    // 反击在受击钩子内嵌套结算（`ctx.resolvingHurtHooks`）——applyDamage 的避锐消耗段不执行，
    // 因此这里也排除避锐，避免「入池减伤但不扣层」的免费减伤。
    const reduce =
      sumReduce(ctx, attacker, hit, holder, { excludeAvoidCharge: true }) + troopCounterReduceOf(holder, attacker);
    const { damage, breakdown } = calcDamage(
      {
        damageType: 'physical',
        rate: status.rate,
        attackerAttack: atk,
        attackerStrategy: holder.general.strategy,
        attackerTroops: holder.troops,
        targetDefense: def,
        targetStrategy: attacker.general.strategy,
        mult: buffMult(causedMult, takenMult, reduce),
      },
      ctx.rng
    );
    const capped = applyTroopCap(damage, attacker.troops);
    const retMods = collectDamageModifiers(ctx, holder, attacker, true, hit, { includeAvoid: false });
    ctx.events.push({
      type: 'damage',
      sourceId: holder.general.id,
      creditToId: holder.general.id,
      targetId: attacker.general.id,
      skillId: status.sourceSkillId,
      skillName: resolveSkill(ctx, status.sourceSkillId)?.name ?? status.sourceSkillId,
      damageType: 'physical',
      damage: capped,
      breakdown,
      modifiers: retMods,
    });
    applyDamage(ctx, attacker, capped, holder, 'physical', 'skill', retMods);
  }
}

/**
 * 扣减目标兵力并走受击钩子（急救 / 引燃 / onHurt）。
 * @param damageType 本次伤害类型；缺省不按 `onHurt.damageKind` 过滤，旧调用保持原行为
 * @param damageSource 伤害来源；缺省不传或 `'basic'` 均匹配 `onHurt.damageSource==='basic'`，仅明确 `'skill'` 被拒绝
 */
/**
 * 援护（移花接木 / 疮痍累身）：受击者为友军时，由同阵营带 cover 状态且存活的单位代为承受。
 * 官方口径为「为其抵挡普通攻击」——仅普攻伤害转移，战法伤害不转移；援护者不援护自己。
 */
export function applyDamage(
  ctx: CombatContext,
  target: UnitState,
  damage: number,
  source?: UnitState,
  damageType?: DamageType,
  damageSource?: 'basic' | 'skill',
  /** 本次伤害的增减伤归因（避锐治气累计净幅度用；缺省不累计——如分摊/结转等无归因路径） */
  modifiers?: DamageModifiers,
  /**
   * 本次伤害的完整判定上下文（`dotType` / `skillType` / `skillId`）——两个来源合并：
   *   ① 计险远近「每回合首次攻击或策略攻击」的**消耗记账**需要 `dotType`（DoT 跳伤不得消耗「首次攻击」额度）；
   *   ② 极火佐攻「下 1 次主动战法伤害提升」的次数消耗需要 `skillType`。
   * 缺省时退化为 `{damageSource, damageType}`。
   */
  hit?: DamageHitContext
): void {  // 已阵亡单位不再吃伤害、不再走急救（阻止伤兵池膨胀后被救回）
  if (!target.alive) return;
  if ((hit?.dotType === 'burning' || hit?.dotType === 'ignite') && target.general.secondaryTroop === '藤甲兵') {
    inflictStatus(ctx, target, { type: 'rampage', duration: 2 }, 'passive', 'trait_tengjia');
  }
  // 七擒七纵：我军前 N 次受到伤害实例的规避判定（共享计数；判定成败都消耗 1 次，第 N 次后惩罚）
  if (source && source.side !== target.side && resolveInstanceGuard(ctx, target, 'damage')) return;
  // 援护代受：被援护者的普攻转由援护者承接（战报记 cover 事件，原目标本次不受伤害）。
  // 嵌套结算（反击/引爆）不再次转移，避免与 ctx.resolvingHurtHooks 下的二次 applyDamage 打架。
  if (damageSource === 'basic' && !ctx.resolvingHurtHooks) {
    const guard = findCoverGuard(ctx, target);
    if (guard) {
      const coverStatus = guard.statuses.find((s) => s.type === 'cover');
      ctx.events.push({
        type: 'cover',
        unitId: guard.general.id,
        targetId: target.general.id,
        skillId:
          coverStatus && 'sourceSkillId' in coverStatus ? coverStatus.sourceSkillId : undefined,
      });
      target = guard;
    }
  }
  /** 本段 thisHitReduce 合计（缺省 0）；嵌套 applyDamage 跳过 before/after */
  let reduceRate = 0;
  if (!ctx.resolvingHurtHooks) {
    const before = triggerOnHurt(ctx, target, source, damageType, damageSource, 'before_damage');
    if (before.evasionBlocked) return;
    reduceRate = before.thisHitReduce;
    // 避锐（疲兵沮意）：受到伤害前消耗 1 层，令**该次**伤害降低对应档位（受谋略，施加时冻结）。
    // 分档口径：攻击伤害吃 perStackRate、策略伤害吃 perStackRateStrategy
    // （客户端是两个独立机制位 effect 522 受攻击伤害降低 / 524 受策略攻击伤害降低；缺省档位回退到攻击档）
    // 口径（用户 2026-10-17）：减伤属**增减伤字段**（`buffMult` 单一总和池），由 `sumReduce` 计入、
    // `collectDamageModifiers` 归因并打 `avoidUnitId` → 这里**只消耗层数，不再二次乘算**；
    // 非池化路径（DoT 冻结跳伤 / 伤害分摊 / 延迟结算 / 直接调用，没有 `avoidUnitId`）保留旧口径单独乘算。
    const avoid = target.statuses.find(
      (s): s is Extract<Status, { type: 'avoid_charge' }> => s.type === 'avoid_charge' && s.stacks > 0
    );
    const pooledAvoidUnitId = modifiers?.avoidUnitId;
    if (avoid) {
      const perStack = (damageType === 'strategy' ? avoid.perStackRateStrategy : undefined) ?? avoid.perStackRate;
      // 池内避锐归属**另一名单位**（援护改判等）：本次已被那份避锐减过，不重复消耗/乘算
      if (pooledAvoidUnitId === undefined) {
        reduceRate += perStack;
      }
      if (pooledAvoidUnitId === undefined || pooledAvoidUnitId === target.general.id) {
        avoid.stacks -= 1;
        ctx.events.push({
          type: 'status_changed',
          unitId: target.general.id,
          statusType: 'avoid_charge',
          detail:
            `避锐效果生效（剩余 ${avoid.stacks} 层），本次伤害降低 ${Math.round(perStack * 100)}%` +
            (pooledAvoidUnitId === undefined ? '' : '（计入增减伤）'),
        });
        if (avoid.stacks <= 0) {
          target.statuses = target.statuses.filter((x) => x !== avoid);
          ctx.events.push({ type: 'status_expired', unitId: target.general.id, statusType: 'avoid_charge' });
        }
        triggerAvoidConsume(ctx, avoid);
      }
    }
  }
  let incoming = Math.round(Math.max(0, damage) * (1 - reduceRate));
  // 伤害分摊（言出必克「为友军全体分摊一次 50% 受到的策略伤害」/ 雅虑适时「同心…分摊 15%」）：
  // 同侧携带 damage_share 的友军按 rate 立即替受击者承担（自身扣兵、受击者少扣）；分摊出去的伤害
  // 不再被二次分摊（resolvingDamageShare 防递归）。「分摊」= 受击主体仍承担剩余部分（待拍板项按字面解读）。
  if (!ctx.resolvingDamageShare && !ctx.sealResolving) {
    const team = target.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
    const sharers = team.filter((u) => {
      if (!u.alive || u === target) return false;
      return u.statuses.some(
        (s): s is Extract<Status, { type: 'damage_share' }> =>
          s.type === 'damage_share' && (s.damageKind == null || s.damageKind === (damageType ?? 'physical'))
      );
    });
    if (sharers.length > 0) {
      ctx.resolvingDamageShare = true;
      try {
        // 各分摊者按**原始伤害**计算（雅虑适时：其余每名同心武将各分摊 15%），逐个扣减受击者的待扣量
        const baseIncoming = incoming;
        for (const sharer of sharers) {
          if (incoming <= 0) break;
          const st = sharer.statuses.find(
            (s): s is Extract<Status, { type: 'damage_share' }> =>
              s.type === 'damage_share' && (s.damageKind == null || s.damageKind === (damageType ?? 'physical'))
          );
          if (!st || (st.charges != null && st.charges <= 0)) continue;
          // 各份独立四舍五入可能超过总额（101 的两个 50% = 51 + 51）。
          // 最后一份最多承担剩余伤害，避免 incoming 变负、原目标反而加兵。
          const transfer = Math.min(incoming, sharer.troops, Math.round(baseIncoming * st.rate));
          if (transfer <= 0) continue;
          if (st.charges != null) {
            st.charges -= 1;
            if (st.charges <= 0) {
              sharer.statuses = sharer.statuses.filter((x) => x !== st);
              ctx.events.push({ type: 'status_expired', unitId: sharer.general.id, statusType: 'damage_share' });
            }
          }
          ctx.events.push({
            type: 'share_damage',
            unitId: sharer.general.id,
            targetId: target.general.id,
            skillId: st.sourceSkillId,
            amount: transfer,
          });
          applyDamage(ctx, sharer, transfer, undefined, damageType, 'skill');
          incoming -= transfer;
        }
      } finally {
        ctx.resolvingDamageShare = false;
      }
    }
  }
  // 本次伤害的完整判定上下文（调用方给的 dotType/skillType/skillId 优先，显式入参补 damageSource/damageType）
  const hitCtx: DamageHitContext = { ...(hit ?? {}), damageSource, damageType };
  let actual = Math.min(incoming, target.troops);
  // 玉玺（僭号天子）：我方受到的伤害按比例转入玉玺账本，本回合不从受击者扣兵（回合开始结转给持有者）。
  // 结转结算自身置 ctx.sealResolving → 不再被玉玺转移（防自循环）。
  if (!ctx.sealResolving && ctx.sealLedgers && ctx.sealLedgers.length > 0) {
    const seal = findSealLedger(ctx, target);
    const holder = seal ? castUnit(ctx, seal.casterId) : undefined;
    const cfg = seal ? resolveSkill(ctx, seal.skillId) : undefined;
    const transfer = cfg?.type === 'command' ? cfg.sealTransfer : undefined;
    if (seal && holder && transfer && actual > 0) {
      const rate =
        roundRate(scaledValue(transfer.rate, transfer.growthRate ?? 0, effectiveStat(holder, 'defense'))) / 100;
      const diverted = Math.min(actual, Math.round(actual * rate));
      if (diverted > 0) {
        seal.carried += diverted;
        actual -= diverted;
      }
    }
  }
  target.troops -= actual;
  if (target.troops <= 0) target.troops = 0;
  // 给刚推入的动兵力事件补「结算后兵力」（战报在伤害数字后显示「（剩余 N）」）；
  // 补在受击钩子之前 → 该值=本次伤害结算后的兵力，不含随之触发的急救恢复
  annotateAfterTroops(ctx, target);
  const lethal = target.troops <= 0;
  // 伤兵机制（v0.15 修正）：受击损失按**固定**直接死亡率即时拆分——每 100 点伤害直接死亡 `deathRate`
  // （默认 5）点（永久损失，不可恢复），其余入伤兵池（可恢复，池跨回合累计）。
  // 死亡按受伤量结算，治疗不冲减死亡（避免高恢复队伍在战场上太过逆天）。
  // 配置了机制即入池（deathRate=0 时全部为伤兵）；未配置（直接构造 ctx）不启用。
  // 按实际扣减量拆分（溢出伤害不入池），避免致死溢出把伤兵池撑爆后再被急救拉回。
  // 池的每回合阵亡（默认 14%）不在受击时结算，由 `decayWoundedPool` 在每回合开始时统一结算。
  if (ctx.woundedMortality && actual > 0) {
    const dead = Math.round((actual * clampPercent(ctx.woundedMortality.deathRate)) / 100);
    const wounded = actual - dead;
    if (wounded > 0) target.wounded += wounded;
    target.totalDead += dead;
  }
  if (actual > 0) {
    // 「上次行动阶段造成伤害的目标」记账（持刀从武）：只记录**当前正在行动的单位本人**打出的伤害，
    // 且以实际扣兵（actual>0）为准；DoT 跳伤 / 反击 / 玉玺结转等非其行动阶段者不计入。
    if (source && ctx.actingUnitId === source.general.id) {
      ctx.actDamageTargets ??= [];
      if (!ctx.actDamageTargets.includes(target.general.id)) ctx.actDamageTargets.push(target.general.id);
    }
    // 造成伤害按份衰减（抚民励德）：携带者造成伤害后其自身属性/减伤 −1/4
    if (source) decayOnDealStatuses(ctx, source);
    // 天子诏令：点名目标回合内累计受击达阈值 → 追加受伤提升 + 全属性下降
    decreePunish(ctx, target);
    // 本次伤害的完整判定上下文由外层统一构造（hitCtx）
    // 单位累计造成伤害（七擒七纵「造成伤害累计最高的敌军单体」）与敌军伤害计数（正始之变）
    if (source) {
      ctx.damageDealtTotals ??= new Map();
      ctx.damageDealtTotals.set(source.general.id, (ctx.damageDealtTotals.get(source.general.id) ?? 0) + actual);
      noteEnemyDamageThreshold(ctx, source);
    }
    // 全队累计伤害门槛（徽言龙凤）：本侧造成伤害即计数，达到门槛激活光环
    if (source) noteTeamDamage(ctx, source);
    // 攻心 / 士气降低（心战为上）：我军对敌军造成伤害后的监听（伤害值 = 本次实际扣兵）
    if (source) triggerHealOnDamageCommands(ctx, source, target, actual, damageType);
    consumeTakenCharges(target, hitCtx);
    decayFifthsOnHit(ctx, target, hitCtx);
    // 宝物「济世」：下一次受到伤害后全部层数清空（本次伤害已计入）
    consumeNextHitReduce(ctx, target);
    // 避锐治气：受击「增减伤净幅度」累计（实际扣兵 > 0 才计；每满 50% 判定一次）
    if (modifiers) noteTakenMagnitude(ctx, target, modifiers);
    // 受击叠层（凤仪亭）：实际扣兵后自身增伤 +1 层（上限 maxStacks）
    hurtStackBoostStatuses(ctx, target);
    // 造成伤害叠层（宝物「善战」）：实际扣兵后攻击方自身增伤 +1 层（上限 maxStacks）
    if (source) dealStackBoostStatuses(ctx, source);
    // 奉令护蜀：受到实际伤害后只清**减伤层**（本次减伤已被 sumReduce 计入；增伤层保留）
    consumePendingReduceStacks(ctx, target);
    // 百战无怯：造成伤害后 +1 层（封顶）
    gainStacksReduceOnDeal(ctx, source);
    // 每回合首次造成伤害后（以直报怨）：对本次伤害目标结算 output
    if (source) triggerDealFirstPerRound(ctx, source, target);
    // 造成伤害后再受一次策略伤害（翕处还张）：命中标记即结算并消耗
    if (source) triggerDealPunish(ctx, source);
    // 友军造成匹配伤害后同源叠层（久战熟谋）
    if (source) triggerAllyDealStack(ctx, source, damageType);
    // 自身造成「攻击伤害」后叠层（selfPhysBoost.onDealPhysical）：DoT 逃兵（动摇）不是攻击，不计入
    if (source && damageType === 'physical' && !hit?.dotType) {
      for (const id of source.general.passiveSkillIds) {
        const skill = resolveSkill(ctx, id);
        if (skill?.type === 'passive' && skill.selfPhysBoost?.onDealPhysical) {
          applySelfPhysBoost(ctx, source, skill);
        }
      }
    }
    // 百战无怯：受到伤害（实际扣兵）后 −1 层并恢复（0 层不掉不回血）；致死一击不回血
    if (target.alive) loseStacksReduceOnEvent(ctx, target);
    // 兵力阈值首次跨越（甚陷不惧）：受击实际扣兵后逐档检查
    triggerTroopThresholdBuff(ctx, target);
    // 友军兵力阈值首次跨越（鏖兵卫主）：大营兵力跌破 90%/70%/50% → 携带者援护 + 自身下 2 次受伤大幅降低
    triggerAllyTroopThreshold(ctx, target);
    // 自身造成伤害后追加打击（京观垒冢）：对同一目标额外发动一次攻击或策略攻击（不递归回灌）
    if (source && source.alive && !ctx.resolvingDealStrike) {
      ctx.resolvingDealStrike = true;
      try {
        triggerDealExtraStrike(ctx, source, target);
      } finally {
        ctx.resolvingDealStrike = false;
      }
    }
  }
  // 受击引燃（火势风威）：受到伤害时额外引发一次燃烧（触发后移除标记）
  triggerIgniteOnHurt(ctx, target);
  // 受到普通攻击后（威震逍遥）：动摇跳 1 次逃兵（仅实际扣兵时判定）
  if (actual > 0 && damageSource === 'basic') triggerUnrestOnBasic(ctx, target);
  // 受击触发妖术（破凰「条件妖术」）：受到伤害时额外引发一次妖术伤害（charges 次用尽移除）
  triggerSorceryMarkOnHurt(ctx, target);
  // 受击判定（举义诛暴）：实际扣兵后逐个标记掷 50% 判控制（纯状态变更，不产生二次伤害，无需防重入）
  if (actual > 0) triggerHurtControlMark(ctx, target);
  // 持续型急救：仅非致死（扣兵后仍有兵力）可触发；兵力归零立即阵亡，不得复活
  if (!lethal && target.alive && target.troops > 0) {
    triggerFirstAidOnHurt(ctx, target);
  }
  // 受击触发战法（盲侯/陷储/同仇/缓师）：在阵亡标记前判定，致死一击仍可反击
  if (actual > 0) triggerOnHurt(ctx, target, source, damageType, damageSource);
  // 宝物·受击叠层（不屈/破浪）与首次受击规避（避险）——纯状态变更，不产生二次伤害
  if (actual > 0) updateTreasureOnHurt(ctx, target);
  // 宝物「穿影」：造成方对敌军打出攻击伤害后累计计数（纯状态变更，不产生二次伤害）
  if (actual > 0 && source && source.alive && source !== target && isAttackHitForProc(hitCtx)) {
    updateTreasureOnAttackHit(ctx, source);
  }
  // 宝物「强固」/ 计险远近：本次扣兵后标记「本回合已用」（仅对本次真的吃到该减伤的伤害类型生效）
  if (actual > 0) markFirstHitReduceUsed(ctx, target, hitCtx);
  // 每受到 N 次伤害触发（蛮王御众）：包一层 resolvingHurtHooks，触发段的伤害不再回灌计数/受击钩子
  if (!ctx.resolvingHurtHooks && actual > 0) {
    ctx.resolvingHurtHooks = true;
    try {
      triggerPassiveHurtEvery(ctx, target);
    } finally {
      ctx.resolvingHurtHooks = false;
    }
  }
  // 反击：after_damage 已清 resolvingHurtHooks，必须再包一层，避免反击段重入 before/after/counter
  if (
    !ctx.resolvingHurtHooks &&
    actual > 0 &&
    damageSource === 'basic' &&
    source &&
    source.alive &&
    source !== target
  ) {
    ctx.resolvingHurtHooks = true;
    try {
      settleCounterOnHurt(ctx, target, source);
    } finally {
      ctx.resolvingHurtHooks = false;
    }
  }
  // 忠克猛烈：目标每受到 1 次攻击伤害 → 标记施法者追加 1 次攻击（最多 2 次）。
  // 动摇（物理 DoT）的逃兵不是「攻击伤害」，不计入。
  // 同样包一层 resolvingHurtHooks：追加攻击段不再触发受击/反击/引燃等二次钩子（防循环）
  if (!ctx.resolvingHurtHooks && actual > 0 && damageType === 'physical' && !hit?.dotType) {
    ctx.resolvingHurtHooks = true;
    try {
      settleRetaliateOnHurt(ctx, target);
    } finally {
      ctx.resolvingHurtHooks = false;
    }
  }
  if (target.troops <= 0 && target.alive) {
    target.alive = false;
    ctx.events.push({
      type: 'unit_dead',
      unitId: target.general.id,
      name: target.general.name,
      side: target.side,
    });
  }
}

/**
 * 忠克猛烈：携带者每受到 1 次**攻击伤害**（普攻 / 攻击战法 / 反击均可），由标记施法者对其追加 1 次攻击
 * （伤害率 rate，无视兵种相克与目标防御 —— 与该战法主动段同口径），每个标记最多 maxTriggers 次。
 */
export function settleRetaliateOnHurt(ctx: CombatContext, target: UnitState): void {
  const marks = target.statuses.filter(
    (s): s is Extract<Status, { type: 'retaliate' }> => s.type === 'retaliate',
  );
  for (const mark of marks) {
    if (!target.alive) return;
    const caster = castUnit(ctx, mark.sourceUnitId);
    const skill = resolveSkill(ctx, mark.sourceSkillId);
    if (!caster || !caster.alive || !skill) continue;
    executeSkillOutputs(ctx, caster, skill, [target], [
      { kind: 'physical_damage', rate: mark.rate, ignoresTroopCounter: true, ignoresDefense: true },
    ]);
    mark.triggers += 1;
    if (mark.triggers >= mark.maxTriggers) {
      target.statuses = target.statuses.filter((s) => s !== mark);
    }
  }
}

/**
 * 忠克猛烈：施法者下一次行动开始时，清除其施加的「受击追加攻击」标记（官方「直到陈到下回合行动前」）。
 * 标记挂在目标身上，故不能走目标自己的 markStatusesOnActStart，需要在**施法者**行动时全局清扫。
 */
