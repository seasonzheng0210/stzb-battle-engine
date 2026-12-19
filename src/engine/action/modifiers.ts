/**
 * 数值层：伤害与减伤计算 / 增伤减伤修饰 / 次数消耗
 * ---------------------------------------------------------------------------
 * 由 `scripts/tmp_split_action.mjs` 从 `engine/action.ts` 按**依赖层级**自动切出（P0-2 纯移动）。
 * 本层 26 个块 / 1462 行，块文本逐字节照搬，未改写。
 */
import type {
  CommandSkill,
  CreateStatus,
  DamageBreakdown,
  DamageTargetPick,
  DotStoredDamage,
  DotType,
  OnHurtConfig,
  Skill,
  SkillOutput,
  SkillType,
  Status,
  StatusType,
  TroopRatioCond,
  UnitState,
} from '../types';
import {
  calcDamage,
  scaledValue,
  roundRate,
  sumRates,
  buffMult,
  calcHealAmount,
  applyIgnoreDef,
} from '../formulas';
import {
  traitCombatModifiers,
  type TraitCombatContext,
} from '../secondaryTroop';
import {
  isTreasureSource,
  treasureLabel,
} from '../treasure-source';
import {
  isChenshouSource,
  chenshouLabel,
} from '../chenshou-source';
import {
  nearestEnemy,
  distanceBetween,
  POSITION_INDEX,
  unitsInSkillRange,
} from '../target';
import {
  troopCounterReduceOf,
  moraleTriggerRate,
  remainingFromDuration,
  CombatContext,
  castUnit,
  ATTR_STAT_KIND,
  formatAttrChangeDetail,
  ActEndCountingStatus,
  expiresAtRoundEnd,
  resolveSkill,
  getStatus,
  damageKindText,
  SKILL_TYPE_PRIORITY,
  effectiveMorale,
  DamageHitContext,
  statusName,
} from './base';
import {
  rampageAwarePool,
  isNextActTickStatus,
  removeBeneficialStatuses,
  effectiveStat,
  statusMatchesHit,
  lightCavalryAttackLeft,
  countLightCavalryAttack,
  consumePendingStacksBy,
} from './status';

export function pickStatUnit(
  pool: UnitState[],
  stat: 'attack' | 'defense' | 'strategy',
  mode: 'highest' | 'lowest'
): UnitState[] {
  if (pool.length === 0) return [];
  const best = pool.reduce((cur, u) => {
    const better =
      mode === 'highest'
        ? effectiveStat(u, stat) > effectiveStat(cur, stat)
        : effectiveStat(u, stat) < effectiveStat(cur, stat);
    return better ? u : cur;
  });
  return [best];
}

/**
 * 兵种克制减伤率（加算进增减伤单一总和）——含**二级兵种改写**：
 *  - 未转换 → 基础相克（被克制方 0.3 减伤）；
 *  - 长枪兵 → 克骑（骑打枪 0.3）、对骑增伤（枪打骑 −0.3）、被弓克（弓打枪 −0.3、枪打弓 0.3）；
 *  - 其余高级兵种 → 沿用基础兵系相克。
 * 负数 = 该次伤害提高（负减伤），由 buffMult 单一总和模型自动抵消。
 */
export function pickEnemyByDamageTargetPick(
  ctx: CombatContext,
  caster: UnitState,
  enemies: UnitState[],
  range: number,
  pick: DamageTargetPick
): UnitState[] {
  const pool = pick === 'lowest_defense' ? enemies.filter((u) => u.alive) : unitsInSkillRange(ctx, caster, enemies, range);
  // 攻击属性最高（无距离限定，取全部存活敌军）：裸衣鏖战「挑衅攻击属性最高的敌军单体」
  if (pick === 'highest_attack') {
    const alive = enemies.filter((u) => u.alive);
    if (alive.length === 0) return [];
    return [alive.reduce((best, u) => (effectiveStat(u, 'attack') > effectiveStat(best, 'attack') ? u : best))];
  }
  if (pool.length === 0) return [];
  if (pick === 'lowest_troops_in_range') {
    return [pool.reduce((best, u) => (u.troops < best.troops ? u : best))];
  }
  const stat = pick === 'lowest_strategy_in_range' ? 'strategy' : 'defense';
  return [
    pool.reduce((best, u) => (effectiveStat(u, stat) < effectiveStat(best, stat) ? u : best)),
  ];
}

/**
 * 开场上阵兵种集合是否 ⊆ allowed（不论 alive）。
 * **按有效兵系**判定：二级兵种转换后取该二级兵种的兵系（蛮兵 → 步兵系；用户 2026-09-22）。
 * @param team 该侧部署名单
 * @param allowed 允许的兵种（兵系：骑/步/弓）
 */
export function computeStoredDamage(
  ctx: CombatContext,
  caster: UnitState,
  skill: CommandSkill,
  target: UnitState,
  outputs: SkillOutput[]
): { damage: number; breakdown: DamageBreakdown } | null {
  for (const out of outputs) {
    if (out.kind !== 'strategy_damage' && out.kind !== 'physical_damage') continue;
    const damageType = out.kind === 'strategy_damage' ? 'strategy' : 'physical';
    let rate = Array.isArray(out.rate) ? ctx.rng.intInclusive(out.rate[0], out.rate[1]) : out.rate;
    const effStrategy = effectiveStat(caster, 'strategy');
    if (out.kind === 'strategy_damage' && out.strategyScaled && out.growthRate !== undefined) {
      rate = roundRate(scaledValue(out.rate, out.growthRate, effStrategy));
    }
    const { damage, breakdown } = calcDamage(
      {
        damageType,
        rate,
        attackerAttack: caster.general.attack,
        attackerStrategy: effStrategy,
        attackerTroops: caster.troops,
        targetDefense: damageType === 'physical' ? physicalTargetDefense(caster, target) : target.general.defense,
        targetStrategy: target.general.strategy,
        // 延迟结算不吃战法增减伤状态，但兵种克制仍加算
        mult: buffMult(1, 1, troopCounterReduceOf(caster, target)),
      },
      ctx.rng
    );
    return { damage: Math.max(1, Math.round(damage)), breakdown };
  }
  return null;
}

/** 被动战法：按 timing 触发（round_start=每回合行动阶段；battle_start=战斗开始准备阶段一次） */
export function fastestAlly(allies: UnitState[], exclude?: UnitState): UnitState | undefined {
  const alive = allies.filter((a) => a.alive && a !== exclude);
  if (alive.length === 0) return undefined;
  return alive.reduce((best, cur) => (effectiveStat(cur, 'speed') > effectiveStat(best, 'speed') ? cur : best));
}

/**
 * 谋略最低的存活友军（不含施法者）。并列时速度更低优先，再比站位（前锋 > 中军 > 大营）。
 * 怀德畏威借出手：无存活友军时返回 undefined，调用方跳过该段攻击伤害。
 */
export function lowestStrategyAlly(allies: UnitState[], exclude: UnitState): UnitState | undefined {
  const alive = allies.filter((a) => a.alive && a !== exclude);
  if (alive.length === 0) return undefined;
  return alive.reduce((best, cur) => {
    const cs = effectiveStat(cur, 'strategy');
    const bs = effectiveStat(best, 'strategy');
    if (cs !== bs) return cs < bs ? cur : best;
    const cspd = effectiveStat(cur, 'speed');
    const bspd = effectiveStat(best, 'speed');
    if (cspd !== bspd) return cspd < bspd ? cur : best;
    return POSITION_INDEX[cur.general.position] < POSITION_INDEX[best.general.position] ? cur : best;
  });
}

/**
 * 指定属性**最高**的存活友军（西陵克晋：我军当前攻击 / 谋略属性最高的武将）。
 * **含施法者自身**（官方：「也有可能施加给陆抗自己」）；并列时速度更高优先，再比站位（前锋 > 中军 > 大营）。
 * 无存活友军时返回 undefined，调用方跳过该段。
 */
export function highestStatAlly(allies: UnitState[], stat: 'attack' | 'strategy'): UnitState | undefined {
  const alive = allies.filter((a) => a.alive);
  if (alive.length === 0) return undefined;
  return alive.reduce((best, cur) => {
    const cs = effectiveStat(cur, stat);
    const bs = effectiveStat(best, stat);
    if (cs !== bs) return cs > bs ? cur : best;
    const cspd = effectiveStat(cur, 'speed');
    const bspd = effectiveStat(best, 'speed');
    if (cspd !== bspd) return cspd > bspd ? cur : best;
    return POSITION_INDEX[cur.general.position] < POSITION_INDEX[best.general.position] ? cur : best;
  });
}

/**
 * 代打者结算后恢复（西陵克晋「并各自恢复一定兵力」）：**立即型急救**——按**代打者当前兵力**走恢复公式，
 * 不落状态、与任何恢复类战法不冲突；官方口径「恢复量与任何属性无关，仅由执行时自身兵力决定」。
 * 恢复值 = calcHealAmount(代打者当前兵力, rate)；heal 事件按仓库口径归属**施法者**（战报统计到陆抗·西陵克晋）。
 */
export function applyDotTickExtras(
  ctx: CombatContext,
  unit: UnitState,
  dot: Extract<Status, { type: 'sorcery' | 'burning' | 'panic' | 'unrest' | 'curse' | 'ignite' }>
): void {
  if (!('clearBuffsOnTick' in dot) || !dot.clearBuffsOnTick) return;
  const skillName = dot.sourceSkillId ? ctx.skills.get(dot.sourceSkillId)?.name : undefined;
  removeBeneficialStatuses(
    ctx,
    unit,
    SKILL_TYPE_PRIORITY[dot.sourceSkillType],
    skillName ? `【${skillName}】` : undefined
  );
}

/**
 * 宝物「燮理」（位至三公）：携带者**施加的燃烧/引燃**每回合首次造成伤害后，携带者恢复一次兵力
 * （恢复率 rate%，走 `calcHealAmount` + `recoverTroops` 统一入口）。
 */
