/**
 * 状态层：状态判定 / 命名 / 施加前处理 / tick / 清除
 * ---------------------------------------------------------------------------
 * 由 `scripts/tmp_split_action.mjs` 从 `engine/action.ts` 按**依赖层级**自动切出（P0-2 纯移动）。
 * 本层 36 个块 / 834 行，块文本逐字节照搬，未改写。
 */
import type {
  CommandSkill,
  CreateStatus,
  DotType,
  OnHealConfig,
  OutputCondition,
  Skill,
  SkillType,
  Status,
  StatusType,
  UnitState,
} from '../types';
import {
  traitStatBonus,
  statModOf,
  SECONDARY_TROOPS,
} from '../secondaryTroop';
import {
  distanceBetween,
} from '../target';
import {
  forceTargetRateOf,
  passesCasterPosition,
  teamFactionsSame,
  teamTroopsSame,
  casterTreasureKind,
  moraleTriggerRate,
  isAttackClassSkill,
  isDamageClassSkill,
  isStrategyClassSkill,
  LockedCommand,
  CombatContext,
  mixedPool,
  castUnit,
  NextActTickStatus,
  isNextActTickType,
  expiresAtRoundEnd,
  resolveSkill,
  hasStatus,
  getStatus,
  damageClassKey,
  SKILL_TYPE_PRIORITY,
  isBeneficialStatus,
  heishanFlat,
  effectiveMorale,
  DamageHitContext,
  firstHitReduceKind,
  firstHitReduceMatches,
  isAttackHitForProc,
  statusName,
  LIGHT_CAVALRY_ATTACK_LIMIT,
  changeStacksReduce,
  elephantImmuneToCommand,
  prunePendingStacks,
  clampPercent,
  findCoverGuard,
} from './base';

export function decreeForceTarget(ctx: CombatContext, unit: UnitState): UnitState | undefined {
  if (!ctx.decrees || ctx.decrees.length === 0) return undefined;
  ctx.decreeConsumed ??= new Set();
  const key = `${ctx.currentRound}:${unit.general.id}`;
  if (ctx.decreeConsumed.has(key)) return undefined;
  for (const d of ctx.decrees) {
    if (d.round !== ctx.currentRound) continue;
    const caster = castUnit(ctx, d.casterId);
    if (!caster || caster.side !== unit.side) continue;
    const skill = resolveSkill(ctx, d.skillId);
    const cfg = skill?.type === 'command' ? skill.imperialDecree : undefined;
    const target = ctx.myTeam.concat(ctx.enemyTeam).find((u) => u.general.id === d.targetId && u.alive);
    if (!cfg || !skill) continue;
    ctx.decreeConsumed.add(key);
    const morale = effectiveMorale(unit);
    const rate = moraleTriggerRate(morale, forceTargetRateOf(cfg));
    const success = ctx.rng.chance(rate);
    ctx.events.push({
      type: 'skill_trigger',
      unitId: unit.general.id,
      targetId: target?.general.id,
      skillId: skill.id,
      skillName: skill.name,
      success,
      rate: Math.round(rate * 100),
      baseRate: Math.round(forceTargetRateOf(cfg) * 100),
      morale,
    });
    return success ? target : undefined;
  }
  return undefined;
}

/** 首击强制选靶概率（含受谋略缩放：growthRate 给定时按携带者谋略缩放，未确认 → 基值）。 */
export function outputConditionMatches(
  ctx: CombatContext,
  caster: UnitState,
  require?: OutputCondition,
  unless?: OutputCondition
): boolean {
  const check = (cond: OutputCondition | undefined): boolean => {
    if (!cond) return true;
    if (cond.casterNames && cond.casterNames.length > 0) {
      if (!cond.casterNames.includes(caster.general.name)) return false;
    }
    if (cond.casterFactions && cond.casterFactions.length > 0) {
      if (!cond.casterFactions.includes(caster.general.faction)) return false;
    }
    const team = caster.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
    if (cond.teamFactionSame && !teamFactionsSame(team)) return false;
    if (cond.teamTroopSame && !teamTroopsSame(team)) return false;
    // 段级回合窗口 / 回合清单 / 奇偶交替（桃园结义：1~4 回合恢复、第 5 回合起策略攻击、交替援护）
    if (cond.startRound != null && ctx.currentRound < cond.startRound) return false;
    if (cond.endRound != null && ctx.currentRound > cond.endRound) return false;
    if (cond.rounds && !cond.rounds.includes(ctx.currentRound)) return false;
    if (cond.parity != null && (ctx.currentRound - (cond.startRound ?? 1)) % 2 !== cond.parity) return false;
    // 宝物分支（五兵之烈「当授予曹彰不同种类宝物时」）：按**施法者当前佩戴宝物**的种类匹配；
    // 未佩戴宝物 → '其他'（官方「其余宝物或未授予」与「其他」同类）。
    if (cond.casterTreasureKinds && cond.casterTreasureKinds.length > 0) {
      if (!cond.casterTreasureKinds.includes(casterTreasureKind(caster))) return false;
    }
    return true;
  };
  return check(require) && (unless ? !check(unless) : true);
}