export function computeRestHealAmount(
  caster: UnitState | undefined,
  target: UnitState,
  create: Extract<CreateStatus, { type: 'rest' }>
): number {
  let rate = create.rate;
  if (create.defenseScaled) {
    // 受防御缩放（SP卢植·中郎尽瘁「恢复率152.0%，受防御属性影响」）
    const defense = caster ? effectiveStat(caster, 'defense') : 80;
    rate = roundRate(scaledValue(create.rate, create.growthRate, defense));
  } else if (create.strategyScaled !== false) {
    const strategy = caster ? effectiveStat(caster, 'strategy') : 80;
    rate = roundRate(scaledValue(create.rate, create.growthRate, strategy));
  }
  const troops = caster ? caster.troops : target.general.maxTroops;
  return calcHealAmount(troops, rate);
}

/** 休整结算：当前回合 ≥ startRound 时按冻结值恢复，然后 remaining -1。 */
export function markStatusesOnActStart(ctx: CombatContext, unit: UnitState): ActEndCountingStatus[] {
  const marked: ActEndCountingStatus[] = [];
  // 第 0 步：第 2 组里「上一轮已到期」的状态（remaining 已减到 ≤0）在本次行动开始前移除。
  // 准备阶段施加（appliedRound=0）的仍由回合末 tickStatuses 递减，不在此处理。
  unit.statuses = unit.statuses.filter(
    (s) => !(isNextActTickStatus(s) && s.appliedRound !== 0 && s.remaining <= 0)
  );
  for (const s of [...unit.statuses]) {
    if (s.type === 'evasion') continue; // 规避按层数，不递减
    // 叠层待发（奉令护蜀）：只由「普攻打出 / 受到实际伤害」清空，不按回合递减
    if (s.type === 'pending_stacks') continue;
    // 下一次伤害无视规避（缚父临危）：消耗制，不按回合递减
    if (s.type === 'ignore_evasion') continue;
    // 控制效果 +1 目标（鸾凤和鸣）：消耗制，不按回合递减
    if (s.type === 'control_spread') continue;
    // 避锐（疲兵沮意）：层数只在受击时消耗，不按回合递减
    if (s.type === 'avoid_charge') continue;
    // 受击判定标记（举义诛暴）：次数只在受击时消耗，不按回合递减
    if (s.type === 'hurt_control') continue;
    // 次数型下一次攻击：不按回合递减，打出后由 consumeAttackCharges 移除
    if (s.type === 'damage_boost' && 'charges' in s && s.charges != null) continue;
    // 次数型分兵：不按回合递减，打出后由 consumeSplitCharges 移除
    if (s.type === 'split' && 'charges' in s && s.charges != null) continue;
    // 待下次行动再生效的暴走 / 怯战（青丘媚祸 / 张昭 竭忠尽智）：本行动开始时激活，
    // **并继续走下面的第 2 组递减**（激活当次生效，下一次行动开始前移除）
    if ((s.type === 'rampage' || s.type === 'cowardice') && s.pendingNextAct) {
      s.pendingNextAct = false;
      s.appliedRound = ctx.currentRound;
    }
    // first_aid：remaining 递减（Infinity 整场常驻恒不减；金匮要略前 3 回合到期移除）
    if (s.type === 'rest') continue; // 休整 remaining 只在跳恢复时递减
    if (s.appliedRound === 0) continue; // 行动前施加：回合末递减
    if (expiresAtRoundEnd(s)) continue; // 本回合结束清除：不跟携带者行动走
    // 窗口/时点型例外：保持旧的「行动开始前递减 + 即时移除」（同回合刚施加的仍不计数）
    if (s.type === 'priority' || s.type === 'counter') {
      if (s.appliedRound >= ctx.currentRound) continue;
      s.remaining -= 1;
      if (s.remaining <= 0) {
        unit.statuses = unit.statuses.filter((x) => x !== s);
        // 不 push status_expired（行动开始时静默失效，避免在行动事件流前插入状态过期事件干扰时序断言）
      }
      continue;
    }
    // 第 2 组（控制 / 属性 / 增减伤 / 连击 / 分兵）：本次行动开始前递减；减到 ≤0 只打标记，本次行动仍生效，
    // 下一次行动开始时由本函数第 0 步静默清掉（取消原「同一回合刚施加不递减」的跳过）
    if (isNextActTickStatus(s)) {
      s.remaining -= 1;
      continue;
    }
    // 行动计数型（第 1 组 + 其余）：交给行动结束后的 tickStatusesOnActEnd 递减（保底先让本次行动生效）
    marked.push(s);
  }
  return marked;
}

/** 行动结束时结算：
 *  ① `markStatusesOnActStart` 标记的**第 1 组 + 其余行动计数型**状态：remaining -= 1，<=0 移除
 *     （状态即使 remaining 已到 0，也先把本次行动生效完再移除）。
 *  ② 本次行动**之内**（行动开始之后）才施加的第 2 组状态：本次行动已计入 1 次生效 → 这里补一次递减，
 *     使「之内施加的持续 1 回合」也只生效本次行动，下一次行动开始时被静默移除。
 *  静默移除（不 push `status_expired`），与行动开始前静默失效同口径，减少行动事件流噪音。 */
function tickStatusesOnActEnd(
  unit: UnitState,
  marked: ActEndCountingStatus[],
  statusesAtActStart: ReadonlySet<Status>
): void {
  for (const s of marked) {
    s.remaining -= 1;
    if (s.remaining <= 0) {
      unit.statuses = unit.statuses.filter((x) => x !== s);
    }
  }
  for (const s of [...unit.statuses]) {
    if (statusesAtActStart.has(s)) continue; // 行动开始时已在身：已在行动开始处递减过
    if (expiresAtRoundEnd(s)) continue;
    if (!isNextActTickStatus(s)) continue;
    // 待下次行动再生效的暴走 / 怯战：生效时点由 markStatusesOnActStart 的激活分支单独控制
    if ((s.type === 'rampage' || s.type === 'cowardice') && s.pendingNextAct) continue;
    s.remaining -= 1;
  }
}

/**
 * 行动收尾：清除「仅本次行动有效」的发动率提升（甚陷不惧 expireAfterOwnAct）→ 本次行动状态按
 * 「行动结束后递减」口径结算（第 1 组 + 其余行动计数型；行动之内才施加的第 2 组补递减）→
 * 标记已行动 → 发 unit_act_end。`actEndMarked` / `statusesAtActStart` 缺省时跳过状态递减
 * （行动开始前即阵亡的出口：本次行动未生效，无需递减）。
 */
export function endUnitAct(
  ctx: CombatContext,
  unit: UnitState,
  actEndMarked?: ActEndCountingStatus[],
  statusesAtActStart?: ReadonlySet<Status>
): void {
  const expiring = unit.statuses.filter(
    (s) => (s.type === 'trigger_boost' || s.type === 'damage_boost') && s.expireAfterOwnAct
  );
  if (expiring.length > 0) {
    unit.statuses = unit.statuses.filter(
      (s) => !((s.type === 'trigger_boost' || s.type === 'damage_boost') && s.expireAfterOwnAct)
    );
    for (const s of expiring) {
      ctx.events.push({ type: 'status_expired', unitId: unit.general.id, statusType: s.type });
    }
  }
  if (actEndMarked && statusesAtActStart) tickStatusesOnActEnd(unit, actEndMarked, statusesAtActStart);
  // 「上次行动阶段造成伤害的目标」落账（持刀从武）：仅在本次调用确实为该单位的行动阶段时提交
  if (ctx.actingUnitId === unit.general.id) {
    ctx.lastActDamageTargets ??= new Map();
    ctx.lastActDamageTargets.set(unit.general.id, [...(ctx.actDamageTargets ?? [])]);
    ctx.actingUnitId = undefined;
    ctx.actDamageTargets = undefined;
  }
  unit.hasActedThisRound = true;
  ctx.events.push({ type: 'unit_act_end', unitId: unit.general.id });
}