/** 施法者佩戴宝物的种类（`src/data/treasures.ts` 的 type）；未佩戴/宝物 id 无效 → `'其他'` */
export function boostedBaseRate(unit: UnitState, skillType: SkillType, baseRate: number, skill?: Skill): number {
  let rate = baseRate;
  /** 次数型发动率提升（定军山「下 1 次攻击类主动或追击战法发动率提升 100%」）本次是否命中 */
  const used: Extract<Status, { type: 'trigger_boost' }>[] = [];
  for (const s of unit.statuses) {
    if (s.type !== 'trigger_boost') continue;
    if (s.skillTypes && s.skillTypes.length > 0 && !s.skillTypes.includes(skillType)) continue;
    // 攻击类过滤（侵掠如火）：只对输出含物理伤害的战法生效
    if (s.attackSkillsOnly && (!skill || !isAttackClassSkill(skill))) continue;
    // 仅携带者主战法（甚陷不惧）
    if (s.mainSkillOnly && (!skill || skill.id !== unit.general.mainSkillId)) continue;
    // 仅「可造成攻击伤害或策略伤害的战法」（甚陷不惧）
    if (s.damageSkillsOnly && (!skill || !isDamageClassSkill(skill))) continue;
    // 仅「可造成策略伤害的战法」（宝物「筹算」）
    if (s.strategySkillsOnly && (!skill || !isStrategyClassSkill(skill))) continue;
    // 仅「需要准备的主动战法」（宝物「熟虑」）
    if (s.preparedOnly && (!skill || !('prepare' in skill) || skill.prepare !== true)) continue;
    // 仅**指定战法槽**（尽言直谏：随机 2/3 个主动战法 → 只有被抽中的那些战法吃发动率提升）
    if (s.skillIds && s.skillIds.length > 0 && (!skill || !s.skillIds.includes(skill.id))) continue;
    if (s.additive === false) rate *= 1 + s.rate;
    else rate += s.rate;
    if (s.charges != null) used.push(s);
  }
  // 次数型：本次生效即消耗 1 次（无论发动率判定成败，官方「下 1 次…发动率提升」消耗于该次尝试）
  for (const s of used) {
    s.charges = (s.charges ?? 1) - 1;
    if (s.charges <= 0) unit.statuses = unit.statuses.filter((x) => x !== s);
  }
  return rate;
}

/**
 * 发动率：数字原样；区间则每次用 intInclusive 抽整数百分再 /100。满级战法不走区间。
 */
export function rampageAwarePool(ctx: CombatContext, unit: UnitState, fallback: UnitState[]): UnitState[] {
  return hasStatus(unit, 'rampage') ? mixedPool(ctx, unit) : fallback;
}

// ─── 指挥 / 被动管线 ───

/**
 * 指挥战法：准备阶段（战斗开始）触发一次
 *  - 一类（phase='prep'）：只释放一次。buff/状态照常施加；
 *    - roundRepeat 预备负面（战必/措手/白衣）：锁目标，条件满足时判定生效
 *    - delayedOutput（白衣）：按准备时兵力/属性**预先结算伤害**存入 storedDamage，到 atRound 回合直接打出
 *  - 二类（phase='round'）：不在此触发，由武将行动时判定
 */
export function consumePositionSnipe(
  ctx: CombatContext,
  unit: UnitState,
  kind: 'damage' | 'basic'
): UnitState | undefined {
  void kind;
  const snipes = ctx.positionSnipes?.filter((s) => s.unitId === unit.general.id) ?? [];
  if (snipes.length === 0) return undefined;
  ctx.positionSnipes = ctx.positionSnipes!.filter((s) => s.unitId !== unit.general.id);
  const enemies = unit.side === 'my' ? ctx.enemyTeam : ctx.myTeam;
  for (const s of snipes) {
    const caster = castUnit(ctx, s.casterId);
    const skill = resolveSkill(ctx, s.skillId);
    if (!caster || !caster.alive || !skill) continue;
    const rate = moraleTriggerRate(effectiveMorale(unit), s.chance);
    const success = ctx.rng.chance(rate);
    ctx.events.push({
      type: 'skill_trigger',
      unitId: unit.general.id,
      skillId: skill.id,
      skillName: skill.name,
      success,
      rate: Math.round(rate * 100),
      baseRate: Math.round(s.chance * 100),
      morale: effectiveMorale(unit),
    });
    if (!success) continue;
    const target = enemies.find((e) => e.alive && e.general.position === s.position);
    return target;
  }
  return undefined;
}

/** 二类指挥（奇兵拒北）：武将行动时判定。动态发动率：未生效+increment，生效重置为 base。施法者兵力为 0 后无法生效 */
export function casterMorale(ctx: CombatContext, casterId: string): number {
  const u = castUnit(ctx, casterId);
  return u ? effectiveMorale(u) : 100;
}

/** 速度最高的存活友军（奇兵拒北借行动；友军=同队其他武将，不含自己）。按生效速度（含速度增益）比较 */
export function isNextActTickStatus(s: Status): s is NextActTickStatus {
  if (!isNextActTickType(s.type)) return false;
  if (s.type === 'damage_boost' && 'charges' in s && s.charges != null) return false;
  // 次数型分兵（鱼鳞 / 飒沓如星 / 散射）：按普攻次数消耗，不按回合递减（同 damage_boost.charges）
  if (s.type === 'split' && 'charges' in s && s.charges != null) return false;
  return true;
}

/** 本回合结束清除（计险远近普攻增伤）：回合末 tickStatuses 移除，不按携带者行动递减。 */
export function hasRequiredSelfStatus(
  unit: UnitState,
  req: StatusType | StatusType[] | undefined,
): boolean {
  if (!req) return true;
  return Array.isArray(req) ? req.some((t) => hasStatus(unit, t)) : hasStatus(unit, req);
}

export function noteEnemyDamageThreshold(ctx: CombatContext, source?: UnitState): void {
  if (!source) return;
  for (const side of [ctx.myTeam, ctx.enemyTeam]) {
    for (const caster of side) {
      for (const id of caster.general.commandSkillIds) {
        const skill = resolveSkill(ctx, id);
        const cfg = skill?.type === 'command' ? skill.enemyDamageThreshold : undefined;
        if (!skill || !cfg) continue;
        // 「敌军全体」= 施法者对侧单位打出的伤害
        if (source.side === caster.side) continue;
        ctx.enemyDamageCounters ??= new Map();
        const key = `${caster.general.id}:${skill.id}`;
        const count = (ctx.enemyDamageCounters.get(key) ?? 0) + 1;
        if (count > cfg.count) continue;
        ctx.enemyDamageCounters.set(key, count);
        if (count < cfg.count || !caster.alive) continue;
        // 达标：下回合开始由施法者发动（目标到点时重选）
        ctx.pendingRoundOutputs ??= [];
        ctx.pendingRoundOutputs.push({
          atRound: ctx.currentRound + 1,
          casterId: caster.general.id,
          skillId: skill.id,
          targetIds: [],
          targetSide: cfg.targetSide ?? 'enemy',
          targetMode: cfg.targetMode ?? 'group',
          groupCount: 2,
          output: cfg.output,
        });
        ctx.skillRecastWindows ??= new Map();
        ctx.skillRecastWindows.set(key, ctx.currentRound + cfg.windowRounds);
      }
    }
  }
}