export function pushStatus(
  ctx: CombatContext,
  target: UnitState,
  create: CreateStatus,
  sourceSkillType: SkillType,
  sourceSkillId: string,
  casterId?: string,
  stored?: DotStoredDamage
): void {
  const type = create.type;
  // 施加回合：准备阶段 currentRound=0 → 行动前施加；正式回合 → 行动中施加
  const appliedRound = ctx.currentRound;
  // 计数器型回合数：行动前施加（appliedRound=0）回合末递减（tickStatuses）；
  // 行动中施加（appliedRound>0）：第 2 组（控制/属性/增减伤/连击/分兵）在携带者下次行动开始时递减、
  // 再下一次行动开始时移除；其余（含 DoT/治愈）在携带者行动结束后递减（见 markStatusesOnActStart）。
  // remaining 统一为 duration（两种施加点都从 duration 开始数）；规避按层数无 remaining
  const remaining = type === 'evasion' ? 0 : remainingFromDuration('duration' in create ? create.duration : 0);
  if (type === 'evasion') {
    target.statuses.push({ type: 'evasion', stacks: create.stacks, appliedRound, sourceSkillType, sourceSkillId });
    ctx.events.push({
      type: 'status_inflicted',
      unitId: target.general.id,
      statusType: type,
      detail: `规避 +${create.stacks} 层`,
    });
    return;
  }
  if (type === 'hurt_control') {
    // 举义诛暴：受击判定标记（同战法刷新在 inflictStatusCore 里统一处理，这里只负责入栈）
    target.statuses.push({
      type: 'hurt_control',
      rate: create.rate,
      controls: [...create.controls],
      charges: create.charges,
      controlDuration: create.duration,
      remaining,
      appliedRound,
      sourceSkillType,
      sourceSkillId,
      sourceUnitId: casterId,
    });
    ctx.events.push({
      type: 'status_inflicted',
      unitId: target.general.id,
      statusType: type,
      detail: `受到下 ${create.charges} 次伤害时，各有 ${Math.round(create.rate * 100)}% 几率陷入${create.controls.map(statusName).join('/')}状态之一，持续 ${create.duration} 回合`,
    });
    return;
  }
  if (type === 'ignore_evasion') {
    // 缚父临危：下一次造成伤害无视规避（消耗制；同战法重复施加只刷新，不叠加）
    // 宝物「识破」：前 N 回合内一直无视规避（throughRound 给定时不消耗）
    const throughRound = 'throughRound' in create ? create.throughRound : undefined;
    const dup = target.statuses.some(
      (s) => s.type === 'ignore_evasion' && s.sourceSkillId === sourceSkillId,
    );
    if (!dup) {
      target.statuses.push({
        type: 'ignore_evasion',
        appliedRound,
        sourceSkillType,
        sourceSkillId,
        sourceUnitId: casterId,
        ...(throughRound != null ? { throughRound } : {}),
      });
    }
    ctx.events.push({
      type: 'status_inflicted',
      unitId: target.general.id,
      statusType: type,
      detail: throughRound != null ? `前 ${throughRound} 回合无视规避` : '下一次造成的伤害无视规避',
    });
    return;
  }
  if (type === 'control_spread') {
    // 控制效果 +1 目标（鸾凤和鸣）：消耗制；同战法重复施加只刷新，不叠加（不同战法各自独立共存）
    const dup = target.statuses.some((s) => s.type === 'control_spread' && s.sourceSkillId === sourceSkillId);
    if (!dup) {
      target.statuses.push({ type: 'control_spread', remaining, appliedRound, sourceSkillType, sourceSkillId, sourceUnitId: casterId });
    }
    ctx.events.push({
      type: 'status_inflicted',
      unitId: target.general.id,
      statusType: type,
      detail: '下一次造成的控制效果额外对 1 个目标生效',
    });
    return;
  }
  if (type === 'avoid_charge') {
    // 避锐（疲兵沮意）：层数型吸收标记，不参与冲突判定；同战法重复施加 = **刷新**（层数设为 stacks，上限 maxStacks），
    // **不累加** —— 客户端效果机制表里避锐是「每回合开始时叠加 2 层 + 受击消耗 1 层」的消耗式层数，
    // 跨回合累积会让减伤变成常驻（用户 2026-10-16 拍板：每回合刷新为 2 层 + 上限封顶）
    const existing = target.statuses.find(
      (s): s is Extract<Status, { type: 'avoid_charge' }> => s.type === 'avoid_charge' && s.sourceSkillId === sourceSkillId
    );
    const cap = create.maxStacks ?? Number.POSITIVE_INFINITY;
    const refreshed = Math.min(create.stacks, cap);
    const stratRate = create.perStackRateStrategy ?? create.perStackRate;
    if (existing) {
      existing.stacks = refreshed;
      existing.perStackRate = create.perStackRate;
      existing.perStackRateStrategy = stratRate;
      if (create.maxStacks !== undefined) existing.maxStacks = create.maxStacks;
      existing.remaining = Math.max(existing.remaining, remaining);
      ctx.events.push({
        type: 'status_inflicted',
        unitId: target.general.id,
        statusType: type,
        detail: existing.stacks > 0
          ? `避锐刷新为 ${existing.stacks} 层（每层减伤 ${Math.round(existing.perStackRate * 100)}%）`
          : `避锐层数已耗尽（本次刷新为空）`,
      });
    } else {
      target.statuses.push({
        type: 'avoid_charge',
        stacks: refreshed,
        perStackRate: create.perStackRate,
        perStackRateStrategy: stratRate,
        ...(create.maxStacks !== undefined ? { maxStacks: create.maxStacks } : {}),
        remaining,
        appliedRound,
        sourceSkillType,
        sourceSkillId,
        sourceUnitId: casterId,
      });
      ctx.events.push({
        type: 'status_inflicted',
        unitId: target.general.id,
        statusType: type,
        detail: `避锐 +${refreshed} 层（每层减伤 ${Math.round(create.perStackRate * 100)}%）`,
      });
    }
    return;
  }
  if (type === 'strategy_flux') {
    // 策略伤害浮动（敛微穷极）：整场光环；同战法重复施加只刷新（数值替换 + remaining 取 max）
    const existing = target.statuses.find(
      (s): s is Extract<Status, { type: 'strategy_flux' }> => s.type === 'strategy_flux' && s.sourceSkillId === sourceSkillId
    );
    if (existing) {
      existing.low = create.low;
      existing.high = create.high;
      existing.mid = create.mid;
      existing.convergeRounds = create.convergeRounds;
      existing.remaining = Math.max(existing.remaining, remaining);
    } else {
      target.statuses.push({
        type: 'strategy_flux',
        low: create.low,
        high: create.high,
        mid: create.mid,
        convergeRounds: create.convergeRounds,
        remaining,
        appliedRound,
        sourceSkillType,
        sourceSkillId,
        sourceUnitId: casterId,
      });
    }
    ctx.events.push({
      type: 'status_inflicted',
      unitId: target.general.id,
      statusType: type,
      detail: `策略伤害浮动 ${create.low}%~${create.high}%（${create.convergeRounds} 回合内收敛至 ${create.mid}%）`,
    });
    return;
  }
  if (type === 'damage_share') {
    // 伤害分摊（言出必克 / 雅虑适时）：同战法重复施加 = 分摊次数累加（每次激活 +charges）
    const existing = target.statuses.find(
      (s): s is Extract<Status, { type: 'damage_share' }> => s.type === 'damage_share' && s.sourceSkillId === sourceSkillId
    );
    if (existing) {
      if (create.charges != null || existing.charges != null) {
        existing.charges = (existing.charges ?? 0) + (create.charges ?? 0);
      }
      existing.rate = create.rate;
      existing.damageKind = create.damageKind;
      existing.scope = create.scope;
      existing.remaining = Math.max(existing.remaining, remaining);
      ctx.events.push({
        type: 'status_inflicted',
        unitId: target.general.id,
        statusType: type,
        detail: `分摊 ${Math.round(create.rate * 100)}%（剩余 ${existing.charges ?? '∞'} 次）`,
      });
    } else {
      target.statuses.push({
        type: 'damage_share',
        rate: create.rate,
        damageKind: create.damageKind,
        charges: create.charges,
        scope: create.scope,
        remaining,
        appliedRound,
        sourceSkillType,
        sourceSkillId,
        sourceUnitId: casterId,
      });
      ctx.events.push({
        type: 'status_inflicted',
        unitId: target.general.id,
        statusType: type,
        detail: `分摊 ${Math.round(create.rate * 100)}%${create.charges != null ? `（${create.charges} 次）` : ''}`,
      });
    }
    return;
  }
  if (type === 'evade_chance') {
    // 概率规避（列营守险）：受击时消耗 1 次机会并掷 rate，命中则完全免疫该次伤害（见 consumeEvasion）
    const push: Status = { type, remaining, appliedRound, sourceSkillType, sourceSkillId } as Status;
    (push as { rate: number }).rate = create.rate;
    (push as { charges: number }).charges = create.charges;
    if (casterId) (push as { sourceUnitId?: string }).sourceUnitId = casterId;
    target.statuses.push(push);
    ctx.events.push({
      type: 'status_inflicted',
      unitId: target.general.id,
      statusType: type,
      detail: `概率规避 ${Math.round(create.rate * 100)}% 共 ${create.charges} 次 ${create.duration >= 999 ? '持续至战斗结束' : `持续 ${create.duration} 回合`}`,
    });
    return;
  }
  if (type === 'retaliate') {
    // 受击追加攻击标记（忠克猛烈）：标记挂在**目标**身上，施法者在目标每次受攻击伤害后追加 1 次攻击
    const push: Status = {
      type: 'retaliate',
      rate: create.rate,
      maxTriggers: create.maxTriggers,
      triggers: 0,
      remaining,
      appliedRound,
      sourceSkillType,
      sourceSkillId,
      sourceUnitId: casterId ?? '',
    };
    target.statuses.push(push);
    ctx.events.push({
      type: 'status_inflicted',
      unitId: target.general.id,
      statusType: type,
      detail: `每受到攻击伤害由施法者追加 1 次攻击（${create.rate}%，最多 ${create.maxTriggers} 次，直到施法者下回合行动前）`,
    });
    return;
  }
  if (type === 'range_buff') {    // 攻击距离提高（帝临回光「使自身攻击距离 +1」）：只放大普攻可达距离上限，
    // 由 target.ts attackRangeOf 求和，不影响战法有效距离（skill.range）
    const push: Status = { type, remaining, appliedRound, sourceSkillType, sourceSkillId } as Status;
    (push as { amount: number }).amount = create.amount;
    if (casterId) (push as { sourceUnitId?: string }).sourceUnitId = casterId;
    target.statuses.push(push);
    ctx.events.push({
      type: 'status_inflicted',
      unitId: target.general.id,
      statusType: type,
      detail: `攻击距离 ${create.amount >= 0 ? '+' : ''}${create.amount} ${create.duration >= 999 ? '持续至战斗结束' : `持续 ${create.duration} 回合`}`,
    });
    return;
  }
  if (type === 'skill_range_buff') {    // 战法有效距离提高（合纵连横「我军全体武将战法距离 +1」）：
    // 由 target.ts skillRangeOf 求和（skillTargets / unitsInSkillRange 均生效），不影响普攻可达距离
    const push: Status = { type, remaining, appliedRound, sourceSkillType, sourceSkillId } as Status;
    (push as { amount: number }).amount = create.amount;
    if (casterId) (push as { sourceUnitId?: string }).sourceUnitId = casterId;
    target.statuses.push(push);
    ctx.events.push({
      type: 'status_inflicted',
      unitId: target.general.id,
      statusType: type,
      detail: `战法距离 +${create.amount} ${create.duration >= 999 ? '持续至战斗结束' : `持续 ${create.duration} 回合`}`,
    });
    return;
  }
  if (type === 'attack_buff' || type === 'defense_buff' || type === 'strategy_buff' || type === 'speed_buff') {
    const kind = ATTR_STAT_KIND[type];
    const before = effectiveStat(target, kind);
    const push: Status = { type, remaining, appliedRound, sourceSkillType, sourceSkillId } as Status;
    (push as { amount: number }).amount = create.amount;
    if (create.percent) (push as { percent?: boolean }).percent = true;
    // 造成伤害衰减（抚民励德）：满额数值 + 份数（每次携带者造成伤害且实际扣兵后 −1 份）
    if (create.decayOnDeal) {
      (push as { baseAmount?: number }).baseAmount = create.amount;
      (push as { dealParts?: number }).dealParts = create.decayOnDeal;
      (push as { dealPartsBase?: number }).dealPartsBase = create.decayOnDeal;
    }
    if (casterId) (push as { sourceUnitId?: string }).sourceUnitId = casterId;
    target.statuses.push(push);
    const after = effectiveStat(target, kind);
    // 官方口径（见疮痍累身战报截图）：属性增减行前缀「【施法者】【战法名】的效果使」；
    // 取不到施法者/战法名时（直连 inflictStatus 的单测等）不加前缀，保持原格式
    const srcUnit = casterId ? castUnit(ctx, casterId) : undefined;
    const srcSkillName = ctx.skills.get(sourceSkillId)?.name;
    const srcPrefix = srcUnit && srcSkillName ? `【${srcUnit.general.name}】【${srcSkillName}】的效果使` : '';
    ctx.events.push({
      type: 'status_inflicted',
      unitId: target.general.id,
      statusType: type,
      detail: formatAttrChangeDetail(target, type, {
        amount: create.amount,
        percent: create.percent,
        before,
        after,
        srcPrefix,
      }),
    });
    return;
  }
  if (type === 'damage_reduce' || type === 'damage_boost' || type === 'heal_boost' || type === 'trigger_boost' || type === 'morale_boost' || type === 'ignore_def' || type === 'basic_ignore_def') {
    const amount = 'amount' in create ? create.amount : create.rate;
    const push: Status = { type, remaining, appliedRound, sourceSkillType, sourceSkillId } as Status;
    if ('amount' in create) (push as { amount: number }).amount = create.amount;
    else (push as { rate: number }).rate = create.rate;
    // 增减伤方向（damage_boost 才有）：缺省 'taken'（受到侧）
    if (type === 'damage_boost') (push as { direction: 'caused' | 'taken' }).direction = create.direction ?? 'taken';
    if (type === 'damage_boost' && 'untilRoundEnd' in create && create.untilRoundEnd) {
      (push as { untilRoundEnd?: true }).untilRoundEnd = true;
    }
    // 叠层计数（带上限的增减伤，银龙冲阵最多 3 层 / 张昭 竭忠尽智减伤最多 2 层）：首层记 1，同战法累加时 +1
    if ((type === 'damage_boost' || type === 'damage_reduce') && 'stacks' in create) (push as { stacks?: number }).stacks = create.stacks ?? 1;
    // 叠层上限：damage_reduce / 属性类也纳入（拷贝 maxStacks；未显式给 stacks 初值时按「首层」初始化 stacks = 1，
    // 否则层计数不递增、同源守卫读到的永远是 1、封顶失效——破阵强袭同款坑）
    const createMaxStacks = (create as { maxStacks?: number }).maxStacks;
    if (createMaxStacks != null) {
      (push as { maxStacks?: number }).maxStacks = createMaxStacks;
      if ((push as { stacks?: number }).stacks == null) (push as { stacks?: number }).stacks = 1;
    }
    if (type === 'damage_boost' && 'charges' in create && create.charges != null) {
      // 次数可为 [min,max]：**施加时**均匀随机取一次（迟智难酬「受到下 1-2 次策略攻击的伤害大幅度降低」）
      const c = create.charges;
      (push as { charges?: number }).charges = Array.isArray(c) ? ctx.rng.intInclusive(c[0], c[1]) : c;
    }
    // 次数型减伤（磐阵善守「受到首次攻击 / 策略攻击的伤害大幅降低」）
    if (type === 'damage_reduce' && 'charges' in create && create.charges != null) {
      (push as { charges?: number }).charges = create.charges;
    }
    // 受击叠层（凤仪亭「自身攻击造成的伤害提高 20.0%，受到伤害后可额外叠加 3 次」）：
    // 冻结每层增量 perStack；受击 +1 层时 rate += perStack，达到 maxStacks 停止。
    if (type === 'damage_boost' && 'hurtStackPer' in create && create.hurtStackPer != null) {
      (push as { perStack?: number }).perStack = create.hurtStackPer;
      if ((push as { stacks?: number }).stacks == null) (push as { stacks?: number }).stacks = 1;
    }
    // 造成伤害叠层（宝物「善战」）：与受击叠层同一套 perStack / stacks 记账，方向由 stacksOnDeal 标记，
    // 两条叠层钩子各自只看自己的方向，不会互相触发。
    if (type === 'damage_boost' && 'dealStackPer' in create && create.dealStackPer != null) {
      (push as { perStack?: number }).perStack = create.dealStackPer;
      (push as { stacksOnDeal?: true }).stacksOnDeal = true;
      if ((push as { stacks?: number }).stacks == null) (push as { stacks?: number }).stacks = 1;
    }
    // 不可被移除（威震逍遥「以上效果无法被移除」）
    if (type === 'damage_boost' && 'undispellable' in create && create.undispellable) {
      (push as { undispellable?: boolean }).undispellable = true;
    }
    // 增减伤按本次伤害过滤（方圆/锋矢/白刃）：拷到 Status，缺省不过滤
    if ((type === 'damage_boost' || type === 'damage_reduce') && 'damageSource' in create && create.damageSource != null) {
      (push as { damageSource?: 'basic' | 'skill' }).damageSource = create.damageSource;
    }
    if ((type === 'damage_boost' || type === 'damage_reduce') && 'skillTypes' in create && create.skillTypes != null) {
      (push as { skillTypes?: SkillType[] }).skillTypes = create.skillTypes;
    }
    if (
      (type === 'damage_boost' || type === 'damage_reduce' || type === 'ignore_def') &&
      'damageType' in create &&
      create.damageType != null
    ) {
      (push as { damageType?: 'physical' | 'strategy' }).damageType = create.damageType;
    }
    // DoT 类型维过滤（全主诿异：只提升被施加的燃烧 / 恐慌 / 妖术诅咒）
    if (type === 'damage_boost' && 'dotTypes' in create && create.dotTypes != null) {
      (push as { dotTypes?: DotType[] }).dotTypes = create.dotTypes;
    }
    // 指定战法维过滤（守静却敌：只提升本战法自己的策略伤害）
    if (type === 'damage_boost' && 'skillIds' in create && create.skillIds != null) {
      (push as { skillIds?: string[] }).skillIds = create.skillIds;
    }
    // 条件减伤（人公将军）/ 条件增伤（宝物「迅猛」）：仅当携带者自身带该状态（可多值）时生效
    if ((type === 'damage_reduce' || type === 'damage_boost') && 'requireSelfStatus' in create && create.requireSelfStatus != null) {
      (push as { requireSelfStatus?: StatusType | StatusType[] }).requireSelfStatus = create.requireSelfStatus;
    }
    // 宝物「强固」/ 计险远近「每回合首次攻击或策略攻击」：每回合首次减伤标记（含伤害类型限定）
    if (type === 'damage_reduce' && 'firstHitPerRound' in create && create.firstHitPerRound) {
      (push as { firstHitPerRound?: true | 'attack' | 'strategy' }).firstHitPerRound = create.firstHitPerRound;
    }
    // 宝物「济世」：可**无限叠加**，但受到**下一次**伤害后全部清空（本次伤害已由 sumReduce 计入；用户 2026-10-17 口径）
    if (type === 'damage_reduce' && 'consumeOnHurt' in create && create.consumeOnHurt) {
      (push as { consumeOnHurt?: true }).consumeOnHurt = true;
    }
    // 排除持续性伤害（计险远近）：DoT 跳伤/引燃/引爆不算「攻击或策略攻击」，不吃本减伤
    if (type === 'damage_reduce' && 'excludeDot' in create && create.excludeDot) {
      (push as { excludeDot?: boolean }).excludeDot = true;
    }
    // 宝物「威势」：攻击方统率低于自身才生效
    if (type === 'damage_reduce' && 'enemyCostBelowSelf' in create && create.enemyCostBelowSelf) {
      (push as { enemyCostBelowSelf?: boolean }).enemyCostBelowSelf = true;
    }
    // 宝物「奇袭」：按距离逐点增伤
    if (type === 'damage_boost' && 'perDistance' in create && create.perDistance) {
      (push as { perDistance?: boolean }).perDistance = true;
    }
    // 宝物「击虚」：按目标状态种类数增伤
    if (type === 'damage_boost' && 'perTargetStatusCount' in create && create.perTargetStatusCount) {
      (push as { perTargetStatusCount?: boolean }).perTargetStatusCount = true;
    }
    // 仅「进行攻击」的增减伤（缚父临危「下两次**攻击**造成的伤害提升 30%」）：普攻 / 物理主动 / 追击
    if (type === 'damage_boost' && 'attackOnly' in create && create.attackOnly) {
      (push as { attackOnly?: boolean }).attackOnly = true;
    }
    // 仅对非自身阵营目标的增伤（合纵连横）：按携带者与受击者阵营比较，同阵营不生效
    if (type === 'damage_boost' && 'targetFactionNotSelf' in create && create.targetFactionNotSelf) {
      (push as { targetFactionNotSelf?: boolean }).targetFactionNotSelf = true;
    }
    // 谋议宏图减伤 / 虎豹督军增伤按 8/8 衰减：冻结满额率为 baseRate
    if ((type === 'damage_reduce' || type === 'damage_boost') && 'decayEighths' in create && create.decayEighths) {
      (push as { eighths?: number }).eighths = create.decayEighths;
      (push as { baseRate?: number }).baseRate = create.rate;
    }
    // 受击按份衰减（恃强淬锋增减伤 / 疮痍累身减伤）：冻结满额份数 fifthsBase 与满额 rate
    if ((type === 'damage_boost' || type === 'damage_reduce') && 'decayFifths' in create && create.decayFifths) {
      (push as { fifths?: number }).fifths = create.decayFifths;
      (push as { fifthsBase?: number }).fifthsBase = create.decayFifths;
      (push as { baseRate?: number }).baseRate = create.rate;
    }
    // 造成伤害按份衰减（抚民励德减伤轨）：满额 rate + 份数（携带者每次造成伤害且实际扣兵后 −1 份）
    if (type === 'damage_reduce' && 'decayOnDeal' in create && create.decayOnDeal) {
      (push as { dealParts?: number }).dealParts = create.decayOnDeal;
      (push as { dealPartsBase?: number }).dealPartsBase = create.decayOnDeal;
      (push as { baseRate?: number }).baseRate = create.rate;
    }
    // 每回合结束按份衰减（敛微穷极）：满额 rate + 份数
    if ((type === 'damage_boost' || type === 'damage_reduce') && 'decayRoundParts' in create && create.decayRoundParts) {
      (push as { roundParts?: number }).roundParts = create.decayRoundParts;
      (push as { roundPartsBase?: number }).roundPartsBase = create.decayRoundParts;
      (push as { baseRate?: number }).baseRate = create.rate;
    }
    // 增减伤/发动率类状态记录施法者（战报归因用）：神兵天降/大赏三军/减伤/奋疾先登降速等
    if (casterId) {
      (push as { sourceUnitId?: string }).sourceUnitId = casterId;
    }
    if (type === 'trigger_boost' && 'skillTypes' in create && create.skillTypes) {
      (push as { skillTypes?: SkillType[] }).skillTypes = create.skillTypes;
    }
    if (type === 'trigger_boost' && 'additive' in create && create.additive) {
      (push as { additive?: boolean }).additive = true;
    }
    // 攻击类过滤（侵掠如火：只提升攻击类主动战法发动率）
    if (type === 'trigger_boost' && 'attackSkillsOnly' in create && create.attackSkillsOnly) {
      (push as { attackSkillsOnly?: boolean }).attackSkillsOnly = true;
    }
    // 主战法 / 伤害类 / 仅本次行动 过滤（甚陷不惧）
    if (type === 'trigger_boost' && 'mainSkillOnly' in create && create.mainSkillOnly) {
      (push as { mainSkillOnly?: boolean }).mainSkillOnly = true;
    }
    if (type === 'trigger_boost' && 'damageSkillsOnly' in create && create.damageSkillsOnly) {
      (push as { damageSkillsOnly?: boolean }).damageSkillsOnly = true;
    }
    // 策略类（宝物「筹算」）/ 需准备（宝物「熟虑」）过滤
    if (type === 'trigger_boost' && 'strategySkillsOnly' in create && create.strategySkillsOnly) {
      (push as { strategySkillsOnly?: boolean }).strategySkillsOnly = true;
    }
    if (type === 'trigger_boost' && 'preparedOnly' in create && create.preparedOnly) {
      (push as { preparedOnly?: boolean }).preparedOnly = true;
    }
    // 次数型发动率提升（定军山：下 1 次攻击类主动/追击战法）
    if (type === 'trigger_boost' && 'charges' in create && create.charges != null) {
      (push as { charges?: number }).charges = create.charges;
    }
    // 指定战法槽维（尽言直谏：随机 2/3 个主动战法）
    if (type === 'trigger_boost' && 'skillIds' in create && create.skillIds != null) {
      (push as { skillIds?: string[] }).skillIds = create.skillIds;
    }
    if (
      (type === 'trigger_boost' || type === 'damage_boost') &&
      'expireAfterOwnAct' in create &&
      create.expireAfterOwnAct
    ) {
      (push as { expireAfterOwnAct?: boolean }).expireAfterOwnAct = true;
    }
    target.statuses.push(push);
    // 战报 detail：duration ≥ 999（战斗结束约定）→「持续至战斗结束」；
    // `expireAfterOwnAct`（甚陷不惧 / 治乱扶危 / 尽言直谏）实际是「携带者本次行动结束即清除」，
    // duration 999 只是占位 —— 若仍写「持续至战斗结束」会与机制矛盾，这里单独给文案。
    // damage_boost 用百分数 + 语义化（0.08 → 「造成的伤害提高8%」；attackOnly → 「造成的攻击伤害…」；≤ -90% → 「大幅降低」）
    const ownActExpire = 'expireAfterOwnAct' in create && create.expireAfterOwnAct === true;
    const durText = ownActExpire
      ? '至其本次行动结束'
      : create.duration >= 999
        ? '持续至战斗结束'
        : `持续 ${create.duration} 回合`;
    let detail: string;
    // 伤害类型限定词（照官方措辞切）：attackOnly →「攻击」、physical →「攻击」、
    // strategy →「策略攻击」、无限定 → 空。
    // 依据官方战法库措辞分布：造成的伤害提高 21 条 / 攻击伤害提高 5 / 策略伤害提高 1。
    const damageType = 'damageType' in create ? create.damageType : undefined;
    const majorWord =
      ('attackOnly' in create && create.attackOnly === true) || damageType === 'physical'
        ? '攻击'
        : damageType === 'strategy'
          ? '策略攻击'
          : '';
    if (type === 'damage_boost' && 'decayEighths' in create && create.decayEighths) {
      const pct = Math.round(Math.abs(create.rate) * 100);
      const dirName = (create.direction ?? 'taken') === 'caused' ? '造成的' : '受到的';
      detail = `${dirName}${majorWord}伤害${create.rate >= 0 ? '提高' : '降低'} ${pct}% 剩余 ${create.decayEighths}/8 ${durText}`;
    } else if (type === 'damage_boost' && 'decayFifths' in create && create.decayFifths) {
      const pct = Math.round(Math.abs(create.rate) * 100);
      const dirName = (create.direction ?? 'taken') === 'caused' ? '造成的' : '受到的';
      detail = `${dirName}${majorWord}伤害${create.rate >= 0 ? '提高' : '降低'} ${pct}% 剩余 ${create.decayFifths}/${create.decayFifths} ${durText}`;
    } else if (type === 'damage_boost') {
      const pct = Math.round(Math.abs(create.rate) * 100);
      const dirName = (create.direction ?? 'taken') === 'caused' ? '造成的' : '受到的';
      const verb = create.rate < 0 && pct > 90 ? '大幅降低' : `${create.rate >= 0 ? '提高' : '降低'} ${pct}%`;
      const once = 'charges' in create && create.charges ? '下一次' : '';
      detail = `${once}${dirName}${majorWord}伤害${verb} ${'charges' in create && create.charges ? '' : durText}`.trim();
    } else if (type === 'trigger_boost') {
      const pct = Math.round(create.rate * 100);
      const pursuitOnly =
        'skillTypes' in create &&
        create.skillTypes?.length === 1 &&
        create.skillTypes[0] === 'pursuit';
      const scope = pursuitOnly ? '追击战法发动率' : '发动率';
      const verb = 'additive' in create && create.additive ? '提高' : '提升';
      detail = `${scope}${verb} ${pct}% ${durText}`;
    } else if (type === 'damage_reduce' && 'decayFifths' in create && create.decayFifths) {
      // 疮痍累身：官方口径「【疮痍累身】使【周泰】受到攻击伤害降低84%」——
      // 受攻击 / 受策略两条独立轨，受击后各自按 1/12 递减（见 decayFifthsOnHit）
      const pct = Math.round(Math.abs(create.rate) * 100);
      const kind = damageKindText(create.damageType);
      const srcName = ctx.skills.get(sourceSkillId)?.name ?? sourceSkillId;
      detail = `【${srcName}】使【${target.general.name}】受到${kind}降低${pct}% ${durText}`;
    } else if (type === 'damage_reduce' && 'decayEighths' in create && create.decayEighths) {
      detail = `${statusName(type)} ${create.rate} 剩余 ${create.decayEighths}/8 ${durText}`;
    } else if (type === 'damage_reduce' && 'consumeOnHurt' in create && create.consumeOnHurt) {
      // 宝物「济世」：可无限叠加，但只覆盖「下一次」伤害 → 不写「持续至战斗结束」误导（用户 2026-10-17 口径）
      const pct = Math.round(Math.abs(create.rate) * 100);
      detail = `${statusName(type)} ${pct}%（可叠加，下一次受到伤害后失效）`;
    } else if (type === 'ignore_def') {
      const isStrategy = create.damageType === 'strategy';
      detail = `${isStrategy ? '无视谋略' : '无视防御'} ${Math.round(create.rate * 100)}% ${durText}`;
    } else if (type === 'basic_ignore_def') {
      // 宝物「藏锋」：条件型（上回合未普攻）+ 一次性，文案必须写清条件，否则战报像常驻无视防御
      detail = `无视防御 ${Math.round(create.rate * 100)}%（上回合未普攻时，本回合首次普攻生效）`;
    } else if (type === 'heal_boost') {
      // 受到恢复效果提升（勇挚刚毅）：百分数化，不输出原始小数；rate<0 = 受到恢复效果降低
      const pct = Math.round(Math.abs(create.rate) * 100);
      detail = `受到恢复效果${create.rate >= 0 ? '提升' : '降低'} ${pct}% ${durText}`;
    } else if (type === 'morale_boost' && 'amount' in create) {
      // amount 为负 = 士气降低（心战为上）
      detail = `${create.amount < 0 ? '士气降低' : '士气提高'} ${Math.abs(create.amount)} ${durText}`;
    } else {
      detail = `${statusName(type)} ${amount}${'amount' in create && 'percent' in create && create.percent ? '%' : ''} ${durText}`;
    }
    ctx.events.push({
      type: 'status_inflicted',
      unitId: target.general.id,
      statusType: type,
      detail,
    });
    return;
  }
  if (type === 'sorcery' || type === 'burning' || type === 'panic' || type === 'unrest' || type === 'curse' || type === 'ignite') {
    const base = {
      type,
      remaining,
      rate: create.rate,
      appliedRound,
      sourceSkillType,
      sourceSkillId,
      sourceUnitId: casterId ?? '',
    };
    // 动摇是物理 DoT：冻结挂上时攻击；其余 DoT 冻结挂上时谋略
    const status: Status = type === 'unrest'
      ? ({ ...base, sourceAttack: 'sourceAttack' in create ? (create.sourceAttack ?? 0) : 0 } as Status)
      : ({ ...base, sourceStrategy: 'sourceStrategy' in create ? create.sourceStrategy : 0 } as Status);
    // 挂上时结算（滞后触发）：冻结每次跳伤/拆解/增减伤归因
    if (stored) (status as { stored?: DotStoredDamage }).stored = stored;
    // 兵力阈值条件（巧音唤蝶燃烧）：跳伤时按携带者当前兵力判定
    if ('troopRatio' in create && create.troopRatio) {
      (status as { troopRatio?: TroopRatioCond }).troopRatio = create.troopRatio;
    }
    // 受击触发妖术（破凰「条件妖术」）：行动时不跳伤，改为携带者受击时触发，charges 次用尽即移除
    const hurtMark = create.type === 'sorcery' && create.onHurt === true ? create : undefined;
    if (hurtMark) {
      const mark = status as Extract<Status, { type: 'sorcery' }>;
      mark.onHurt = true;
      mark.charges = hurtMark.charges ?? 0;
    }
    // 普攻触发动摇（威震逍遥）：行动时不跳伤，改为携带者发动 / 受到普通攻击后跳伤，charges 次用尽即移除。
    // 同一条动摇另可带「跳伤无视规避」（张辽【追加】）与「跳伤移除目标有益效果」（关羽·汜水关【追加】）。
    const basicMark = create.type === 'unrest' && create.triggerOnBasic === true ? create : undefined;
    if (basicMark) {
      const mark = status as Extract<Status, { type: 'unrest' }>;
      mark.triggerOnBasic = true;
      mark.charges = basicMark.charges ?? 1;
      if (basicMark.ignoresEvasionOnTick) mark.ignoresEvasionOnTick = true;
      if (basicMark.clearBuffsOnTick) mark.clearBuffsOnTick = true;
      if (basicMark.undispellable) mark.undispellable = true;
    }
    // 汜水关【追加】（关羽）：动摇每次生效时移除目标有益效果（本条动摇与 triggerOnBasic 无关，二者独立）
    if (create.type === 'unrest' && create.clearBuffsOnTick) {
      (status as Extract<Status, { type: 'unrest' }>).clearBuffsOnTick = true;
    }
    if (create.type === 'unrest' && create.undispellable) {
      (status as Extract<Status, { type: 'unrest' }>).undispellable = true;
    }
    // 属性下降触发恐慌（袭屯夺气，官方原文为「恐慌」）：行动时不跳伤，改为携带者被施加属性下降时跳伤，每种属性各自计数
    if (create.type === 'panic' && create.triggerOnAttrDown) {
      const mark = status as Extract<Status, { type: 'panic' }>;
      mark.triggerOnAttrDown = true;
      mark.chargesPerAttr = create.chargesPerAttr ?? 4;
    }
    target.statuses.push(status);
    const durText = create.duration >= 999 ? '持续至战斗结束' : `持续 ${create.duration} 回合`;
    ctx.events.push({
      type: 'status_inflicted',
      unitId: target.general.id,
      statusType: type,
      detail: hurtMark
        ? `${statusName(type)} ${Math.round(create.rate)}% 受击触发 剩余 ${hurtMark.charges ?? 0} 次 ${durText}`
        : basicMark
          ? `${statusName(type)} ${Math.round(create.rate)}% 普攻触发 剩余 ${basicMark.charges ?? 1} 次 ${durText}`
          : `${statusName(type)} ${Math.round(create.rate)}% ${durText}`,
    });
    return;
  }
  if (type === 'first_aid') {
    // 持续型急救（皇裔流离/金匮要略）：remaining = duration（缺省 Infinity = 整场战斗常驻）；
    // 触发率走战法级计数器；healTroops = 施法者挂上时兵力（缺省回退目标当前兵力）
    target.statuses.push({
      type: 'first_aid',
      remaining: 'duration' in create ? (create.duration ?? Number.POSITIVE_INFINITY) : Number.POSITIVE_INFINITY,
      healRate: 'healRate' in create ? create.healRate : 0,
      healGrowthRate: 'healGrowthRate' in create ? create.healGrowthRate : 0,
      triggerUpEvery: 'triggerUpEvery' in create ? create.triggerUpEvery : 0,
      triggerUpIncrement: 'triggerUpIncrement' in create ? create.triggerUpIncrement : 0,
      healTroops: 'healTroops' in create && create.healTroops ? create.healTroops : target.troops,
      appliedRound,
      sourceSkillType,
      sourceSkillId,
      sourceUnitId: casterId ?? '',
    } as Status);
    ctx.events.push({
      type: 'status_inflicted',
      unitId: target.general.id,
      statusType: type,
      detail: `持续型急救 ${Math.round(create.healRate)}% 恢复率 ${'duration' in create && create.duration ? `持续 ${create.duration} 回合` : '持续至战斗结束'}`,
    });
    return;
  }
  if (type === 'rest') {
    const restCreate = create as Extract<CreateStatus, { type: 'rest' }>;
    const caster = casterId ? castUnit(ctx, casterId) : undefined;
    const healAmount = computeRestHealAmount(caster, target, restCreate);
    const startRound = restCreate.startRound ?? 1;
    const durText = restCreate.duration >= 999 ? '持续至战斗结束' : `持续 ${restCreate.duration} 回合`;
    const startText = startRound > 1 ? `第${startRound}回合起 ` : '';
    target.statuses.push({
      type: 'rest',
      remaining: restCreate.duration,
      healAmount,
      startRound,
      appliedRound,
      sourceSkillType,
      sourceSkillId,
      sourceUnitId: casterId,
      ...(restCreate.troopRatio ? { troopRatio: restCreate.troopRatio } : {}),
    });
    ctx.events.push({
      type: 'status_inflicted',
      unitId: target.general.id,
      statusType: type,
      detail: `休整 ${startText}${durText} 每次恢复 ${healAmount}`,
    });
    return;
  }
  if (type === 'split') {
    const src = create as Extract<CreateStatus, { type: 'split' }>;
    const push: Extract<Status, { type: 'split' }> = {
      type: 'split',
      remaining: src.duration,
      rate: src.rate,
      appliedRound,
      sourceSkillType,
      sourceSkillId,
    };
    if (src.charges != null) push.charges = src.charges;
    // 施法者归属（分兵伤害统计计入该战法的施法者；长兵方阵给友军挂分兵时 ≠ 携带者）
    if (casterId) push.sourceUnitId = casterId;
    target.statuses.push(push);
    ctx.events.push({
      type: 'status_inflicted',
      unitId: target.general.id,
      statusType: type,
      detail: `${statusName(type)} ${Math.round(src.rate)}% ${src.duration >= 999 ? '持续至战斗结束' : `持续 ${src.duration} 回合`}`,
    });
    return;
  }
  if (type === 'jump_prep') {
    target.statuses.push({
      type: 'jump_prep',
      remaining,
      rate: create.rate,
      appliedRound,
      sourceSkillType,
      sourceSkillId,
      mainSkillOnly: create.mainSkillOnly,
    } as Status);
    ctx.events.push({
      type: 'status_inflicted',
      unitId: target.general.id,
      statusType: type,
      detail: `${statusName(type)} ${Math.round(create.rate * 100)}% ${create.duration >= 999 ? '持续至战斗结束' : `持续 ${create.duration} 回合`}`,
    });
    return;
  }
  if (type === 'rampage') {
    target.statuses.push({
      type: 'rampage',
      remaining: remaining ?? 1,
      appliedRound,
      sourceSkillType,
      sourceSkillId,
      pendingNextAct: create.type === 'rampage' ? create.pendingNextAct : undefined,
    });
    ctx.events.push({
      type: 'status_inflicted',
      unitId: target.general.id,
      statusType: type,
      detail: create.type === 'rampage' && create.pendingNextAct
        ? '暴走 下次行动时生效，持续到下回合行动前'
        : `暴走 ${create.duration} 回合`,
    });
    return;
  }
  if (type === 'cowardice' && create.type === 'cowardice' && create.pendingNextAct) {
    // 待生效怯战（张昭 竭忠尽智「以…下一次行动时进入怯战状态为代价」）：拷 pendingNextAct，
    // 由 markStatusesOnActStart 在携带者**下一次行动开始时**激活；无 pending 的普通怯战仍走
    // 下方通用分支（保持「怯战 N 回合」文案不变）。
    target.statuses.push({
      type: 'cowardice',
      remaining: remaining ?? 1,
      appliedRound,
      sourceSkillType,
      sourceSkillId,
      pendingNextAct: true,
    });
    const durText = create.duration >= 999 ? '持续至战斗结束' : `持续 ${create.duration} 回合`;
    ctx.events.push({
      type: 'status_inflicted',
      unitId: target.general.id,
      statusType: type,
      detail: `下一次行动时进入怯战状态 ${durText}`,
    });
    return;
  }
  if (type === 'counter') {
    const counterCreate = create as Extract<CreateStatus, { type: 'counter' }>;
    target.statuses.push({
      type: 'counter',
      remaining: counterCreate.duration,
      rate: counterCreate.rate,
      appliedRound,
      sourceSkillType,
      sourceSkillId,
      sourceUnitId: casterId,
    });
    const durText = counterCreate.duration >= 999 ? '持续至战斗结束' : `持续 ${counterCreate.duration} 回合`;
    ctx.events.push({
      type: 'status_inflicted',
      unitId: target.general.id,
      statusType: type,
      detail: `反击 伤害率${counterCreate.rate}% ${durText}`,
    });
    return;
  }
  if (type === 'taunt') {
    target.statuses.push({
      type: 'taunt',
      remaining,
      // 「挑衅」的目标默认就是**施加者本人**（挑衅敌军全体使其攻击自身）。
      // 战法数据里 targetId 写成空串即表示「施加者」，由这里兜底填充 casterId，
      // 否则 `selectAttackTarget` 按空串找不到挑衅者、挑衅会静默失效
      // （2026-10-23 天下无双批次修正）。
      targetId: create.targetId || casterId,
      appliedRound,
      sourceSkillType,
      sourceSkillId,
    } as Status);
    ctx.events.push({
      type: 'status_inflicted',
      unitId: target.general.id,
      statusType: type,
      detail: `挑衅 ${create.duration >= 999 ? '持续至战斗结束' : `持续 ${create.duration} 回合`}`,
    });
    return;
  }
  // insight / siege / cover / 控制类：通用简化字段
  // （cover 额外带 protectId —— 援护单体「只为其抵挡普通攻击」；缺省 = 援护友军全体）
  target.statuses.push({
    type,
    remaining,
    appliedRound,
    sourceSkillType,
    sourceSkillId,
    ...(create.type === 'cover' && create.protectId ? { protectId: create.protectId } : {}),
    // 宝物「惑言」/「慑心」：控制延时状态（charges = 剩余可延时的控制次数）
    ...(create.type === 'control_extend'
      ? {
          charges: create.charges,
          ...(create.mainSkillOnly ? { mainSkillOnly: true } : {}),
          ...(create.skillTypes ? { skillTypes: create.skillTypes } : {}),
          // 宝物「观星」：延长概率与限定控制类型
          ...(create.extendChance != null ? { extendChance: create.extendChance } : {}),
          ...(create.types ? { types: create.types } : {}),
        }
      : {}),
    // 宝物「坚毅」：免疫的控制类型清单
    ...(create.type === 'control_immune' ? { types: create.types } : {}),
    // 宝物「不屈」/「破浪」：受击叠层（stacks 每回合开始清零）
    ...(create.type === 'hurt_stack'
      ? { mode: create.mode, perStack: create.perStack, maxStacks: create.maxStacks, stacks: 0 }
      : {}),
    // 宝物「蓄锐」：普攻计数叠层（counter 累计普攻次数、stacks 累计已触发层数）
    ...(create.type === 'treasure_basic_count'
      ? { every: create.every, perStack: create.perStack, maxStacks: create.maxStacks, stacks: 0, counter: 0, ...(create.skillTypes ? { skillTypes: create.skillTypes } : {}) }
      : {}),
    // 宝物「虎啸」（山君）：层数在行动时由「主战法给自身的攻击增伤总量 ÷ layerSize」实时算出
    ...(create.type === 'treasure_main_boost_trigger' ? { perCount: create.perCount, layerSize: create.layerSize } : {}),
    // 宝物「穿影」（镂影）：攻击伤害累计（counter 累次、pending 攒下的待触发次数）
    ...(create.type === 'treasure_attack_hit_charge'
      ? { every: create.every, rate: create.rate, range: create.range, counter: 0, pending: 0 }
      : {}),
    // 宝物「奋武」（奋髯）：普攻增伤总量阈值
    ...(create.type === 'ignore_evasion_basic_boost' ? { threshold: create.threshold } : {}),
    // 宝物「选锋」：普攻后的一次性策略增伤
    ...(create.type === 'treasure_basic_next' ? { rate: create.rate } : {}),
    // 宝物「仁心」/「矜节」/「济世」：恢复加成与恢复触发减伤
    ...(create.type === 'heal_out_boost' || create.type === 'heal_trigger_reduce' ? { rate: create.rate } : {}),
    // 宝物「鸠佑」/「归心」/「阵舞」
    ...(create.type === 'treasure_after_main'
      ? { perStack: create.perStack, maxStacks: create.maxStacks, stacks: 0 }
      : {}),
    ...(create.type === 'treasure_ally_active_heal' ? { every: create.every, rate: create.rate } : {}),
    ...(create.type === 'treasure_control_amplify'
      ? { rate: create.rate, ...(create.mainSkillOnly ? { mainSkillOnly: true } : {}) }
      : {}),
    ...(create.type === 'dot_tick_heal'
      ? { rate: create.rate, ...(create.dotTypes ? { dotTypes: create.dotTypes } : {}) }
      : {}),
    ...(create.type === 'treasure_prepare_skip'
      ? { atCast: create.atCast, ...(create.mainSkillOnly ? { mainSkillOnly: true } : {}) }
      : {}),
    // 宝物「不懈」：兵力越低恢复越高的档位参数
    ...(create.type === 'heal_low_troops'
      ? { perStep: create.perStep, ...(create.stepPct != null ? { stepPct: create.stepPct } : {}) }
      : {}),
  } as Status);
  ctx.events.push({
    type: 'status_inflicted',
    unitId: target.general.id,
    statusType: type,
    detail: `${isTreasureSource(sourceSkillId) ? `宝物【${treasureLabel(sourceSkillId)}】` : isChenshouSource(sourceSkillId) ? `陈寿特性【${chenshouLabel(sourceSkillId)}】` : ''}${statusName(type)} ${remaining} 回合`,
  });
}

/**
 * 回合结束的被动递减（雪奋短兵「每回合结束时使自身攻击距离 −1」）：
 * 携带 `rangeDecayPerRound` 的存活单位，若当前攻击距离 > min，则按 `perRound` 施加一条 `range_buff`
 * （负值、持续至战斗结束、同战法累加，由 `target.attackRangeOf` 求和生效）；到 `≤ min` 停止下降
 * （官方「攻击距离小于等于 1 时，不再触发攻击距离下降」）。由 `combat.runBattle` 回合末调用。
 */
export function physicalTargetDefense(attacker: UnitState, target: UnitState, ignoresDefense = false): number {
  if (ignoresDefense) return 0; // 忠克猛烈：本战法造成的伤害无视目标防御属性
  // 只吃「物理轨」无视防御（damageType 缺省 = physical；strategy 轨留给策略伤害用的目标谋略折减）
  const ignore = sumRates(
    attacker.statuses.filter(
      (s): s is Extract<Status, { type: 'ignore_def' }> => s.type === 'ignore_def' && (s.damageType ?? 'physical') === 'physical'
    ),
    'ignore_def'
  );
  return applyIgnoreDef(effectiveStat(target, 'defense'), ignore);
}

/** 策略伤害结算用的目标谋略：按攻击方「策略轨」ignore_def 比例折减（统军畏慎「无视敌方 60% 谋略属性」）。 */
function traitCtx(
  ctx: CombatContext | undefined,
  source: UnitState | undefined,
  target: UnitState | undefined,
  hit?: DamageHitContext
): TraitCombatContext | null {
  if (!source || !target) return null;
  const has = (t: 'confusion' | 'rampage' | 'cowardice' | 'hesitation') =>
    target.statuses.some((s) => s.type === t);
  return {
    attackerTraits: source.general.secondaryTraits,
    attackerTroop: source.general.secondaryTroop,
    targetTraits: target.general.secondaryTraits,
    targetTroop: target.general.secondaryTroop,
    targetHasStatus: has,
    targetHasActed: target.hasActedThisRound === true,
    targetTroops: target.troops,
    round: ctx?.currentRound ?? 1,
    targetPosition: target.general.position,
    distance: distanceBetween(ctx as CombatContext, source, target),
    attackerIsDefender: ctx?.defenderSide != null && source.side === ctx.defenderSide,
    targetIsDefender: ctx?.defenderSide != null && target.side === ctx.defenderSide,
    damageType: hit?.damageType,
    skillType: hit?.skillType,
    isPursuit: hit?.skillType === 'pursuit',
    isBurning: hit?.dotType === 'burning' || hit?.dotType === 'ignite',
    isDot: hit?.dotType != null,
    isBasicOrPursuit: hit?.damageSource === 'basic' || hit?.skillType === 'pursuit',
    isActiveSkill: hit?.skillType === 'active',
    lightCavalryAttackLeft: lightCavalryAttackLeft(source, ctx, hit),
  };
}