/**
 * 友军「再次发动」窗口判定（正始之变）：带 `enemyDamageThreshold` 的战法只在门槛达标后开启的窗口内生效
 * （未达标 = 不生效）；无门槛战法（赐剑长驱）整场生效。
 */
export function triggerDebuffResist(ctx: CombatContext, target: UnitState, statusType: StatusType): boolean {
  const team = target.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
  for (const caster of team) {
    if (!caster.alive) continue;
    for (const id of caster.general.commandSkillIds) {
      const skill = resolveSkill(ctx, id);
      if (skill?.type !== 'command' || !skill.debuffResist) continue;
      if (!skill.debuffResist.statuses.includes(statusType)) continue;
      const morale = effectiveMorale(caster);
      const rate = moraleTriggerRate(morale, skill.debuffResist.rate);
      const success = ctx.rng.chance(rate);
      ctx.events.push({
        type: 'skill_trigger',
        unitId: caster.general.id,
        targetId: target.general.id,
        skillId: skill.id,
        skillName: skill.name,
        success,
        rate: Math.round(rate * 100),
        baseRate: Math.round(skill.debuffResist.rate * 100),
        morale,
      });
      if (success) {
        ctx.events.push({
          type: 'status_resisted',
          unitId: target.general.id,
          skillId: skill.id,
          statusType,
        });
        return true;
      }
    }
  }
  return false;
}

/**
 * 施加状态入口（包装 `inflictStatusCore`）：状态落库后再跑「我军全体士气提升时」监听
 * （佐命晋武）——无论新建实例、同源刷新还是显式叠层，只要本次是**正士气提升**都算一次触发。
 */
export function statusClassKey(s: Status): string | undefined {
  if (s.type !== 'damage_boost' && s.type !== 'damage_reduce') return undefined;
  return damageClassKey(s);
}

/** 新施加效果的分类键；非增减伤返回 undefined。 */
export function createClassKey(c: CreateStatus): string | undefined {
  if (c.type !== 'damage_boost' && c.type !== 'damage_reduce') return undefined;
  return damageClassKey(c);
}

export function tickStatuses(ctx: CombatContext, units: UnitState[]): void {
  for (const unit of units) {
    if (!unit.alive) continue;
    for (const s of [...unit.statuses]) {
      if (s.type === 'evasion') {
        if (s.stacks <= 0) {
          unit.statuses = unit.statuses.filter((x) => x !== s);
        }
        continue;
      }
      if (expiresAtRoundEnd(s)) {
        unit.statuses = unit.statuses.filter((x) => x !== s);
        ctx.events.push({ type: 'status_expired', unitId: unit.general.id, statusType: s.type });
        continue;
      }
      if (s.appliedRound !== 0) continue; // 行动中施加：下次行动开始前递减
      if (s.type === 'pending_stacks') continue; // 叠层待发：不按回合递减（奉令护蜀）
      if (s.type === 'ignore_evasion') continue; // 无视规避：消耗制，不按回合递减（缚父临危）
      // 控制 +1 目标（鸾凤和鸣）：消耗制，不按回合递减
      if (s.type === 'control_spread') continue;
      // 受击判定标记（举义诛暴）：次数只在受击时消耗，不按回合递减
      if (s.type === 'hurt_control') continue;
      // 避锐（疲兵沮意）：层数只在受击时消耗，不按回合递减
      if (s.type === 'avoid_charge') continue;
      if (s.type === 'rest') continue; // 休整 remaining 只在跳恢复时递减
      // 次数型分兵（准备阶段施加）：不按回合递减
      if (s.type === 'split' && 'charges' in s && s.charges != null) continue;
      // split/insight/siege/sorcery/burning/panic/unrest/first_aid 都按 remaining 递减
      // （first_aid：Infinity 整场常驻恒不减；金匮要略前 3 回合到期移除）
      s.remaining -= 1;
      if (s.remaining <= 0) {
        unit.statuses = unit.statuses.filter((x) => x !== s);
        ctx.events.push({
          type: 'status_expired',
          unitId: unit.general.id,
          statusType: s.type,
        });
      }
    }
  }
}

/**
 * 回合前准备阶段（谋议宏图 / 恃强淬锋）：`round_start` 之后、单位行动之前。
 * 1. 带 `eighths` 的减伤/增伤（谋议宏图 / 虎豹督军）衰减 1/8（≤0 则移除）；**不对 fifths 做回合衰减**
 *    ⚠️ 时点（用户口径 2026-09-17 / 2026-09-18）：**第 1 回合保持满额 8/8**，从第 2 回合开始每回合 −1/8（第 8 回合 1/8）。
 *    这两张战法为 `settleOnFirstRound`：效果本身第 1 回合才开始结算（准备阶段不挂），见第 1.5 步。
 * 2. 被动 `selfPhysBoost.onRoundStart` 给持有者叠 1 层造成攻击伤害提高
 * 3. 一类指挥 `roundStartRepeat` 对锁定目标再结算（士气叠层，同战法累加）
 */