export function traitMods(
  ctx: CombatContext | undefined,
  source: UnitState | undefined,
  target: UnitState | undefined,
  hit?: DamageHitContext
): { caused: number; takeBoost: number; reduce: number } {
  const c = traitCtx(ctx, source, target, hit);
  if (!c) return { caused: 0, takeBoost: 0, reduce: 0 };
  try {
    return traitCombatModifiers(c);
  } catch {
    // distanceBetween 需要完整 ctx（单元测试直接构造的 ctx 可能缺 team 字段）：回退为零修正
    return { caused: 0, takeBoost: 0, reduce: 0 };
  }
}

/**
 * 避锐（疲兵沮意）：受击前**可消耗的那一层**对应的减伤档位（只读；层数消耗统一在 `applyDamage` 扣兵前处理）。
 * 攻击伤害取 `perStackRate`、策略伤害取 `perStackRateStrategy`（缺省回退攻击档）。
 * 口径（用户 2026-10-17）：避锐是「受到攻击/策略伤害降低」（包内 tb_cfg_skill_detail 21726401/02 =
 * effect 522 / 524），属**增减伤字段**（`buffMult` 单一总和池），不是独立乘区。
 */
export function consumeAttackCharges(ctx: CombatContext, attacker: UnitState, hit?: DamageHitContext): void {
  countLightCavalryAttack(ctx, attacker, hit);
  for (const s of [...attacker.statuses]) {
    if (s.type !== 'damage_boost' || s.charges == null) continue;
    if (s.direction === 'taken') continue;
    if (!statusMatchesHit(s, hit)) continue;
    s.charges -= 1;
    if (s.charges <= 0) attacker.statuses = attacker.statuses.filter((x) => x !== s);
  }
}

/**
 * 受击次数型 taken charges（文伐：下一次受到策略攻击）：
 * 本次伤害已计入该层（damageBoosts 在 applyDamage 之前算完），扣兵后再 −1，到 0 移除。
 * 攻击受击不匹配 strategy taken，不消耗。
 */
export function consumeTakenCharges(target: UnitState, hit: DamageHitContext): void {
  for (const s of [...target.statuses]) {
    if (s.type !== 'damage_boost' || s.direction !== 'taken' || s.charges == null) continue;
    if (!statusMatchesHit(s, hit)) continue;
    s.charges -= 1;
    if (s.charges <= 0) target.statuses = target.statuses.filter((x) => x !== s);
  }
  // 次数型减伤（磐阵善守「受到首次攻击/策略攻击的伤害大幅降低」）：匹配伤害扣兵后 −1
  for (const s of [...target.statuses]) {
    if (s.type !== 'damage_reduce' || s.charges == null) continue;
    if (!statusMatchesHit(s, hit)) continue;
    s.charges -= 1;
    if (s.charges <= 0) target.statuses = target.statuses.filter((x) => x !== s);
  }
}

/**
 * 造成伤害按份衰减（抚民励德「武将每次造成伤害时，自身该效果降低 1/4」）：
 * 携带者每次**实际造成伤害**（扣兵 > 0）后，其身上带 `dealParts` 的状态 −1 份——
 * 属性类 `amount = baseAmount × 剩余 / 初始`、减伤 `rate = baseRate × 剩余 / 初始`；归 0 移除。
 * 口径（推定）：与既有受击衰减（decayFifths）对称，按**每次伤害事件**记 1 份（多目标战法逐目标各计 1 次）。
 */