export function readyRoundStartRepeat(
  ctx: CombatContext,
  locked: LockedCommand
): { caster: UnitState; targets: UnitState[]; rs: NonNullable<CommandSkill['roundStartRepeat']> } | null {
  const skill = locked.skill;
  const rs = skill.roundStartRepeat;
  if (!rs) return null;
  // 全队累计伤害门槛（徽言龙凤）：未激活前整段不执行
  if (skill.teamDamageThreshold && !ctx.teamThresholdActive?.has(`${locked.casterId}:${skill.id}`)) {
    return null;
  }
  const caster = castUnit(ctx, locked.casterId);
  if (!caster) return null;
  if (!caster.alive && !skill.retainAfterDeath) return null;
  const targets = locked.targets.filter((t) => t.alive);
  if (targets.length === 0) return null;
  if (rs.startRound != null && ctx.currentRound < rs.startRound) return null;
  if (rs.endRound != null && ctx.currentRound > rs.endRound) return null;
  // 只在列出的回合执行（雅虑适时「第 3、5、7 回合开始时」）
  if (rs.rounds && !rs.rounds.includes(ctx.currentRound)) return null;
  if (rs.oddRounds && ctx.currentRound % 2 === 0) return null;
  return { caster, targets, rs };
}

/**
 * 一类指挥 `roundStartRepeat` 结算，按结算时点分两批：
 *  - `afterDelayed=false`：回合前准备阶段（`tickRoundStartStatuses`，单位行动前）；
 *  - `afterDelayed=true`：`triggerDelayedOutputs` 之后（`RoundStartRepeat.afterDelayedOutputs`）——
 *    酒池肉林段二「我军造成伤害大幅降低」若早于帝临回光的恐慌快照，会把 −99.99% 冻进 stored
 *    （整场只打 10%，用户 2026-10-19 报障）；延后结算仍覆盖第 3 回合的全部行动。
 */
export function removeBeneficialStatuses(
  ctx: CombatContext,
  target: UnitState,
  selfPrio: number,
  /** 战报 detail 前缀（如【汜水关】）；缺省 = 通用文案 */
  sourceLabel?: string
): void {
  if (!target.alive) return;
  const isRemovable = (s: Status) =>
    isBeneficialStatus(s) &&
    !('undispellable' in s && s.undispellable) &&
    SKILL_TYPE_PRIORITY[s.sourceSkillType] <= selfPrio;
  const removed = target.statuses.filter(isRemovable);
  if (removed.length === 0) return;
  for (const s of removed) {
    ctx.events.push({ type: 'status_expired', unitId: target.general.id, statusType: s.type });
  }
  target.statuses = target.statuses.filter((s) => !isRemovable(s));
  ctx.events.push({
    type: 'status_changed',
    unitId: target.general.id,
    statusType: removed[0].type,
    detail: sourceLabel ? `${sourceLabel}移除 ${removed.length} 个有益效果` : `移除 ${removed.length} 个有益效果`,
  });
}

/**
 * 规避判定（所有伤害结算点的统一入口）：
 * ① 层数式 `evasion`：消耗 1 层，必定免疫该次伤害。
 * ② 概率式 `evade_chance`（列营守险「受到下 N 次伤害时有 X% 几率进入规避状态，免疫该次伤害」）：
 *    每次受击消耗 1 次机会并掷 X%——命中则完全免疫该次伤害，未命中照常结算（机会同样消耗）。
 * stacks / charges <= 0 视为无效（不挡、不发 evasion_blocked），减到 0 时立刻移除，
 * 避免同回合后续伤害白嫖残留层。
 */
/**
 * 消耗制「无视规避」标记的**唯一消耗点**（缚父临危 code 515 一系）。
 *
 * 官方文案：「使友军中吕布**下一次造成的伤害**无视规避」——到期条件是「下一次伤害」**本身**，
 * 不是「下一次被规避的伤害」。所以：
 *   · 目标身上有没有规避层，都照常消耗（旧实现本来就是这个语义，本函数只是把它抽出来）；
 *   · 这一次伤害因为别的原因（战法自带 `ignoresEvasion` / 宝物奋武增伤过阈值）已经无视规避时，
 *     **同样要消耗** —— 否则标记会无限期留在身上，等于白嫖一次。
 *
 * 宝物「识破」是窗口型（`throughRound`）：在窗口内常驻生效、不消耗，由这里只报「有效」不删状态。
 *
 * @returns 本次伤害是否处于「无视规避」状态（调用方据此跳过规避判定）
 */
export function consumeIgnoreEvasionCharge(ctx: CombatContext, attacker: UnitState): boolean {
  // 有效标记 = 消耗制（throughRound 缺省）或窗口型（当前回合仍在窗口内）。
  // 「无视规避」登记为状态档（包内 515 conflictType 3），冲突域是 `sourceSkillType`：
  // 势无虚动（被动）/ 缚父临危·举抑臧否（主动）/ 计险远近（指挥）**跨大类共存**是合法的，
  // 所以身上可能同时有多条，读取侧必须确定性地只消耗 **1 条消耗制**。
  //
  // ⚠️ 旧实现用 `.find()` 取第一条：同一单位同时带窗口型（计险远近 / 宝物识破）与消耗制标记时，
  //    「是否消耗」取决于两条状态在数组里的先后 —— 那只是入栈顺序，不是语义（2026-12-13 修）。
  const valid = attacker.statuses.filter(
    (s): s is Extract<Status, { type: 'ignore_evasion' }> =>
      s.type === 'ignore_evasion' &&
      (s.throughRound == null || ctx.currentRound <= s.throughRound)
  );
  if (valid.length === 0) return false;
  // 消耗制标记：伤害**已经发生**就用掉一条，与「本次是否因别的原因已无视规避」无关
  // （见上方关于奋武 / 战法自带 ignoresEvasion 的口径）。窗口型（throughRound）不消耗。
  const charge = valid.find((s) => s.throughRound == null);
  if (charge) {
    attacker.statuses = attacker.statuses.filter((s) => s !== charge);
    ctx.events.push({ type: 'status_expired', unitId: attacker.general.id, statusType: 'ignore_evasion' });
  }
  return true;
}