export function decayFifthsOnHit(ctx: CombatContext, target: UnitState, hit: DamageHitContext): void {
  for (const s of [...target.statuses]) {
    if (
      (s.type !== 'damage_boost' && s.type !== 'damage_reduce') ||
      s.fifths === undefined ||
      s.baseRate === undefined ||
      s.fifthsBase === undefined
    ) {
      continue;
    }
    if (!statusMatchesHit(s, hit)) continue;
    s.fifths -= 1;
    if (s.fifths <= 0) {
      target.statuses = target.statuses.filter((x) => x !== s);
      ctx.events.push({ type: 'status_expired', unitId: target.general.id, statusType: s.type });
      continue;
    }
    s.rate = s.baseRate * (s.fifths / s.fifthsBase);
    // 战报（官方口径，疮痍累身）：先「受到攻击伤害降低效果下降了」，再给递减后的新值。
    // 仅减伤轨推送（damage_boost 的恃强淬锋保持原事件流，零回归）。
    if (s.type === 'damage_reduce') {
      const kind = damageKindText(s.damageType);
      ctx.events.push({
        type: 'status_changed',
        unitId: target.general.id,
        statusType: s.type,
        detail: `受到${kind}降低效果下降了`,
      });
      const pct = Math.round(Math.abs(s.rate) * 100);
      const srcName = ctx.skills.get(s.sourceSkillId)?.name ?? s.sourceSkillId;
      ctx.events.push({
        type: 'status_changed',
        unitId: target.general.id,
        statusType: s.type,
        detail: `【${srcName}】使【${target.general.name}】受到${kind}降低${pct}%`,
      });
    }
  }
}