export function consumeEvasion(ctx: CombatContext, target: UnitState, sourceId: string): boolean {
  // 缚父临危：攻击方带「下一次造成的伤害无视规避」标记时，跳过规避判定并消耗该标记
  // （覆盖任意伤害类型；所有伤害路径统一经本入口，故此处只此一处接线）
  const attacker = sourceId ? castUnit(ctx, sourceId) : undefined;
  if (attacker && consumeIgnoreEvasionCharge(ctx, attacker)) return false;
  const ev = getStatus(target, 'evasion');
  if (ev && ev.stacks > 0) {
    ev.stacks -= 1;
    if (ev.stacks <= 0) {
      target.statuses = target.statuses.filter((s) => s !== ev);
    }
    ctx.events.push({
      type: 'evasion_blocked',
      unitId: target.general.id,
      sourceId,
      remainingStacks: ev.stacks,
    });
    return true;
  }
  const ec = getStatus(target, 'evade_chance');
  if (ec && ec.charges > 0) {
    ec.charges -= 1;
    const evaded = ctx.rng.chance(ec.rate);
    if (ec.charges <= 0) {
      target.statuses = target.statuses.filter((s) => s !== ec);
    }
    if (evaded) {
      ctx.events.push({
        type: 'evasion_blocked',
        unitId: target.general.id,
        sourceId,
        remainingStacks: ec.charges,
      });
      return true;
    }
  }
  return false;
}

/** 黑山长弓「趋利」：面板最高属性 +10、最低 −20（同值两边都吃）。 */
export function effectiveStat(
  unit: UnitState,
  kind: 'attack' | 'defense' | 'strategy' | 'speed',
  opts?: { ignoreExpired?: boolean }
): number {
  const g = unit.general;
  const base = kind === 'attack' ? g.attack : kind === 'defense' ? g.defense : kind === 'strategy' ? g.strategy : g.speed;
  const formation = unit.formationBonus?.[kind] ?? 0;
  // 兵种特性点数加成（利刃：每个非主动战法 +22 攻击；地利：按站位加四维）
  const traitFlat = traitStatBonus(g, kind);
  // 二级兵种永久属性（死士 攻/防/谋 +18、轻骑兵 速度 +15）
  const troopFlat = statModOf(g.secondaryTroop, kind) + heishanFlat(g, kind);
  const buffs = unit.statuses.filter((s) => {
    if (opts?.ignoreExpired && 'remaining' in s && typeof s.remaining === 'number' && s.remaining <= 0) {
      return false;
    }
    return kind === 'attack' ? s.type === 'attack_buff'
      : kind === 'defense' ? s.type === 'defense_buff'
        : kind === 'strategy' ? s.type === 'strategy_buff'
          : s.type === 'speed_buff';
  });
  const flat = formation + traitFlat + troopFlat + buffs.reduce((acc, s) => acc + (('amount' in s && !('percent' in s && s.percent) ? s.amount : 0) as number), 0);
  const troopPct = (g.secondaryTroop ? SECONDARY_TROOPS[g.secondaryTroop].statPct ?? 0 : 0)
    + (g.secondaryTroop === '白波轻骑' && kind === 'speed' ? g.commandSkillIds.length * 10 : 0);
  const pct = troopPct + buffs.reduce((acc, s) => acc + (('amount' in s && 'percent' in s && s.percent ? s.amount : 0) as number), 0);
  const eff = base + flat;
  if (pct === 0) return eff;
  // 四舍五入按绝对值（-31.5 → -32，与「降低 32 点」直觉一致）
  const bonus = Math.round(Math.abs((eff * pct) / 100)) * Math.sign(pct);
  return eff + bonus;
}

/**
 * 攻击伤害用的目标防御：先生效属性，再按攻击方 ignore_def 比例折减。
 * 攻防差 = 攻击 − 目标防御 × (1 − 无视比例)。
 */
export function statusMatchesHit(
  s: { damageSource?: 'basic' | 'skill'; skillTypes?: SkillType[]; damageType?: 'physical' | 'strategy'; dotTypes?: DotType[]; skillIds?: string[]; attackOnly?: boolean; excludeDot?: boolean },
  hit?: DamageHitContext
): boolean {
  if (!hit) return true;
  // 仅「进行攻击」（缚父临危）：普攻 / 物理主动 / 追击，不含分兵溅射、反击、指挥代打与 DoT
  if (s.attackOnly && !isAttackHitForProc(hit)) return false;
  // 排除持续性伤害（计险远近「首次**攻击或策略攻击**」：DoT 跳伤/引燃/引爆不算攻击，不吃本减伤）
  if (s.excludeDot && hit.dotType != null) return false;
  if (s.damageSource && hit.damageSource && s.damageSource !== hit.damageSource) return false;
  if (s.damageType && hit.damageType && s.damageType !== hit.damageType) return false;
  if (s.dotTypes && s.dotTypes.length > 0) {
    if (!hit.dotType || !s.dotTypes.includes(hit.dotType)) return false;
  }
  // 指定战法维（守静却敌）：hit 未带 skillId（普攻/分兵/反击等）时视为不匹配
  if (s.skillIds && s.skillIds.length > 0) {
    if (!hit.skillId || !s.skillIds.includes(hit.skillId)) return false;
  }
  if (s.skillTypes && s.skillTypes.length > 0) {
    if (!hit.skillType || !s.skillTypes.includes(hit.skillType)) return false;
  }
  return true;
}

/** 受击方减伤合计；hit 过滤后仍走 formulas.sumRates，不改其签名。
 *  条件减伤（人公将军）：`requireSelfStatus` 未满足时本减伤不生效（按**携带者当前**状态实时判定）。 */
export function isLowerCostAttacker(ctx: CombatContext, target: UnitState): boolean {
  const attacker = ctx.actingUnitId ? castUnit(ctx, ctx.actingUnitId) : undefined;
  if (!attacker || attacker === target) return false;
  return attacker.general.cost < target.general.cost;
}

/**
 * 宝物「强固」/ 计险远近「每回合首次攻击或策略攻击」：本次实际扣兵后标记「本回合已用」
 * （applyDamage 扣兵后调用）。
 *
 * **必须按该状态自己的过滤维判定**：只有**本次伤害真的吃到了这条减伤**才消耗每回合额度 ——
 * 否则「普攻命中」会把只对策略攻击生效的额度顶掉（计险远近前锋段会被普攻白吃），
 * DoT 跳伤同理（`excludeDot`）。判定只依赖 `damageType` / `dotType`（`applyDamage` 拿得到），
 * 与 `sumReduce` 的过滤维（`firstHitReduceMatches` + `excludeDot`）保持一致，故两侧不会漂移。
 */
export function markFirstHitReduceUsed(
  ctx: CombatContext,
  target: UnitState,
  hit?: DamageHitContext
): void {
  for (const s of target.statuses) {
    if (s.type !== 'damage_reduce' || !s.firstHitPerRound) continue;
    // 判定维只依赖 hit.damageType / hit.dotType（applyDamage 拿得到），故与 sumReduce 口径不会漂移；
    // 「不认的战法类型」不做排除——每回合首次减伤本就不按战法类型筛（skillType 在 applyDamage 处不可得）。
    if (!firstHitReduceMatches(s, hit)) continue;
    if (s.excludeDot && hit?.dotType != null) continue;
    ctx.firstHitReduceKeys ??= new Set();
    ctx.firstHitReduceKeys.add(
      `${ctx.currentRound}:${target.general.id}:${s.sourceSkillId}:${firstHitReduceKind(s, hit)}`
    );
  }
}

/**
 * 「每回合首次」减伤的**判定维**（去重键尾段，进 key 才能各记一次）：
 * - 缺省（`true`，宝物「强固」）：全部伤害共用一个键 —— 本回合第一次实际扣兵即用掉；
 * - `'attack'` / `'strategy'`（计险远近）：只对**攻击 / 策略攻击**伤害生效，且**两类各记一次**
 *   （先吃到一次策略攻击不会顶掉本回合剩余的攻击伤害减伤，反之亦然）。
 * 判定维取自本次伤害类型（`DamageHitContext.damageType`）：官方「每回合受到的首次**攻击**或
 * **策略攻击**伤害」= 物理 / 策略两类，两类各限一次。
 */
export function attackProcBoostOf(ctx: CombatContext, source: UnitState, hit?: DamageHitContext): number {
  if (!isAttackHitForProc(hit)) return 0;
  let boost = 0;
  for (const id of source.general.passiveSkillIds) {
    const skill = resolveSkill(ctx, id);
    if (skill?.type !== 'passive') continue;
    const cfg = skill.attackProcBoost;
    if (!cfg) continue;
    if (ctx.rng.chance(cfg.chance)) boost += cfg.rate;
  }
  return boost;
}

export function redirectPhysicalHit(ctx: CombatContext, original: UnitState): UnitState {
  const team = original.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
  for (const u of team) {
    if (!u.alive) continue;
    for (const id of u.general.passiveSkillIds) {
      const skill = resolveSkill(ctx, id);
      if (skill?.type !== 'passive' || !skill.redirectAllyPhysical) continue;
      const cfg = skill.redirectAllyPhysical;
      if (ctx.currentRound < 1 || ctx.currentRound > cfg.rounds) continue;
      if (!cfg.positions.includes(u.general.position)) continue;
      return u;
    }
  }
  return original;
}

/**
 * 次数型「下一次攻击」：一次 physical/strategy/positional 输出或一次普攻消耗 1 次（不按目标数）。
 * 只扣 caused（青丘 / 全军突击），taken 由受击路径消耗。
 * `hit` 过滤不匹配的 charges（虎步关右 physical 不被策略消耗）；无 hit 时不过滤（兼容青丘等无过滤 charges）。
 */
/** 轻骑兵「轻骑冲阵」前 4 次攻击上限（用户 2026-09-20 口径） */
export function lightCavalryAttackLeft(
  attacker: UnitState,
  ctx: CombatContext | undefined,
  hit?: DamageHitContext
): boolean {
  if (attacker.general.secondaryTroop !== '轻骑兵') return false;
  if (!isAttackHitForProc(hit)) return false;
  const used = ctx?.lightCavalryAttacks?.get(attacker.general.id) ?? 0;
  return used < LIGHT_CAVALRY_ATTACK_LIMIT;
}

/** 记录一次「进行攻击」（轻骑兵计数器）；只在真正打出攻击时调用。
 *  轻骑兵「前 4 次攻击」：普攻 / 物理主动 / 追击都算，分兵溅射不算（isAttackHitForProc 口径）。 */
export function countLightCavalryAttack(ctx: CombatContext, attacker: UnitState, hit?: DamageHitContext): void {
  if (attacker.general.secondaryTroop !== '轻骑兵') return;
  if (!isAttackHitForProc(hit)) return;
  ctx.lightCavalryAttacks ??= new Map();
  const used = ctx.lightCavalryAttacks.get(attacker.general.id) ?? 0;
  ctx.lightCavalryAttacks.set(attacker.general.id, used + 1);
}