/**
 * 恃强淬锋：给持有者叠 1 层造成攻击伤害提高（sameSource 累加，maxStacks 封顶）。
 */
export function scaleDirectStatus(create: CreateStatus, caster: UnitState): CreateStatus {
  const c = create as unknown as Record<string, unknown>;
  if (c.growthRate === undefined) return create;
  if (!c.attackScaled && !c.defenseScaled && !c.speedScaled && !c.strategyScaled) return create;
  const attrKind: 'attack' | 'defense' | 'speed' | 'strategy' = c.attackScaled
    ? 'attack'
    : c.defenseScaled
      ? 'defense'
      : c.speedScaled
        ? 'speed'
        : 'strategy';
  const attr = effectiveStat(caster, attrKind);
  const growth = c.growthRate as number;
  if (typeof c.rate === 'number') {
    return {
      ...create,
      rate: roundRate(scaledValue(c.rate * 100, growth, attr)) / 100,
    } as unknown as CreateStatus;
  }
  if (typeof c.amount === 'number') {
    const scaled = scaledValue(Math.abs(c.amount), growth, attr);
    return { ...create, amount: Math.round(scaled) * Math.sign(c.amount) } as unknown as CreateStatus;
  }
  return create;
}

/**
 * 载体身上的这条状态是否就是某条 `allyDealStack` 轨的「跟踪状态」：
 * 同 `type` + 同 `direction`（缺省按 `caused`）+ 同 `damageType`（都缺省视为相同）。
 * ⚠️ 不能只按 `sourceSkillId` 回溯：同一战法可能**同时在两侧**挂状态——知己知彼我军侧挂
 * `caused` 增伤跟踪、敌军侧挂 `taken` 增伤（官方「使其受到该类型伤害提升」），
 * 若不比对身份，敌军身上那份 taken 状态会触发我军侧的 caused 轨，让**敌方自己**叠出
 * 「造成的伤害提高」（2026-10-18 用户报障：「目标选取对方是使敌方受到伤害提高，不是给敌方增伤」）。
 */
export function registerAllyActiveAttemptMark(ctx: CombatContext, caster: UnitState, skill: Skill): void {
  const cfg = skill.allyActiveAttemptStrike;
  if (!cfg) return;
  const allies = (caster.side === 'my' ? ctx.myTeam : ctx.enemyTeam).filter(
    (u) => u.alive && u.general.id !== caster.general.id
  );
  if (allies.length === 0) return;
  const target = allies.reduce((best, u) =>
    effectiveStat(u, 'attack') > effectiveStat(best, 'attack') ? u : best
  );
  ctx.allyActiveMarks ??= [];
  ctx.allyActiveMarks = ctx.allyActiveMarks.filter((m) => !(m.skillId === skill.id && m.casterId === caster.general.id));
  ctx.allyActiveMarks.push({
    unitId: target.general.id,
    casterId: caster.general.id,
    skillId: skill.id,
    output: cfg.output,
  });
}

/** 奇正之势：被标记友军试图发动主动战法时消耗标记，并以**该友军**为行动者结算其 output */
export function triggerAllyActStacks(ctx: CombatContext, actor: UnitState): void {
  const team = actor.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
  for (const holder of team) {
    if (!holder.alive) continue;
    // 「任意友军」= 除行动者自身以外的友军（待复核：官方另有「我军全体」措辞用于含己场景）
    if (holder === actor) continue;
    for (const id of holder.general.passiveSkillIds) {
      const skill = resolveSkill(ctx, id);
      if (skill?.type !== 'passive' || !skill.allyActStacks) continue;
      addPendingStack(ctx, holder, skill);
    }
  }
}

/** 「成功发动」后的统一监听入口（普攻 / 主动 / 追击三来源共用）：
 *  ① 行动者自身 `afterAct`（三军夺帅）；② 本侧 `allyActStacks` 叠层（奉令护蜀）。
 *  叠层发生在本次行动**之后**，不影响本次行动的伤害结算。 */
function addPendingStack(
  ctx: CombatContext,
  holder: UnitState,
  skill: Extract<Skill, { type: 'passive' }>
): void {
  const cfg = skill.allyActStacks;
  if (!cfg) return;
  const existing = holder.statuses.find(
    (s): s is Extract<Status, { type: 'pending_stacks' }> =>
      s.type === 'pending_stacks' && s.sourceSkillId === skill.id
  );
  if (existing) {
    existing.boostStacks = Math.min(cfg.maxStacks, existing.boostStacks + 1);
    existing.reduceStacks = Math.min(cfg.maxStacks, existing.reduceStacks + 1);
    ctx.events.push({
      type: 'status_inflicted',
      unitId: holder.general.id,
      statusType: 'pending_stacks',
      detail: `${skill.name} 增伤 ${existing.boostStacks}/${cfg.maxStacks} 层 · 减伤 ${existing.reduceStacks}/${cfg.maxStacks} 层`,
    });
    return;
  }
  // 每层数值：受攻击 / 受防御缩放（growthRate 未确认时不缩放、用基值），挂上时冻结
  const atk = effectiveStat(holder, 'attack');
  const def = effectiveStat(holder, 'defense');
  const perLayerBoost =
    cfg.boostAttackScaled && cfg.boostGrowthRate !== undefined
      ? roundRate(scaledValue(cfg.boostRate * 100, cfg.boostGrowthRate, atk)) / 100
      : cfg.boostRate;
  const perLayerReduce =
    cfg.reduceDefenseScaled && cfg.reduceGrowthRate !== undefined
      ? roundRate(scaledValue(cfg.reduceRate * 100, cfg.reduceGrowthRate, def)) / 100
      : cfg.reduceRate;
  holder.statuses.push({
    type: 'pending_stacks',
    boostStacks: 1,
    reduceStacks: 1,
    maxStacks: cfg.maxStacks,
    perLayerBoost,
    perLayerReduce,
    appliedRound: ctx.currentRound,
    sourceSkillType: 'passive',
    sourceSkillId: skill.id,
    sourceUnitId: holder.general.id,
  });
  ctx.events.push({
    type: 'status_inflicted',
    unitId: holder.general.id,
    statusType: 'pending_stacks',
    detail: `${skill.name} 增伤 1/${cfg.maxStacks} 层 · 减伤 1/${cfg.maxStacks} 层`,
  });
}

/**
 * 消耗「叠层待发」（奉令护蜀）——**两段分开清空**（用户 2026-10-19 口径，原话「二者分开计算」）：
 *  - 普攻打出 → 只清 `boostStacks`（本次普攻已按 层数×每层 吃到增伤），减伤层原样保留；
 *  - 受到实际伤害 → 只清 `reduceStacks`（本次伤害已按 层数×每层 吃到减伤），增伤层原样保留。
 * 两段都归零时才移除状态（`prune`）。
 */
export function consumePendingBoostStacks(ctx: CombatContext, unit: UnitState): void {
  consumePendingStacksBy(unit, 'boost', ctx);
}

export function consumePendingReduceStacks(ctx: CombatContext, unit: UnitState): void {
  consumePendingStacksBy(unit, 'reduce', ctx);
}

export function selectAttackTarget(ctx: CombatContext, unit: UnitState, enemies: UnitState[]): UnitState | null {
  // 挑衅：攻击者被挑衅 → 无视距离强制普攻挑衅者
  const taunt = getStatus(unit, 'taunt');
  if (taunt) {
    const taunter = enemies.find((e) => e.alive && e.general.id === taunt.targetId);
    if (taunter) {
      ctx.events.push({
        type: 'status_inflicted',
        unitId: unit.general.id,
        statusType: 'taunt',
        detail: `挑衅：强制普攻 ${taunter.general.name}`,
      });
      return taunter;
    }
  }
  // 援护改判在 `dealAttack` 里做（本次普攻确定目标之后），这里只做「选谁」。
  // 暴走：普攻目标池 = 敌我全体（不含自己），与主动战法同口径（用户 2026-10-19 报障：
  // 攻击距离内没有敌军时不再空转，照常打攻击距离内的友军）。
  return nearestEnemy(ctx, unit, rampageAwarePool(ctx, unit, enemies));
}

/** 援护改判：本次普攻的目标若被其**本方** cover 持有者保护 → 改为打那位保护者，并记 `cover` 事件。
 *  普攻的**每一次**（连击各刀 / 劲弩横扫 / 追击前的那一刀）都要过这里；追击与分兵随后跟随返回值。 */
export function rollOnHurt(
  ctx: CombatContext,
  caster: UnitState,
  _skill: Skill,
  cfg: OnHurtConfig
): { success: boolean; rate: number; baseRate: number } {
  let base = cfg.rate ?? 1;
  if (cfg.rateStrategyScaled || cfg.rateAttackScaled) {
    const growth = cfg.rateGrowthRate ?? 0.15;
    const attr = cfg.rateAttackScaled ? effectiveStat(caster, 'attack') : effectiveStat(caster, 'strategy');
    base = roundRate(scaledValue(base * 100, growth, attr)) / 100;
  }
  const rate = moraleTriggerRate(effectiveMorale(caster), base);
  return { success: ctx.rng.chance(rate), rate, baseRate: base };
}