/**
 * 追击战法「已发动」即消耗「下一次追击增伤」类次数状态（势无虚动）。
 *
 * 官方 200949：「战斗中，自身每次试图发动追击战法时，使下一次造成伤害无视规避，且下一次发动追击战法
 * 造成的伤害提升40.0%，伤害提升效果最多可叠加3次」——消耗点是**下一次追击战法发动**（仓库 2026-09-19
 * 用户确认的「消耗制」，下次追击打出即整条消耗）。
 *
 * 2026-10-18 用户报障（黄盖 100% 发动 烈火焚舟）：「释放以后势无虚动的 buff 没有正确清除，反而叠加两次」。
 * 根因：`consumeAttackCharges` 只挂在 `executeSkillOutputs` 的**伤害分支**上，而烈火焚舟的 output 只有
 * `inflict_status`（挂燃烧，无直接伤害）→ 伤害分支永不执行 → 层数只涨不清（第 2 次判定就显示「提高 80%」，
 * 挂上的燃烧也随之按 2 层放大）。
 * 现口径：成功发动后兜底扣一次；本次已在伤害分支扣过（charges 已变小 / 状态已移除）的不再重复扣。
 */
export function decayOnDealStatuses(ctx: CombatContext, source: UnitState): void {
  for (const s of [...source.statuses]) {
    if (!('dealParts' in s) || s.dealParts === undefined || s.dealPartsBase === undefined || s.dealPartsBase <= 0) continue;
    const parts = s.dealParts;
    const base = s.dealPartsBase;
    const next = parts - 1;
    if (next <= 0) {
      source.statuses = source.statuses.filter((x) => x !== s);
      ctx.events.push({ type: 'status_expired', unitId: source.general.id, statusType: s.type });
      continue;
    }
    s.dealParts = next;
    if ('rate' in s && s.baseRate !== undefined) {
      s.rate = s.baseRate * (next / base);
    } else if ('amount' in s && s.baseAmount !== undefined) {
      s.amount = Math.round(s.baseAmount * (next / base));
    }
    ctx.events.push({
      type: 'status_changed',
      unitId: source.general.id,
      statusType: s.type,
      detail: `${statusName(s.type)}衰减（剩余 ${next}/${base}）`,
    });
  }
}

/**
 * 受击叠层（凤仪亭「自身攻击造成的伤害提高 20.0%，受到伤害后可额外叠加 3 次，持续 2 回合」）：
 * 携带者每受到 1 次**实际扣兵**伤害后，其带 `perStack`（`hurtStackPer` 冻结值）的 damage_boost
 * +1 层：`stacks` +1、`rate` += perStack，达到 `maxStacks` 停止（层数不按回合递减，duration 照常）。
 */
export function accumulateStacksConsume(ctx: CombatContext, attacker: UnitState, points: number): void {
  if (!Number.isFinite(points) || points === 0) return;
  const team = attacker.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
  for (const holder of team) {
    if (!holder.alive) continue;
    for (const id of holder.general.commandSkillIds) {
      const skill = resolveSkill(ctx, id);
      const cfg = skill?.type === 'command' ? skill.stacksConsume : undefined;
      if (!cfg) continue;
      ctx.stacksConsumeCounters ??= new Map<string, { acc: number; stacks: number }>();
      const key = `${holder.general.id}:${skill!.id}`;
      const state = ctx.stacksConsumeCounters.get(key) ?? { acc: 0, stacks: 0 };
      if (state.stacks < cfg.maxStacks) {
        state.acc += points;
        while (state.acc >= cfg.threshold && state.stacks < cfg.maxStacks) {
          state.acc -= cfg.threshold;
          state.stacks += 1;
        }
      }
      ctx.stacksConsumeCounters.set(key, state);
    }
  }
}

/**
 * 【扬砂】消耗换额外普攻（伏波扬砂）：携带者普攻后每 `consumePerAttack` 层换 1 次额外普攻。
 * 层数足够且可普攻（非怯战）时扣层并返回 true，调用方追加一次普攻（可重复触发至不足 4 层）。
 */
export function consumeStacksForExtraAttack(ctx: CombatContext, unit: UnitState, canNormalAttack: boolean): boolean {
  if (!canNormalAttack || !unit.alive) return false;
  for (const id of unit.general.commandSkillIds) {
    const skill = resolveSkill(ctx, id);
    const cfg = skill?.type === 'command' ? skill.stacksConsume : undefined;
    if (!cfg) continue;
    const state = ctx.stacksConsumeCounters?.get(`${unit.general.id}:${skill!.id}`);
    if (!state || state.stacks < cfg.consumePerAttack) continue;
    state.stacks -= cfg.consumePerAttack;
    return true;
  }
  return false;
}

/**
 * 【避锐治气】受击「增减伤净幅度」累计：受击者每受到 1 次伤害（实际扣兵 > 0），把该次伤害的
 * 增减伤净幅度（百分点，`buffMult(...) − 1` ×100，与伏波扬砂 `stacksConsume` 同口径）累入其
 * **独立**计数器；每满 `threshold`（50）扣阈值，按 `chance`（走士气）判定一次，命中则该次由
 * **受击者自身**（行动者）结算 `output`（`target:'self'` 恢复自身 + 敌军随机单体造成伤害 −10%）。
 * 计数走 `ctx.takenMagnitudeCounters`（键 `${victimId}:${casterId}:${skillId}`，整场累计不重置）。
 * 口径：以「实际扣兵 > 0」为准（规避 / 免疫整次未扣兵不累计，与伏波扬砂「命中后」同）；
 * 只统计**本战法锁定的我军目标**。
 */
export function findSealLedger(
  ctx: CombatContext,
  target: UnitState
): { skillId: string; casterId: string; carried: number } | undefined {
  return ctx.sealLedgers?.find((l) => {
    const holder = castUnit(ctx, l.casterId);
    return holder?.alive === true && holder.side === target.side;
  });
}

/**
 * 「控制效果 +1 目标」的额外目标（鸾凤和鸣）：施法者**距离内**、未在本段目标池内的随机 1 个存活敌军。
 * 无可用目标时返回 undefined —— 此时标记保留到下一次控制（不白消耗）。
 * 导出供机制契约测试（tests/control_spread.test.ts）直接断言「优先取未受该控制的敌军」。
 */
export function pickExtraControlTarget(
  ctx: CombatContext,
  caster: UnitState,
  range: number,
  hitIds: string[],
  preferType?: StatusType
): UnitState | undefined {
  const enemies = caster.side === 'my' ? ctx.enemyTeam : ctx.myTeam;
  const candidates = enemies.filter(
    (e) => e.alive && !hitIds.includes(e.general.id) && distanceBetween(ctx, caster, e) <= range
  );
  if (candidates.length === 0) return undefined;
  /**
   * 优先选「当前还没有该控制」的敌军（2026-10-18 用户报障后加）：
   * 「额外对一个目标生效」要在战报里看得见 —— 若随机到的额外目标本来就处于该控制，
   * 同源重挂只是刷新、不发事件，玩家看到的就是「状态被消耗却什么都没发生」。
   * 全部候选都已被该控制时退回全体候选（仍按官方口径额外施加一次，走刷新）。
   */
  const fresh = preferType ? candidates.filter((e) => !hasStatus(e, preferType)) : candidates;
  const pool = fresh.length > 0 ? fresh : candidates;
  return pool[ctx.rng.int(pool.length)];
}

/** 消耗「控制效果 +1 目标」标记（鸾凤和鸣）：打出控制后移除并记 status_expired */
export function gainStacksReduceOnDeal(ctx: CombatContext, source?: UnitState): void {
  if (!source?.alive) return;
  for (const id of source.general.passiveSkillIds) {
    const skill = resolveSkill(ctx, id);
    if (skill?.type !== 'passive' || !skill.stacksReduceHeal) continue;
    if (!passesCasterPosition(skill, source)) continue;
    changeStacksReduce(ctx, source, skill, +1);
  }
}

/**
 * 「发动需要准备的主战法时」钩子（谋定后动）：**进入准备**时对携带者执行 output（用户确认时点）。
 */
export function rollCastChance(ctx: CombatContext, unit: UnitState, skill: Skill, base: number): boolean {
  const morale = effectiveMorale(unit);
  const rate = moraleTriggerRate(morale, base);
  const success = ctx.rng.chance(rate);
  ctx.events.push({
    type: 'skill_trigger',
    unitId: unit.general.id,
    skillId: skill.id,
    skillName: skill.name,
    success,
    rate: Math.round(rate * 100),
    baseRate: Math.round(base * 100),
    morale,
  });
  return success;
}

/**
 * 「目标下一次行动前」延迟结算（道行险阻）：目标行动开始前，由原施法者对其结算排入的 output
 * （目标或施法者已阵亡则跳过；结算后条目消耗）。
 */
export function filterCommandTargets(targets: UnitState[], skillType: SkillType): UnitState[] {
  if (skillType !== 'command') return targets;
  return targets.filter((t) => !elephantImmuneToCommand(skillType, t));
}

export function consumePendingStacksBy(
  unit: UnitState,
  kind: 'boost' | 'reduce',
  ctx: CombatContext
): void {
  const hits = unit.statuses.filter(
    (s): s is Extract<Status, { type: 'pending_stacks' }> =>
      s.type === 'pending_stacks' && (kind === 'boost' ? s.boostStacks > 0 : s.reduceStacks > 0)
  );
  if (hits.length === 0) return;
  for (const s of hits) {
    const used = kind === 'boost' ? s.boostStacks : s.reduceStacks;
    if (kind === 'boost') s.boostStacks = 0;
    else s.reduceStacks = 0;
    const skillName = resolveSkill(ctx, s.sourceSkillId)?.name ?? '叠层待发';
    ctx.events.push({
      type: 'status_changed',
      unitId: unit.general.id,
      statusType: 'pending_stacks',
      detail:
        kind === 'boost'
          ? `${skillName} 普攻消耗 ${used} 层增伤（剩余减伤 ${s.reduceStacks} 层）`
          : `${skillName} 受击消耗 ${used} 层减伤（剩余增伤 ${s.boostStacks} 层）`,
    });
  }
  prunePendingStacks(ctx, unit);
}

/** 两段计数器都归零 → 移除叠层待发（各发一条 status_expired）。 */
export function applyCoverRedirect(ctx: CombatContext, victim: UnitState): UnitState {
  const guard = findCoverGuard(ctx, victim);
  if (!guard) return victim;
  const coverStatus = guard.statuses.find((s) => s.type === 'cover');
  ctx.events.push({
    type: 'cover',
    unitId: guard.general.id,
    targetId: victim.general.id,
    skillId: coverStatus && 'sourceSkillId' in coverStatus ? coverStatus.sourceSkillId : undefined,
  });
  return guard;
}

/** 普通攻击：返回本次普攻**实际结算的目标**（含援护改判 / 承担改判），供追击与分兵跟随；无法普攻返回 null */
export function decayWoundedPool(ctx: CombatContext): number {
  const cfg = ctx.woundedMortality;
  if (!cfg) return 0;
  const rate = clampPercent(cfg.woundedDecayRate);
  if (rate <= 0) return 0;
  let total = 0;
  for (const u of [...ctx.myTeam, ...ctx.enemyTeam]) {
    if (u.wounded <= 0) continue;
    const dead = Math.round((u.wounded * rate) / 100);
    if (dead <= 0) continue;
    u.wounded -= dead;
    u.totalDead += dead;
    total += dead;
  }
  return total;
}

/** 受恢复触发：被恢复者是否匹配战法 victim 侧（self=施法者自身 / ally=同侧含自己） */
export function rollOnHeal(
  ctx: CombatContext,
  caster: UnitState,
  cfg: OnHealConfig
): { success: boolean; rate: number; baseRate: number } {
  const base = cfg.rate ?? 1;
  const rate = moraleTriggerRate(effectiveMorale(caster), base);
  return { success: ctx.rng.chance(rate), rate, baseRate: base };
}

/** 受恢复触发效果落点：self=只对施法者结算；allies=友军全体（含自己）；
 *  victim=只对**本次被恢复的武将**结算（守静却敌：层数只叠在被恢复者身上）。 */
