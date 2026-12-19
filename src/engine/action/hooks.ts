/**
 * 钩子层：回调进核心团的触发器（依赖 core，故位于 core 之上）
 * ---------------------------------------------------------------------------
 * 由 `scripts/tmp_split_action.mjs` 从 `engine/action.ts` 按**依赖层级**自动切出（P0-2 纯移动）。
 * 本层 46 个块 / 2463 行，块文本逐字节照搬，未改写。
 */
import type {
  BattleEvent,
  CommandSkill,
  DamageType,
  PassiveSkill,
  Skill,
  SkillOutput,
  Status,
  StatusType,
  UnitState,
} from '../types';
import {
  calcDamage,
  applyIgnoreDef,
  applyTroopCap,
  scaledValue,
  roundRate,
  buffMult,
  calcHealAmount,
  sumRates,
} from '../formulas';
import {
  skillTargets,
  distanceBetween,
  adjacentUnits,
  attackRangeOf,
  attackTargetsInRange,
  attackDistanceBetween,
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
  rollTriggerRate,
  LockedCommand,
  CombatContext,
  mixedPool,
  MANWANG_TROOPS,
  casterName,
  castUnit,
  troopRatioMatches,
  resolveSkill,
  hasStatus,
  getStatus,
  isBeneficialStatus,
  effectiveMorale,
  DamageHitContext,
  statusName,
  snapshotPursuitBoostCharges,
  consumePursuitBoostOnCast,
  consumeSplitCharges,
  YANGSHA_MAX_EXTRA_ATTACKS,
  StacksReducePassive,
  elephantImmuneToCommand,
  expireRetaliateOnCasterAct,
  consumeBasicIgnoreDef,
} from './base';
import {
  decreeForceTarget,
  boostedBaseRate,
  rampageAwarePool,
  consumePositionSnipe,
  readyRoundStartRepeat,
  consumeEvasion,
  consumeIgnoreEvasionCharge,
  effectiveStat,
  redirectPhysicalHit,
  accumulateStacksConsume,
  consumeStacksForExtraAttack,
  rollCastChance,
  filterCommandTargets,
  applyCoverRedirect,
} from './status';
import {
  computeStoredDamage,
  fastestAlly,
  markStatusesOnActStart,
  endUnitAct,
  physicalTargetDefense,
  consumeAttackCharges,
  scaleDirectStatus,
  consumePendingBoostStacks,
  selectAttackTarget,
} from './modifiers';
import {
  sumReduce,
  damageBoosts,
  collectDamageModifiers,
} from './flow';
import {
  triggerStackBuff,
  dealDotDamage,
  inflictStatus,
  applySelfPhysBoost,
  loseStacksReduceOnEvent,
  triggerAfterEnemyActWatch,
  executeSkillOutputs,
  runPostActiveCastHooks,
  triggerActHooks,
  executeSkillWithTargets,
  triggerPursuitCastHooks,
  recoverTroops,
  triggerUnrestOnBasic,
  applyDamage,
} from './core';

export function triggerRoundEndCommands(ctx: CombatContext): void {
  for (const l of ctx.lockedCommands) {
    const skill = l.skill;
    if (skill.type !== 'command') continue;
    const mag = skill.takenMagnitudeTrigger;
    const needMag = mag?.roundEndExtra === true && ctx.currentRound <= mag.endRound;
    if (!skill.roundEndOutput && !needMag) continue;
    const caster = ctx.myTeam.concat(ctx.enemyTeam).find((u) => u.general.id === l.casterId);
    if (!caster) continue;
    if (!caster.alive && !skill.retainAfterDeath) continue;
    const aliveTargets = l.targets.filter((t) => t.alive);
    if (aliveTargets.length === 0) continue;
    if (needMag && mag) {
      for (const t of aliveTargets) executeSkillOutputs(ctx, t, skill, [t], mag.output);
    }
    if (skill.roundEndOutput) executeSkillOutputs(ctx, caster, skill, aliveTargets, skill.roundEndOutput);
  }
}

/**
 * 「敌军每回合首次受到持续性伤害时」（衔命建功，XP周瑜）：敌方单位本回合首次吃到 DoT 伤害后，
 * 由**对侧**存活携带者按 `rate` 判定（士气修正、逐次发 skill_trigger）；命中则对该敌方单位结算 output。
 * 去重键 `${round}:${skillId}:${targetId}`（「每回合首次」；跨来源不重置，**推定**）。
 */
export function triggerImperialDecrees(ctx: CombatContext): void {
  for (const l of ctx.lockedCommands) {
    const skill = l.skill;
    if (skill.type !== 'command' || !skill.imperialDecree) continue;
    const caster = ctx.myTeam.concat(ctx.enemyTeam).find((u) => u.general.id === l.casterId);
    if (!caster) continue;
    if (!caster.alive && !skill.retainAfterDeath) continue;
    const enemies = (caster.side === 'my' ? ctx.enemyTeam : ctx.myTeam).filter((u) => u.alive);
    if (enemies.length === 0) continue;
    const target = enemies[ctx.rng.int(enemies.length)];
    ctx.decrees = (ctx.decrees ?? []).filter((d) => d.round !== ctx.currentRound);
    ctx.decrees.push({ round: ctx.currentRound, skillId: skill.id, casterId: caster.general.id, targetId: target.general.id });
    ctx.events.push({
      type: 'status_changed',
      unitId: target.general.id,
      statusType: 'damage_boost',
      detail: `【${skill.name}】点名为目标（本回合首次伤害/普攻将选中该目标）`,
    });
    executeSkillOutputs(ctx, caster, skill, [target], [
      {
        kind: 'inflict_status',
        status: {
          type: 'damage_boost',
          rate: skill.imperialDecree.takenBoostRate / 100,
          duration: 999,
          direction: 'taken',
          stack: true,
          strategyScaled: skill.imperialDecree.strategyScaled,
          ...(skill.imperialDecree.growthRate !== undefined ? { growthRate: skill.imperialDecree.growthRate } : {}),
        },
      },
    ]);
  }
}

/**
 * 天子诏令·首击强制选靶：本侧单位**本回合首次**造成伤害（主动战法伤害或普通攻击）时按
 * `forceTargetRate` 判定（士气修正、逐次发 skill_trigger）；命中则返回点名目标（调用方据此改目标，无视距离）。
 * 每「单位 × 回合」只判定一次（`ctx.decreeConsumed`）。
 */
export function triggerCommandSkills(ctx: CombatContext, unit: UnitState): void {
  const enemies = unit.side === 'my' ? ctx.enemyTeam : ctx.myTeam;
  const allies = unit.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
  for (const id of unit.general.commandSkillIds) {
    const skill = resolveSkill(ctx, id);
    if (skill?.type !== 'command') continue;
    if (!passesCasterPosition(skill, unit)) continue; // 站位条件（潜谋远计：仅前锋/中军生效）
    if (skill.battleStartOnce) {
      // 当敌制决：入库类型为二类指挥，但效果为战斗开始一次性（self 减伤），不参与每回合判定
      ctx.events.push({
        type: 'unit_act_start',
        unitId: unit.general.id,
        name: unit.general.name,
        position: unit.general.position,
        phase: 'command_skill',
      });
      executeSkillOutputs(ctx, unit, skill, [unit]);
      continue;
    }
    if (skill.phase === 'round') continue; // 二类指挥：行动时判定

    // 一类指挥：准备阶段释放一次
    ctx.events.push({
      type: 'unit_act_start',
      unitId: unit.general.id,
      name: unit.general.name,
      position: unit.general.position,
      phase: 'command_skill',
    });

    // 锁定目标：self → 施法者自己；targetSide='ally' → 友军群体；否则按 targetMode 选敌军
    // 预备负面（roundRepeat）可用 targetMode 覆盖（白衣怯战为 2 目标群体，与全体伤害分离）
    let targets: UnitState[];
    if (skill.targetMode === 'self') {
      targets = [unit];
    } else if (skill.targetSide === 'ally') {
      // 增益型指挥（金匮要略：我军全体减伤；大赏三军：我军群体造成伤害提高）
      // 尊重战法 targetMode（all=全体 / group=群体2目标 / random_single=随机单体），缺省按 group
      const allyMode = resolveCombatTargetMode(skill.targetMode, 'group');
      targets = skillTargets(ctx, unit, allies, skill.range, allyMode, skill.groupCount);
    } else if (skill.targetSide === 'enemy') {
      // 对敌指挥（白楼独舞：前 3 回合敌军群体减伤）：按 targetMode 选敌军
      const enemyMode = resolveCombatTargetMode(skill.targetMode, 'all');
      targets = filterCommandTargets(skillTargets(ctx, unit, enemies, skill.range, enemyMode), skill.type);
    } else {
      const lockMode = resolveCombatTargetMode(skill.roundRepeat?.targetMode ?? skill.targetMode, 'all');
      targets = filterCommandTargets(skillTargets(ctx, unit, enemies, skill.range, lockMode), skill.type);
    }
    if (targets.length === 0) continue;
    if (skill.teamTroopFilter && !teamPassesTroopFilter(
      unit.side === 'my' ? ctx.myTeam : ctx.enemyTeam,
      skill.teamTroopFilter
    )) continue;
    // 阵营条件（合纵连横）：我军出战 3 将阵营两两不同，否则整次不生效
    if (skill.teamFactionDistinct && !teamFactionsDistinct(unit.side === 'my' ? ctx.myTeam : ctx.enemyTeam)) continue;
    // 阵营条件（面和心阋）：我军出战 3 将阵营不完全相同（至少两名不同），否则整次不生效
    if (skill.teamFactionNotAllSame && !teamFactionsNotAllSame(unit.side === 'my' ? ctx.myTeam : ctx.enemyTeam)) continue;
    // 兵系条件（形兵之极）：我军出战 3 将兵系两两不同，否则整次不生效
    if (skill.teamTroopDistinct && !teamTroopsDistinct(unit.side === 'my' ? ctx.myTeam : ctx.enemyTeam)) continue;
    // 基础攻击距离条件（计险远近）：我军出战 3 将基础攻击距离两两不同，否则整次不生效
    if (skill.teamAttackRangeDistinct && !teamAttackRangesDistinct(unit.side === 'my' ? ctx.myTeam : ctx.enemyTeam)) continue;
    // 性别条件（美人计）：我军出战 3 将须全为指定性别，否则整次不生效
    if (skill.teamGenderFilter && !teamGendersMatch(unit.side === 'my' ? ctx.myTeam : ctx.enemyTeam, skill.teamGenderFilter)) continue;
    ctx.events.push({
      type: 'skill_target',
      unitId: unit.general.id,
      skillId: skill.id,
      targetIds: targets.map((t) => t.general.id),
    });
    ctx.events.push({
      type: 'skill_cast',
      unitId: unit.general.id,
      skillId: skill.id,
      skillName: skill.name,
    });

    // 白衣渡江 delayedOutput：按准备时兵力/属性预先结算伤害（无视规避）
    let storedDamage: LockedCommand['storedDamage'];
    if (skill.delayedOutput) {
      storedDamage = [];
      // 延迟结算目标：默认锁定目标；白衣为全体伤害，用 delayedOutput.targetMode 覆盖
      const mode = resolveCombatTargetMode(skill.delayedOutput.targetMode ?? skill.targetMode, 'all');
      const dmgTargets = skillTargets(ctx, unit, enemies, skill.range, mode);
      // 常驻伤害前叠层（持节镇西）：延迟结算战法在准备阶段对每个目标结算伤害前触发
      const delayedType: 'physical' | 'strategy' = skill.delayedOutput.output.some((o) => o.kind === 'strategy_damage')
        ? 'strategy'
        : 'physical';
      // 各目标结算一次 → 触发一次「造成伤害前叠层」；全体 3 目标叠 3 层，群体 2 目标叠 2 层
      for (const t of dmgTargets) {
        if (!t.alive) continue;
        triggerStackBuff(ctx, unit, t, delayedType);
      }
      // 各目标伤害按结算时的生效属性（含刚叠的谋略增益层）预存
      for (const t of dmgTargets) {
        if (!t.alive) continue;
        const dmg = computeStoredDamage(ctx, unit, skill, t, skill.delayedOutput.output);
        if (dmg) storedDamage.push({ targetId: t.general.id, ...dmg });
      }
    }

    // roundRepeat 目标侧与战法不同时（母仪浮梦：友军规避 + 敌军减伤）另锁一套预备判定目标
    let repeatTargets: UnitState[] | undefined;
    const rrSide = skill.roundRepeat?.targetSide;
    const skillSide = skill.targetSide ?? 'enemy';
    if (rrSide && rrSide !== skillSide) {
      const rrMode = resolveCombatTargetMode(skill.roundRepeat!.targetMode, 'all');
      const rrPool = rrSide === 'ally' ? allies : enemies;
      repeatTargets = skillTargets(ctx, unit, rrPool, skill.range, rrMode);
    }

    ctx.lockedCommands.push({
      skill,
      casterId: unit.general.id,
      targets,
      repeatTargets,
      currentRate: 1,
      storedDamage,
    });

    // 常驻伤害前叠层（持节镇西）：准备阶段对持有者友军全体注册，友军伤害前按层叠属性
    if (skill.stackBuff) {
      ctx.stackBuffs.push({ skillId: skill.id, casterId: unit.general.id, config: skill.stackBuff });
    }

    // 友军「造成匹配伤害后叠层」（久战熟谋）：准备阶段把状态挂到锁定友军身上（之后每次造成匹配伤害同源叠加）
    if (skill.allyDealStack) {
      const stacks = Array.isArray(skill.allyDealStack) ? skill.allyDealStack : [skill.allyDealStack];
      for (const t of targets) {
        if (!t.alive) continue;
        for (const cfg of stacks) {
          // 注：`endRound` / `requireMoraleBelow` 只在**触发时**过滤（窗口内首次造成伤害才叠层），
          // 准备阶段仍挂"跟踪状态"——否则士气后续降回门槛内时无状态可回溯、整段失效。
          // `initialStatus`（缺省 = status）：跟踪状态本身不该有效果时用（悬权而动挂 amount 0）。
          inflictStatus(ctx, t, scaleDirectStatus(cfg.initialStatus ?? cfg.status, unit), skill.type, skill.id, unit.general.id);
        }
      }
    }

    // 我军全体「普攻命中后」钩子（合纵连横）：准备阶段按锁定友军逐单位注册
    if (skill.basicHitProc) {
      ctx.basicHitProcs ??= [];
      for (const t of targets) {
        if (!t.alive) continue;
        if (ctx.basicHitProcs.some((e) => e.skillId === skill.id && e.unitId === t.general.id)) continue;
        ctx.basicHitProcs.push({
          skillId: skill.id,
          casterId: unit.general.id,
          unitId: t.general.id,
          rate: skill.basicHitProc.rate,
          targetFactionNotSelf: skill.basicHitProc.targetFactionNotSelf,
          output: skill.basicHitProc.output,
        });
      }
    }

    // 玉玺账本（僭号天子）：准备阶段注册；之后我军受击按比例转入，回合开始时结转给持有者
    if (skill.sealTransfer) {
      ctx.sealLedgers ??= [];
      if (!ctx.sealLedgers.some((l) => l.skillId === skill.id && l.casterId === unit.general.id)) {
        ctx.sealLedgers.push({ skillId: skill.id, casterId: unit.general.id, carried: 0 });
      }
    }

    // 准备阶段一次性效果（其疾如风前3回合速度+41）：无条件施加，不参与 roundRepeat 每回合判定
    if (skill.initialOutput) {
      executeSkillOutputs(ctx, unit, skill, targets, skill.initialOutput);
    }

    // 普通一类指挥（无 roundRepeat/delayedOutput/delayedOutputs/onHurt）：直接执行一次（先驱/避其锋芒/共饮）
    // onHurt 战法准备阶段只登记，output 留到受击时结算（盲侯反击 / 缓师 debuff）
    // onAttrChange 战法准备阶段只登记，output 留到属性升降前结算（举贤决机）
    // settleOnFirstRound（虎豹督军/谋议宏图）：准备阶段只释放+锁目标，output 留到第 1 回合开始时结算
    // sealTransfer（僭号天子）：准备阶段只登记玉玺，output 留到受击承担时结算
    if (
      !skill.roundRepeat &&
      !skill.delayedOutput &&
      !skill.delayedOutputs &&
      !skill.onHurt &&
      !skill.onAttrChange &&
      !skill.strategyAdjacentBonus &&
      !skill.sealTransfer &&
      !skill.settleOnFirstRound &&
      !skill.healOnDamage &&
      !skill.avoidOnConsume
    ) {
      if (skill.castChance == null || rollCastChance(ctx, unit, skill, skill.castChance)) {
        executeSkillOutputs(ctx, unit, skill, targets);
      }
    }
  }
}

/**
 * 预备负面效果判定（战必断金/措手不及/白衣渡江前2回合怯战）：
 * 当锁定目标武将行动时判定，命中该目标则按概率生效
 */
export function triggerPreparedEffectOnAct(ctx: CombatContext, unit: UnitState): void {
  const locked = ctx.lockedCommands.filter((l) => l.skill.roundRepeat && l.skill.phase === 'prep');
  for (const l of locked) {
    const { skill, casterId } = l;
    const rr = skill.roundRepeat!;
    if (ctx.currentRound < rr.startRound || ctx.currentRound > rr.endRound) continue;
    const repeatPool = l.repeatTargets ?? l.targets;
    if (!repeatPool.includes(unit)) continue; // 只作用于当前行动的预备判定目标
    if (rr.onlyPositions && !rr.onlyPositions.includes(unit.general.position)) continue; // 站位过滤（美人计 中军）
    if (!unit.alive) continue;
    // 士气修正：预备负面生效几率（战必断金 90% 等）按施法者士气乘算；
    // 每回合几率递增（鸟云山兵 +10%/回合）先加算再走士气
    const caster = castUnit(ctx, casterId);
    const morale = caster ? effectiveMorale(caster) : 100;
    const baseRate = Math.min(1, rr.rate + (rr.rateIncrementPerRound ?? 0) * (ctx.currentRound - rr.startRound));
    const rate = moraleTriggerRate(morale, baseRate);
    ctx.events.push({
      type: 'unit_act_start',
      unitId: casterId,
      name: casterName(ctx, casterId),
      position: '中军',
      phase: 'command_skill',
    });
    // 逐段独立判定（鸟云山兵「两个效果独立判断」）：每段各掷一次、命中段单独结算
    if (rr.independentRolls) {
      for (const out of skill.output) {
        const hit = ctx.rng.chance(rate);
        ctx.events.push({
          type: 'skill_trigger',
          unitId: casterId,
          targetId: unit.general.id,
          skillId: skill.id,
          skillName: skill.name,
          success: hit,
          rate: Math.round(rate * 100),
          baseRate: Math.round(baseRate * 100),
          morale,
        });
        if (hit) executeSkillOutputs(ctx, caster ?? unit, skill, [unit], [out]);
      }
      continue;
    }
    const success = ctx.rng.chance(rate);
    ctx.events.push({
      type: 'skill_trigger',
      unitId: casterId,
      targetId: unit.general.id,
      skillId: skill.id,
      skillName: skill.name,
      success,
      rate: Math.round(rate * 100),
      baseRate: Math.round(baseRate * 100),
      morale,
    });
    if (!success) continue;
    executeSkillOutputs(ctx, caster ?? unit, skill, [unit]);
  }
}

/**
 * 属性升降「之前」判定（举贤决机）：`inflictStatus` 内、属性状态成功施加**之前**（冲突判定之前）触发。
 * 逐条规则命中「侧别 + 升降方向」时，由存活施法者按 rate（一类指挥生效几率 → 走士气）判定，
 * 命中则对**被施加者**结算该条 output；每次判定发 `skill_trigger`（targetId = 被施加者）。
 */
export function triggerDelayedOutputs(ctx: CombatContext, round: number): void {
  for (const l of ctx.lockedCommands) {
    const { skill } = l;
    if (skill.phase !== 'prep') continue;
    if (!skill.delayedOutput && !skill.delayedOutputs) continue;
    // 一类指挥施法者阵亡后效果仍存在（retainAfterDeath）或施法者存活
    const caster = ctx.myTeam.concat(ctx.enemyTeam).find((u) => u.general.id === l.casterId);
    if (caster && !caster.alive && !skill.retainAfterDeath) continue;

    if (skill.delayedOutput && round === skill.delayedOutput.atRound) {
      if (l.storedDamage && l.storedDamage.length > 0) {
        // 用预先结算的伤害直接打出（不重新计算）。
        // 注：持节镇西叠层已在准备阶段结算时触发一次（白衣=友军策略伤害），此处不重复叠层
        const damageType: DamageType = skill.delayedOutput.output.some((o) => o.kind === 'strategy_damage')
          ? 'strategy'
          : 'physical';
        for (const d of l.storedDamage) {
          const target = ctx.myTeam.concat(ctx.enemyTeam).find((u) => u.general.id === d.targetId);
          if (!target || !target.alive) continue;
          const actual = Math.min(Math.max(0, d.damage), target.troops);
          ctx.events.push({
            type: 'damage',
            sourceId: l.casterId,
            targetId: target.general.id,
            skillId: skill.id,
            skillName: skill.name,
            damageType,
            damage: d.damage,
            breakdown: d.breakdown,
            delayedEffect: true,
            afterTroops: target.troops - actual,
          });
          ctx.events.push({
            type: 'stored_effect_expired',
            unitId: target.general.id,
            sourceId: l.casterId,
            skillId: skill.id,
            skillName: skill.name,
            damageType,
          });
          applyDamage(ctx, target, d.damage, caster, damageType, 'skill');
        }
      } else if (caster) {
        // 非伤害类延迟输出（令明负榇：第 4 回合起进入分兵状态）→ 对锁定目标执行 output
        const aliveTargets = l.targets.filter((t) => t.alive);
        if (aliveTargets.length > 0) {
          executeSkillOutputs(ctx, caster, skill, aliveTargets, skill.delayedOutput.output);
        }
      }
    }

    // 多次分段延迟施加（匠心不竭：第 1 回合恐慌 / 第 3 回合燃烧 / 第 5 回合妖术）
    if (skill.delayedOutputs && caster) {
      for (const entry of skill.delayedOutputs) {
        if (entry.atRound !== round) continue;
        const aliveTargets = l.targets.filter((t) => t.alive);
        if (aliveTargets.length > 0) executeSkillOutputs(ctx, caster, skill, aliveTargets, entry.output);
      }
    }
  }
}

/**
 * 延迟到指定回合开始的 output（当阳桥「使敌军群体 1 回合后陷入犹豫、2 回合后陷入怯战」；
 * 正始之变「敌军全体累计造成 15 次伤害后，下回合自身发动」）：到 `atRound` 的**回合开始**
 * （单位行动前）对尚存活的锁定目标结算；`targetIds` 为空则按登记的目标口径重选。
 */
export function triggerPendingRoundOutputs(ctx: CombatContext, round: number): void {
  const due = ctx.pendingRoundOutputs?.filter((p) => p.atRound === round) ?? [];
  if (due.length === 0) return;
  ctx.pendingRoundOutputs = ctx.pendingRoundOutputs!.filter((p) => p.atRound !== round);
  for (const p of due) {
    const caster = castUnit(ctx, p.casterId);
    const skill = resolveSkill(ctx, p.skillId);
    if (!caster || !caster.alive || !skill) continue;
    const all = ctx.myTeam.concat(ctx.enemyTeam);
    let targets: UnitState[];
    if (p.targetIds.length > 0) {
      targets = all.filter((u) => u.alive && p.targetIds.includes(u.general.id));
    } else {
      const side = p.targetSide ?? 'enemy';
      const source = (side === 'ally' ? all.filter((u) => u.side === caster.side) : all.filter((u) => u.side !== caster.side)).filter((u) => u.alive);
      const mode = p.targetMode ?? 'group';
      targets = mode === 'all' ? source : skillTargets(ctx, caster, source, skill.range, mode, p.groupCount ?? 2);
    }
    if (targets.length === 0) continue;
    executeSkillOutputs(ctx, caster, skill, targets, p.output);
  }
}

/**
 * 延迟回合 output 的登记（`BaseSkill.delayedRoundOutputs`）：最外层发动时按各段口径**锁定目标**
 * （用户 2026-09-21 口径：施法时按距离锁定，阵亡跳过），存入 `ctx.pendingRoundOutputs`。
 */
export function triggerRoundCommandOnAct(ctx: CombatContext, unit: UnitState): void {  if (!unit.alive) return; // 二类指挥看实时数据，施法者兵力为 0 后无法生效
  const enemies = unit.side === 'my' ? ctx.enemyTeam : ctx.myTeam;
  const allies = unit.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
  for (const id of unit.general.commandSkillIds) {
    const skill = resolveSkill(ctx, id);
    if (skill?.type !== 'command' || skill.phase !== 'round') continue;
    if (skill.roundTrigger !== 'on_act') continue;
    if (skill.battleStartOnce) continue; // 战斗开始一次性（当敌制决），不参与每回合判定
    // 每 N 回合判定一次（难知如阴「每2回合」）：1 起算，第 1/3/5...回合生效
    if (skill.everyNRounds && ctx.currentRound % skill.everyNRounds !== 1) continue;
    // 只在列出的回合自身行动时判定（抚民励德「第 2、4、6 回合」）
    if (skill.actRounds && !skill.actRounds.includes(ctx.currentRound)) continue;

    // 行动叠层（奋疾先登）：行动时稳定叠层（无发动率判定、不锁目标），满层触发攻击
    if (skill.actLayer) {
      ctx.events.push({
        type: 'unit_act_start',
        unitId: unit.general.id,
        name: unit.general.name,
        position: unit.general.position,
        phase: 'command_skill',
      });
      executeActLayer(ctx, unit, skill);
      continue;
    }

    // 友军主动战法增益（尽言直谏）：行动时随机为 N 名其他友军加持（持续到其行动结束，无需锁定目标）
    if (skill.allySlotBoost) {
      ctx.events.push({
        type: 'unit_act_start',
        unitId: unit.general.id,
        name: unit.general.name,
        position: unit.general.position,
        phase: 'command_skill',
      });
      executeAllySlotBoost(ctx, unit, skill);
      continue;
    }

    // 查找/初始化锁定目标（二类：准备阶段锁定一次）
    // 目标选择（含 `targetModeByRound` 按回合切换：难知如阴第 1 回合「友军单体」、第 3/5/7 回合「友军全体」）
    const pickTargets = (): UnitState[] => {
      if (skill.targetMode === 'self') return [unit]; // 自我增益类（不动如山）：目标为施法者自身
      const side = skill.targetSide ?? 'enemy';
      // 暴走：二类指挥（行动时判定）的目标同样敌我不分 —— 用户 2026-10-18 二次口径，
      // 例：乐进【奋疾先登】被挂暴走后一次群体攻击会砍到队友。
      const basePool = hasStatus(unit, 'rampage')
        ? mixedPool(ctx, unit)
        : side === 'ally'
          ? allies
          : enemies;
      const pool = basePool.filter((u) => !(skill.excludeSelfTarget && u.general.id === unit.general.id));
      const mode =
        skill.targetModeByRound && skill.targetModeByRound.rounds.includes(ctx.currentRound)
          ? skill.targetModeByRound.mode
          : skill.targetMode;
      return skillTargets(ctx, unit, pool, skill.range, resolveCombatTargetMode(mode, 'all'), skill.groupCount);
    };
    let locked = ctx.lockedCommands.find((l) => l.skill.id === skill.id && l.casterId === unit.general.id);
    if (!locked) {
      const targets = pickTargets();
      if (targets.length === 0) continue;
      locked = { skill, casterId: unit.general.id, targets, currentRate: skill.dynamicTriggerRate?.base ?? skill.triggerRate };
      ctx.lockedCommands.push(locked);
    } else if (skill.retargetOnAct) {
      // 每次触发都重选目标（难知如阴：即时增益、目标数量随回合变化，无预备判定 → 无需锁定）
      const targets = pickTargets();
      if (targets.length === 0) continue;
      locked.targets = targets;
    }

    const currentRate = locked.currentRate;
    // 士气修正：最终发动率 = 动态发动率 × 士气系数，四舍五入取整到百分位，上限 100%
    const morale = effectiveMorale(unit);
    const rate = moraleTriggerRate(morale, currentRate);
    const success = ctx.rng.chance(rate);
    ctx.events.push({
      type: 'unit_act_start',
      unitId: unit.general.id,
      name: unit.general.name,
      position: unit.general.position,
      phase: 'command_skill',
    });
    if (success) {
      locked.currentRate = skill.dynamicTriggerRate?.base ?? skill.triggerRate; // 生效重置
      ctx.events.push({
        type: 'skill_trigger',
        unitId: unit.general.id,
        skillId: skill.id,
        skillName: skill.name,
        success: true,
        rate: Math.round(rate * 100),
        baseRate: Math.round(currentRate * 100),
        morale,
      });
      executeRoundCommand(ctx, unit, skill, locked.targets);
      executeOnActSegments(ctx, unit, skill);
    } else {
      // 未生效：发动率 +increment
      if (skill.dynamicTriggerRate) {
        locked.currentRate = Math.min(1, locked.currentRate + skill.dynamicTriggerRate.increment);
      }
      ctx.events.push({
        type: 'skill_trigger',
        unitId: unit.general.id,
        skillId: skill.id,
        skillName: skill.name,
        success: false,
        rate: Math.round(rate * 100),
        baseRate: Math.round(currentRate * 100),
        morale,
      });
    }
  }
}

/**
 * 二类指挥·试图发动主动战法前（运筹决胜）：
 * 每次进入主动战法发动率判定前，按各输出 `chance` 独立判定（士气修正），
 * 再按输出自身的目标覆盖结算。准备完成释放、混乱/犹豫无法判定主动、施法者阵亡均不进入此函数。
 */
export function triggerBeforeActiveCommands(ctx: CombatContext, unit: UnitState): void {
  if (!unit.alive) return;
  for (const id of unit.general.commandSkillIds) {
    const skill = resolveSkill(ctx, id);
    if (skill?.type !== 'command' || skill.phase !== 'round') continue;
    if (skill.roundTrigger !== 'before_active') continue;

    ctx.events.push({
      type: 'unit_act_start',
      unitId: unit.general.id,
      name: unit.general.name,
      position: unit.general.position,
      phase: 'command_skill',
    });

    const morale = effectiveMorale(unit);
    const passed: SkillOutput[] = [];
    for (const out of skill.output) {
      const chance = 'chance' in out && out.chance != null ? out.chance : 1;
      const rate = moraleTriggerRate(morale, chance);
      const success = ctx.rng.chance(rate);
      ctx.events.push({
        type: 'skill_trigger',
        unitId: unit.general.id,
        skillId: skill.id,
        skillName: skill.name,
        success,
        rate: Math.round(rate * 100),
        baseRate: Math.round(chance * 100),
        morale,
      });
      if (success) passed.push(out);
    }
    if (passed.length === 0) continue;
    ctx.events.push({
      type: 'skill_cast',
      unitId: unit.general.id,
      skillId: skill.id,
      skillName: skill.name,
    });
    executeSkillOutputs(ctx, unit, skill, [], passed);
  }
  // 友军监听试图发动主动（谋谟帷幄）：我军全体每次试图发动主动前，由 ally_before_active 指挥判定
  triggerAllyBeforeActiveCommands(ctx, unit);
}

/**
 * 二类指挥·友军监听试图发动主动（谋谟帷幄）：
* 我军全体（含施法者自己）每次试图发动主动战法前，场上存活的 `ally_before_active` 指挥按 triggerRate 判定一次，
* 命中则对敌军按 skill.output 结算；`oncePerRoundPerTarget` 实现「其每回合首次」，
* `extraByTroopRatio` 在**发动者**兵力满足阈值时追加一段独立判定（低于初始兵力 60% 额外策略攻击）。
* 施法者阵亡不触发（二类指挥看实时数据）。
*/
export function triggerAllyBeforeActiveCommands(ctx: CombatContext, actor: UnitState): void {
const team = actor.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
for (const caster of team) {
  if (!caster.alive) continue;
  for (const id of caster.general.commandSkillIds) {
    const skill = resolveSkill(ctx, id);
    if (skill?.type !== 'command' || skill.phase !== 'round') continue;
    if (skill.roundTrigger !== 'ally_before_active') continue;

    if (skill.oncePerRoundPerTarget) {
      ctx.beforeActiveOnceKeys ??= new Set();
      const onceKey = `${ctx.currentRound}:${skill.id}:${caster.general.id}:${actor.general.id}`;
      if (ctx.beforeActiveOnceKeys.has(onceKey)) continue;
      ctx.beforeActiveOnceKeys.add(onceKey);
    }

    const morale = effectiveMorale(caster);
    // 主段：逐 output 按各自 chance 独立判定（沿用 before_active 惯例；缺省必发）
    const passed: SkillOutput[] = [];
    for (const out of skill.output) {
      const chance = 'chance' in out && out.chance != null ? out.chance : 1;
      const rate = moraleTriggerRate(morale, chance);
      const success = ctx.rng.chance(rate);
      ctx.events.push({
        type: 'skill_trigger',
        unitId: caster.general.id,
        targetId: actor.general.id,
        skillId: skill.id,
        skillName: skill.name,
        success,
        rate: Math.round(rate * 100),
        baseRate: Math.round(chance * 100),
        morale,
      });
      if (success) passed.push(out);
    }
    if (passed.length > 0) {
      ctx.events.push({
        type: 'skill_cast',
        unitId: caster.general.id,
        skillId: skill.id,
        skillName: skill.name,
      });
      // 友军监听通例：伤害按触发者结算（actor），战报归属仍为携带者（caster）
      executeSkillOutputs(ctx, caster, skill, [], passed, false, actor);
    }

    // 发动者兵力阈值追加段（谋谟帷幄：「我军全体各自低于初始兵力 60% 时…额外发动一次策略攻击」）
    const extra = skill.extraByTroopRatio;
    if (!extra || !troopRatioMatches(actor, extra.cond)) continue;
    const exPassed: SkillOutput[] = [];
    for (const out of extra.output) {
      const chance = 'chance' in out && out.chance != null ? out.chance : 1;
      const rate = moraleTriggerRate(morale, chance);
      const success = ctx.rng.chance(rate);
      ctx.events.push({
        type: 'skill_trigger',
        unitId: caster.general.id,
        targetId: actor.general.id,
        skillId: skill.id,
        skillName: skill.name,
        success,
        rate: Math.round(rate * 100),
        baseRate: Math.round(chance * 100),
        morale,
      });
      if (success) exPassed.push(out);
    }
    if (exPassed.length === 0) continue;
    ctx.events.push({
      type: 'skill_cast',
      unitId: caster.general.id,
      skillId: skill.id,
      skillName: skill.name,
    });
    executeSkillOutputs(ctx, caster, skill, [], exPassed, false, actor);
  }
}
}

/**
 * 二级兵种专属特性：准备阶段授予**状态类**效果。
 *  - 重骑兵「重骑冲阵」：前 2 回合受到普通攻击时反击（伤害率 75%）——用 `counter` 状态，
 *    与其它同类型反击冲突（先施加者生效，同分兵；用户 2026-09-20 口径）；
 *  - 通用特性「散射」：首次普通攻击附带分兵 40% —— 用带 `charges:1` 的 `split` 状态。
 * 幂等：同一单位同一来源只授一次。返回是否授出（供测试）。
 */
export function grantSecondaryTroopStatuses(ctx: CombatContext, unit: UnitState): void {
  const g = unit.general;

  // 重骑兵：前 2 回合反击（75%）——反击是状态类，走 inflictStatus 的冲突闸门
  if (g.secondaryTroop === '重骑兵') {
    inflictStatus(
      ctx,
      unit,
      { type: 'counter', rate: 75, duration: 2 },
      'passive',
      'trait_zhongqi_counter'
    );
  }
  if (g.secondaryTroop === '西凉铁骑') {
    inflictStatus(ctx, unit, { type: 'ignore_def', rate: 0.1, duration: 999 }, 'passive', 'trait_xiliang');
  }
  if (g.secondaryTroop === '大戟士' && ctx.defenderSide) {
    const defending = unit.side === ctx.defenderSide;
    inflictStatus(
      ctx,
      unit,
      defending
        ? { type: 'defense_buff', amount: 8, percent: true, duration: 999 }
        : { type: 'attack_buff', amount: 8, percent: true, duration: 999 },
      'passive',
      'trait_daji'
    );
  }

  // 散射（通用特性）：首次普攻附带分兵 40%
  if (g.secondaryTraits?.includes('散射') && !hasStatus(unit, 'split')) {
    inflictStatus(
      ctx,
      unit,
      { type: 'split', rate: 40, duration: 999, charges: 1 },
      'passive',
      'trait_sanshe_split'
    );
  }
}

/**
 * 二类指挥·友军行动监听（七步释嫌）：
 * 我军全体每次发动普攻、试图发动主动或追击时，存活施法者发动一次 skill.output
 * （随机敌军下一次造成伤害降低）；每累计 allyActEvery.count 次再执行追加 output（恢复）。
 * 施法者阵亡不触发（二类指挥看实时数据）。
 */
export function triggerAllyActCommands(ctx: CombatContext, actor: UnitState): void {
  const team = actor.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
  for (const caster of team) {
    if (!caster.alive) continue;
    for (const id of caster.general.commandSkillIds) {
      const skill = resolveSkill(ctx, id);
      if (skill?.type !== 'command' || skill.phase !== 'round') continue;
      if (skill.roundTrigger !== 'ally_act') continue;

      const morale = effectiveMorale(caster);
      const rate = moraleTriggerRate(morale, skill.triggerRate);
      const success = ctx.rng.chance(rate);
      ctx.events.push({
        type: 'skill_trigger',
        unitId: caster.general.id,
        skillId: skill.id,
        skillName: skill.name,
        success,
        rate: Math.round(rate * 100),
        baseRate: Math.round(skill.triggerRate * 100),
        morale,
      });
      if (!success) continue;

      ctx.events.push({
        type: 'skill_cast',
        unitId: caster.general.id,
        skillId: skill.id,
        skillName: skill.name,
      });
      executeSkillOutputs(ctx, caster, skill, [], skill.output, false, actor);

      ctx.allyActCounters = ctx.allyActCounters ?? new Map();
      const key = `${caster.general.id}:${skill.id}`;
      const n = (ctx.allyActCounters.get(key) ?? 0) + 1;
      ctx.allyActCounters.set(key, n);

      if (skill.allyActEvery && n % skill.allyActEvery.count === 0) {
        ctx.events.push({
          type: 'skill_cast',
          unitId: caster.general.id,
          skillId: skill.id,
          skillName: skill.name,
        });
        executeSkillOutputs(ctx, caster, skill, [], skill.allyActEvery.output, false, actor);
      }
    }
  }
}

/** 二类指挥·行动叠层（奋疾先登）：
 *  行动时获得 1 层增伤（perLayer%，作为 damage_boost 状态累加，可叠加）；
 *  再与场上所有存活单位（不含自己）速度对比：速度高于目标 → speedHigherChance 额外 +1 层，
 *  低于或等于目标 → speedLowerOrEqualChance 额外 +1 层；
 *  **每叠 1 层后立即检查**：层数 × perLayer 达到 cap（40% = 5 层）时，立即对距离 range 内敌军群体
 *  （targetMode）发动一次攻击（skill.output 的 physical_damage，攻击时增伤层仍生效），
 *  发动后层数清空（计数器归零 + 增伤状态移除），并使攻击目标速度属性降低 speedReduce
 *  （同战法重复施加数值累加 = 可叠加，持续到战斗结束），随后**继续**剩余速度对比判定——
 *  一轮行动中可能多次叠满触发多次攻击。 */
function executeActLayer(ctx: CombatContext, unit: UnitState, skill: CommandSkill): void {
  const cfg = skill.actLayer!;
  const enemies = unit.side === 'my' ? ctx.enemyTeam : ctx.myTeam;
  const allies = unit.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
  const key = `${unit.general.id}:${skill.id}`;
  ctx.actLayerCounters = ctx.actLayerCounters ?? new Map();
  let layers = ctx.actLayerCounters.get(key) ?? 0;

  ctx.events.push({
    type: 'skill_cast',
    unitId: unit.general.id,
    skillId: skill.id,
    skillName: skill.name,
  });

  // 触发攻击：对距离 range 内敌军群体发动攻击（当前层数增伤生效），随后清空层数 + 目标降速
  const triggerAttack = (): void => {
    const targets = skillTargets(ctx, unit, rampageAwarePool(ctx, unit, enemies), cfg.range, cfg.targetMode);
    if (targets.length > 0) {
      ctx.events.push({
        type: 'skill_target',
        unitId: unit.general.id,
        skillId: skill.id,
        targetIds: targets.map((t) => t.general.id),
      });
      // 攻击：skill.output 的 physical_damage（190%），层数增伤在攻击时仍生效
      executeSkillOutputs(ctx, unit, skill, targets);
      // 攻击目标速度属性降低（可叠加、持续到战斗结束）
      for (const t of targets) {
        if (!t.alive) continue;
        inflictStatus(
          ctx,
          t,
          { type: 'speed_buff', amount: -cfg.speedReduce, duration: 999, stack: true },
          skill.type,
          skill.id,
          unit.general.id
        );
      }
    }
    // 层数清空：计数器归零 + 移除本战法施加的增伤状态
    unit.statuses = unit.statuses.filter((s) => !(s.type === 'damage_boost' && s.sourceSkillId === skill.id));
    layers = 0;
  };

  // 叠 1 层后立即检查阈值：达到 cap 立即触发攻击并清空，随后继续判定
  const addLayerAndCheck = (): void => {
    layers += 1;
    // 每层 8% 造成侧增伤（官方「可叠加」，同战法重复施加数值累加）
    inflictStatus(
      ctx,
      unit,
      { type: 'damage_boost', rate: cfg.perLayer / 100, duration: 999, direction: 'caused', stack: true },
      skill.type,
      skill.id,
      unit.general.id
    );
    if (layers * cfg.perLayer >= cfg.cap) {
      triggerAttack();
    }
  };

  // 1. 行动时基础 1 层
  addLayerAndCheck();

  // 2. 与场上所有存活单位（不含自己）速度对比，逐单位按概率额外叠层（每次叠满立即触发）。
  //    生效几率受施法者士气修正（战报显示：当前生效几率 = 基础 × 士气系数，如 70% × 1.12 = 78%）
  const mySpeed = effectiveStat(unit, 'speed');
  const actMorale = effectiveMorale(unit);
  for (const t of [...allies, ...enemies]) {
    if (!t.alive || t === unit) continue;
    const tSpeed = effectiveStat(t, 'speed');
    const higher = mySpeed > tSpeed;
    const base = higher ? cfg.speedHigherChance : cfg.speedLowerOrEqualChance;
    const rate = moraleTriggerRate(actMorale, base);
    const ok = ctx.rng.chance(rate);
    ctx.events.push({
      type: 'skill_trigger',
      unitId: unit.general.id,
      targetId: t.general.id,
      skillId: skill.id,
      skillName: skill.name,
      success: ok,
      rate: Math.round(rate * 100),
      baseRate: Math.round(base * 100),
      morale: actMorale,
    });
    if (ok) addLayerAndCheck();
  }

  // 3. 剩余层数（未达阈值部分）存入计数器，供下回合继续累计
  ctx.actLayerCounters.set(key, layers);
}

/** 二类指挥执行：奇兵拒北对锁定目标（敌军大营+中军）打伤害 + 借速度最高友军 */
function executeRoundCommand(ctx: CombatContext, unit: UnitState, skill: CommandSkill, targets: UnitState[]): void {
  const enemies = unit.side === 'my' ? ctx.enemyTeam : ctx.myTeam;
  const allies = unit.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
  ctx.events.push({
    type: 'skill_target',
    unitId: unit.general.id,
    skillId: skill.id,
    targetIds: targets.map((t) => t.general.id),
  });
  ctx.events.push({
    type: 'skill_cast',
    unitId: unit.general.id,
    skillId: skill.id,
    skillName: skill.name,
  });
  for (const out of skill.output) {
    if (out.kind !== 'positional_physical_damage') {
      // 非伤害输出（不动如山：移除有害效果 + 增益状态）：走通用执行器，目标为锁定目标
      executeSkillOutputs(ctx, unit, skill, targets);
      return;
    }
    // 对指定位置的存活目标（大营/中军）；象兵「野性」：不受指挥战法效果影响，直接从池中剔除
    const positioned = targets.filter(
      (t) => out.positions.includes(t.general.position) && t.alive && !elephantImmuneToCommand(skill.type, t)
    );
    // 伤害源：施法者自己 或 速度最高的友军（不含自己）
    const source = out.source === 'self' ? unit : fastestAlly(allies, unit);
    if (!source) continue;
      // 伤害率：固定值 或 区间内每次随机
      const rate = Array.isArray(out.rate) ? ctx.rng.intInclusive(out.rate[0], out.rate[1]) : out.rate;
      let attacked = false;
      for (const raw of positioned) {
        if (!raw.alive) continue;
        const t = redirectPhysicalHit(ctx, raw);
        if (!t.alive) continue;
        attacked = true;
        // 常驻伤害前叠层（持节镇西）：伤害源叠攻击、受击者叠防御
        triggerStackBuff(ctx, source, t, 'physical');
        const atk = effectiveStat(source, 'attack');
        const def = physicalTargetDefense(source, t);
        const hit: DamageHitContext = { damageSource: 'skill', damageType: 'physical', skillType: 'command' };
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
      const mods = collectDamageModifiers(ctx, source, t, true, hit, { ignoresTroopCounter: out.ignoresTroopCounter });
      ctx.events.push({
        type: 'damage',
        sourceId: source.general.id,
        // 借速度最高友军攻击（奇兵拒北）：杀伤统计归属施法者（creditToId），而非实际打人者
        creditToId: source.general.id === unit.general.id ? undefined : unit.general.id,
        targetId: t.general.id,
        skillId: skill.id,
        skillName: skill.name,
        damageType: 'physical',
        damage: capped,
        breakdown,
        modifiers: mods,
      });
      applyDamage(ctx, t, capped, source, 'physical', 'skill', mods, { skillType: skill.type });
    }
    if (attacked) consumeAttackCharges(ctx, source, { damageSource: 'skill', damageType: 'physical', skillType: 'command' });
  }
}

/** 一类指挥 delayedOutput 预先结算：按准备时兵力/属性计算伤害（无视规避）。
 *  生效属性走 effectiveStat（含准备阶段已叠的谋略增益层，如卫瓘持节镇西对吕蒙的叠加） */
export function triggerPassiveSkills(
  ctx: CombatContext,
  unit: UnitState,
  timing: 'battle_start' | 'round_start' = 'round_start'
): void {
  const enemies = unit.side === 'my' ? ctx.enemyTeam : ctx.myTeam;
  const allies = unit.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
  for (const id of unit.general.passiveSkillIds) {
    const skill = resolveSkill(ctx, id);
    if (skill?.type !== 'passive' || skill.timing !== timing) continue;
    if (!passesCasterPosition(skill, unit)) continue; // 站位条件（同战法口径）
    // 层数型受伤减免（百战无怯）：战斗开始即满层 + 挂常驻减伤
    // （无 output / 无回合段 / 无受击段时只登记，不空跑 executeSkillWithTargets）
    if (skill.stacksReduceHeal) {
      initStacksReduce(ctx, unit, skill);
      if (skill.output.length === 0 && !skill.roundStartRepeat && !skill.onHurt) {
        ctx.events.push({
          type: 'skill_cast',
          unitId: unit.general.id,
          skillId: skill.id,
          skillName: skill.name,
        });
        continue;
      }
    }
    // 登记型被动（兵力阈值触发 / 每回合行动恢复）：无 output 时只登记，不空跑 executeSkillWithTargets
    if (
      skill.output.length === 0 &&
      !skill.roundStartRepeat &&
      !skill.onHurt &&
      (skill.troopThresholdBuff || skill.recoverEachRound || skill.onPursuitAttempt || skill.onActiveAttempt)
    ) {
      ctx.events.push({
        type: 'skill_cast',
        unitId: unit.general.id,
        skillId: skill.id,
        skillName: skill.name,
      });
      continue;
    }
    ctx.events.push({
      type: 'unit_act_start',
      unitId: unit.general.id,
      name: unit.general.name,
      position: unit.general.position,
      phase: 'passive_skill',
    });
    // 受击触发被动（同仇敌忾）：战斗开始只登记，output 留到受伤时结算。
    // 例外：受击配置自带 output（疮痍累身「每次受伤后叠属性」）时，战法 output 属「准备阶段」段
    // （两轨减伤 + 援护），必须照常结算，否则整段 battle_start 效果丢失。
    const hurtCfg = skill.onHurt ? (Array.isArray(skill.onHurt) ? skill.onHurt : [skill.onHurt]) : [];
    const onHurtOwnsOutput = hurtCfg.some((c) => (c.output?.length ?? 0) > 0);
    if (skill.onHurt && !onHurtOwnsOutput && !skill.prepOutput) {
      ctx.events.push({
        type: 'skill_cast',
        unitId: unit.general.id,
        skillId: skill.id,
        skillName: skill.name,
      });
      continue;
    }
    executeSkillWithTargets(ctx, unit, skill, enemies, allies, mixedPool(ctx, unit));
    if (skill.id === 'manwang_yuzhong') applyManwangTroopBranch(ctx, unit, skill, allies);
  }
}

/** 蛮兵 / 藤甲兵 / 象兵：蛮王御众把减伤分一半、援护拉到 4 回合。 */
function applyManwangTroopBranch(ctx: CombatContext, unit: UnitState, skill: Skill, allies: UnitState[]): void {
  for (const ally of allies) {
    if (ally.general.id === unit.general.id) continue;
    const troop = ally.general.secondaryTroop;
    if (!troop || !MANWANG_TROOPS.has(troop)) continue;
    executeSkillOutputs(ctx, unit, skill, [ally], [
      {
        kind: 'inflict_status',
        status: { type: 'damage_reduce', rate: 0.15, growthRate: 0.05, duration: 3, defenseScaled: true, damageType: 'physical' },
      },
      {
        kind: 'inflict_status',
        status: { type: 'damage_reduce', rate: 0.15, growthRate: 0.05, duration: 3, defenseScaled: true, damageType: 'strategy' },
      },
    ]);
    executeSkillOutputs(ctx, unit, skill, [unit], [
      {
        kind: 'inflict_status',
        status: { type: 'cover', duration: 4, protectId: ally.general.id },
      },
    ]);
  }
}

/**
 * 「友军大营上次行动阶段造成伤害的目标」独立重复攻击（持刀从武，XP周仓）：
 * 携带者每回合行动阶段开始时按 `chance` **独立判定** `attempts` 次；每次从记忆池
 * （大营**上一次行动阶段**实际造成伤害的敌军）中独立随机抽 1 人，按**自身**攻击属性打出 `rate` 攻击；
 * 抽中目标**当前处于控制状态**（混乱/暴走/怯战/犹豫）时，本次伤害率再按「本次行动内对该**同一目标**
 * 已打出的次数」递增 `ratePerRepeatOnControl`。池为空则整段空转（官方未写兜底，推定）。
 * 每次判定发 `skill_trigger`（士气修正，同战法发动率口径）。
 */
export function triggerLastActStrike(ctx: CombatContext, unit: UnitState, skill: PassiveSkill): void {
  const cfg = skill.lastActStrike;
  if (!cfg) return;
  const enemies = unit.side === 'my' ? ctx.enemyTeam : ctx.myTeam;
  const allies = unit.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
  const source = allies.find((a) => a.alive && a.general.position === (cfg.allyPosition ?? '大营'));
  const remembered = source ? (ctx.lastActDamageTargets?.get(source.general.id) ?? []) : [];
  const pool = enemies.filter((e) => e.alive && remembered.includes(e.general.id));
  if (pool.length === 0) return;
  const morale = effectiveMorale(unit);
  const rate = moraleTriggerRate(morale, cfg.chance);
  // 本次行动内对同一目标的已打出次数（仅控制状态下用于递增伤害率）
  const hitsByTarget = new Map<string, number>();
  for (let i = 0; i < cfg.attempts; i++) {
    const alive = pool.filter((e) => e.alive);
    if (alive.length === 0) break;
    const success = ctx.rng.chance(rate);
    ctx.events.push({
      type: 'skill_trigger',
      unitId: unit.general.id,
      skillId: skill.id,
      skillName: skill.name,
      success,
      rate: Math.round(rate * 100),
      baseRate: Math.round(cfg.chance * 100),
      morale,
    });
    if (!success) continue;
    const target = alive[ctx.rng.int(alive.length)];
    const controlled = CONTROL_STATUS_TYPES.some((t) => hasStatus(target, t));
    const prior = hitsByTarget.get(target.general.id) ?? 0;
    hitsByTarget.set(target.general.id, prior + 1);
    const damageRate = cfg.rate + (controlled ? prior * cfg.ratePerRepeatOnControl : 0);
    executeSkillOutputs(ctx, unit, skill, [target], [{ kind: 'physical_damage', rate: damageRate }]);
  }
}

function tickRests(ctx: CombatContext, unit: UnitState): void {
  const rests = unit.statuses.filter((s): s is Extract<Status, { type: 'rest' }> => s.type === 'rest');
  for (const s of rests) {
    if (!unit.alive) return;
    if (ctx.currentRound < s.startRound) continue;
    // 兵力阈值条件（巧音唤蝶休整「当目标兵力低于初始兵力 50% 时恢复」）：不满足则本次不跳恢复
    if (s.troopRatio && !troopRatioMatches(unit, s.troopRatio)) continue;
    if (hasStatus(unit, 'siege')) {
      ctx.events.push({ type: 'siege_blocked', unitId: unit.general.id, skillId: s.sourceSkillId });
    } else {
      const before = unit.troops;
      const healed = recoverTroops(ctx, unit, s.healAmount);
      if (healed > 0) {
        ctx.events.push({
          type: 'heal',
          sourceId: s.sourceUnitId ?? unit.general.id,
          targetId: unit.general.id,
          skillId: s.sourceSkillId,
          skillName: resolveSkill(ctx, s.sourceSkillId)?.name ?? s.sourceSkillId,
          amount: healed,
          before,
          after: unit.troops,
        });
      }
    }
    s.remaining -= 1;
    if (s.remaining <= 0) {
      unit.statuses = unit.statuses.filter((x) => x !== s);
      ctx.events.push({
        type: 'status_expired',
        unitId: unit.general.id,
        statusType: 'rest',
      });
    }
  }
}

/** DoT 结算（妖术/燃烧/恐慌/动摇）：行动时自动受到伤害 */
function tickDots(ctx: CombatContext, unit: UnitState): void {
  const DOT_TYPES: StatusType[] = ['sorcery', 'burning', 'panic', 'unrest'];
  for (const s of unit.statuses) {
    if (!DOT_TYPES.includes(s.type as StatusType)) continue;
    const dot = s as Extract<Status, { type: 'sorcery' | 'burning' | 'panic' | 'unrest' }>;
    // 受击触发妖术（破凰「条件妖术」）：不在行动时跳伤，改由携带者受到伤害时触发
    if (dot.type === 'sorcery' && dot.onHurt) continue;
    // 普攻触发动摇（威震逍遥）：不在行动时跳伤，改由携带者发动 / 受到普通攻击后触发
    if (dot.type === 'unrest' && dot.triggerOnBasic) continue;
    // 属性下降触发恐慌（袭屯夺气）：不在行动时跳伤，改由携带者被施加属性下降效果时触发
    if (dot.type === 'panic' && dot.triggerOnAttrDown) continue;
    // 兵力阈值条件（巧音唤蝶燃烧「当目标兵力高于初始兵力 50% 时受到一次策略伤害」）：不满足则本回合不跳伤
    if (dot.troopRatio && !troopRatioMatches(unit, dot.troopRatio)) continue;
    dealDotDamage(ctx, unit, dot);
    if (!unit.alive) return;
  }
}

/**
 * 兵力阈值判定（troopRatio）：当前兵力 / 初始兵力（maxTroops）× 100。
 * below = 兵力百分比**低于**此值才满足；above = **高于**才满足；两者同时给出须同时满足。
 */
function executeSplitAttack(
  ctx: CombatContext,
  unit: UnitState,
  primaryTarget: UnitState,
  split: Extract<Status, { type: 'split' }>,
  allies: UnitState[],
  enemies: UnitState[]
): void {
  const splitRate = split.rate;
  // 分兵伤害统计归属：来源战法施法者（缺省 = 携带者自身，如三军齐出/先声夺人）
  const credit = split.sourceUnitId ? castUnit(ctx, split.sourceUnitId) : undefined;
  const creditToId = credit?.general.id ?? unit.general.id;
  // 溅射范围 = **受击目标（primaryTarget）同队**的相邻存活单位。
  // ⚠️ 必须比较「目标 vs 施法者」的阵营：原来写的是 `primaryTarget.side === 'my'`（拿固定阵营比），
  //    只有在施法者恰好在 'my' 侧时才等价 → 蓝方单位触发分兵时会去打**自己队友**（用户 2026-09-26 实战发现：
  //    同样两队交换红蓝后胜率不成互补，蓝方分兵自伤造成 +20pp 红方优势）。
  const targetTeam = primaryTarget.side === unit.side ? allies : enemies;
  const adj = adjacentUnits(primaryTarget, targetTeam);
  for (const adjRaw of adj) {
    if (!adjRaw.alive) continue;
    const adjTarget = redirectPhysicalHit(ctx, adjRaw);
    if (!adjTarget.alive) continue;
    // 常驻伤害前叠层
    triggerStackBuff(ctx, unit, adjTarget, 'physical');
    // 规避
    if (consumeEvasion(ctx, adjTarget, unit.general.id)) continue;
    const atk = effectiveStat(unit, 'attack');
    const def = physicalTargetDefense(unit, adjTarget);
    const hit: DamageHitContext = { damageSource: 'basic', damageType: 'physical', split: true };
    const { causedMult, takenMult } = damageBoosts(ctx, unit, adjTarget, hit);
    const reduce = sumReduce(ctx, adjTarget, hit, unit) + troopCounterReduceOf(unit, adjTarget);
    const { damage, breakdown } = calcDamage(
      {
        damageType: 'physical',
        rate: splitRate,
        attackerAttack: atk,
        attackerStrategy: unit.general.strategy,
        attackerTroops: unit.troops,
        targetDefense: def,
        targetStrategy: adjTarget.general.strategy,
        mult: buffMult(causedMult, takenMult, reduce),
      },
      ctx.rng
    );
    const capped = applyTroopCap(damage, adjTarget.troops);
    const splitMods = collectDamageModifiers(ctx, unit, adjTarget, true, hit);
    ctx.events.push({
      type: 'split_damage',
      sourceId: unit.general.id,
      targetId: adjTarget.general.id,
      damage: capped,
      breakdown,
      modifiers: splitMods,
      // 来源战法（统计计入该战法杀伤）+ 施法者归属（长兵方阵挂友军时 ≠ sourceId）
      skillId: split.sourceSkillId,
      creditToId,
    });
    applyDamage(ctx, adjTarget, capped, unit, 'physical', 'skill', splitMods);
  }
}

// ─── 单武将行动 ───

/** 行动结束递减的状态类型：有 `remaining` 的计数器型。
 *  规避（按层数）、叠层待发 / 无视规避（消耗制）没有 remaining，已在标记阶段跳过。 */
export function actUnit(ctx: CombatContext, unit: UnitState): void {
  if (!unit.alive) return;
  const enemies = unit.side === 'my' ? ctx.enemyTeam : ctx.myTeam;
  const allies = unit.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
  // 行动阶段伤害目标记账（持刀从武「上次行动阶段造成伤害的目标」）：本次行动内打出的伤害累积到
  // actDamageTargets，行动结束时由 endUnitAct 落账到 lastActDamageTargets。
  ctx.actingUnitId = unit.general.id;
  ctx.actDamageTargets = [];

  // 延迟结算（道行险阻「目标下一次行动前」）：行动开始前由原施法者结算，可能致死 → 直接收尾
  triggerPendingStrikes(ctx, unit);
  if (!unit.alive) {
    endUnitAct(ctx, unit); // 行动开始前阵亡：本次行动未生效，跳过状态递减
    return;
  }
  // 0. 行动中施加的状态：在这里先结算「下次行动前递减」类——
  //    第 2 组（控制/属性/增减伤/无视防御/连击/分兵）先清到期项、再递减；窗口/时点型（priority/counter）即时移除；
  //    第 1 组 + 其余行动计数型只标记，待本次行动完全生效后再由 tickStatusesOnActEnd 递减（三出口统一调用）。
  //    statusesAtActStart：判断「本次行动之内才施加」的第 2 组状态（见 tickStatusesOnActEnd ②）。
  const statusesAtActStart = new Set(unit.statuses);
  const actEndMarked = markStatusesOnActStart(ctx, unit);
  // 忠克猛烈：施法者行动时清除其施加的受击追加攻击标记（窗口「直到施法者下回合行动前」）
  expireRetaliateOnCasterAct(ctx, unit);

  // 宝物·行动开始钩子（虎啸 / 穿影，均为 11/4 甘肃博物馆联动三阶特技）
  triggerTreasureActStart(ctx, unit, enemies);

  // 行动阶段判定顺序：被动 → 指挥（预备怯战 + 二类） → DoT → 主动 → 普攻（命中后立即结算分兵） → 追击
  // 混乱：无法发动主动战法 + 普攻；但被动/指挥/DoT仍正常判定

  // 0. 被动战法（武将行动阶段判定）：**按战法槽位顺序**逐槽结算（用户口径；与 web/teamEditor.ts 的
  //    「同类型内主战法先判定、装配战法按添加顺序」一致）——同优先级（同为被动）看战法顺序，
  //    先判定槽 1（主战法）的段，再判定槽 2 的段。
  //    例：孙策【主·霸王渡江】（槽 1·roundStartRepeat 三连击）先判定、【击势】（槽 2·round_start 挂增伤）后判定
  //    → 主战法吃不到击势的增伤/无视防御（击势只惠及同一行动内其后的普攻 / 主动 / 追击）。
  //    原实现是「全部 round_start 段 → 全部 roundStartRepeat 段」两趟循环，跨槽会错序（击势抢在主战法前）。
  //    每槽内顺序：① round_start 型 output —— battle_start 型（血溅黄砂/百战精兵等）已在准备阶段由
  //    triggerPassiveSkills 触发一次，此处跳过避免每回合重复叠加；② 该槽的 roundStartRepeat ——
  //    不在 battle_start 里跑（开战 output 只走一次）。
  for (const id of unit.general.passiveSkillIds) {
    const passive = resolveSkill(ctx, id);
    if (passive?.type !== 'passive') continue;
    // ① 行动阶段判定段（timing: 'round_start'），可带 startRound / endRound 回合窗口
    if (
      passive.timing === 'round_start' &&
      (passive.startRound == null || ctx.currentRound >= passive.startRound) &&
      (passive.endRound == null || ctx.currentRound <= passive.endRound)
    ) {
      ctx.events.push({
        type: 'unit_act_start',
        unitId: unit.general.id,
        name: unit.general.name,
        position: unit.general.position,
        phase: 'passive_skill',
      });
      // 持刀从武：专用钩子（记忆池独立重复攻击），不走通用 output 路径
      if (passive.lastActStrike) {
        triggerLastActStrike(ctx, unit, passive);
      } else {
        executeSkillWithTargets(ctx, unit, passive, enemies, allies, mixedPool(ctx, unit));
      }
    }
    // ② 每回合重复段（roundStartRepeat）
    const rs = passive.roundStartRepeat;
    if (!rs) continue;
    if (rs.startRound != null && ctx.currentRound < rs.startRound) continue;
    if (rs.endRound != null && ctx.currentRound > rs.endRound) continue;
    if (rs.oddRounds && ctx.currentRound % 2 === 0) continue;
    // 只在列出的回合执行（合众「每 2 回合」= 2/4/6/8；与一类指挥 roundStartRepeat 同口径）
    if (rs.rounds && !rs.rounds.includes(ctx.currentRound)) continue;
    // 攻击距离门槛（雪奋短兵「攻击距离小于等于 1 时…每回合自身行动时」）：未降到门槛内则整段不结算
    if (rs.requireAttackRangeAtMost != null && attackRangeOf(unit) > rs.requireAttackRangeAtMost) continue;
    executeSkillOutputs(ctx, unit, passive, [unit], rs.output);
  }

  // 0.6 被动「每回合行动时恢复 N 次」（胜敌益强）：按当前回合取次数
  triggerRecoverEachRound(ctx, unit);

  // 1. 指挥预备负面效果判定（战必/措手/白衣，目标行动时）
  triggerPreparedEffectOnAct(ctx, unit);

  // 2. 二类指挥判定（奇兵拒北，行动时）
  triggerRoundCommandOnAct(ctx, unit);
  // 2.1 一类指挥的「行动时分段」钩子（言出必克：一类减伤 + 每回合行动时判定）：与二类指挥共用实现
  triggerOnActSegmentsForPrepCommands(ctx, unit);

  // 2.5 休整：每回合行动时按挂上时冻结值恢复（指挥预备判定之后、DoT 之前）
  tickRests(ctx, unit);

  // 3. DoT 结算（妖术/燃烧/恐慌/动摇：行动时受到伤害）。先单独开行动组，避免跳伤/持节镇西叠层串进上一位武将的普攻组。
  const hasDot = unit.statuses.some(
    (s) =>
      (s.type === 'sorcery' && !s.onHurt) || s.type === 'burning' || s.type === 'panic' || s.type === 'unrest'
  );
  if (hasDot) {
    ctx.events.push({
      type: 'unit_act_start',
      unitId: unit.general.id,
      name: unit.general.name,
      position: unit.general.position,
      phase: 'dot_tick',
    });
  }
  tickDots(ctx, unit);
  if (!unit.alive) {
    endUnitAct(ctx, unit, actEndMarked, statusesAtActStart); // 阵亡出口：本次行动已生效，状态照常递减
    return;
  }

  // 混乱：禁主动战法 + 普攻 + 追击（但被动/指挥/DoT 已在上方判定完成）
  // 木桩（BattleConfig.inertSides → unit.inert）：走同一个出口——不还手，但 DoT / 「目标下次行动前」延迟伤害照常
  if (unit.inert || hasStatus(unit, 'confusion')) {
    ctx.events.push({
      type: 'no_attack_target',
      unitId: unit.general.id,
      name: unit.general.name,
      reason: unit.inert ? '木桩：不还手（不普攻 / 不发动战法）' : '混乱：无法行动',
    });
    endUnitAct(ctx, unit, actEndMarked, statusesAtActStart); // 状态照常递减
    return;
  }

  // 4. 怯战检查：怯战期间无法普攻（但可放主动战法）。
  //    待下次行动才生效的怯战（张昭 竭忠尽智「下一次行动时进入怯战」）本次行动不封普攻——
  //    其 pendingNextAct 由 markStatusesOnActStart 在下次行动开始时清掉后生效。
  //    宝物「艮止」用独立的 no_attack 状态表达「自身无法普通攻击（但谋略提高）」。
  //    ⚠️ 必须**在普攻那一刻**再判（`canNormalAttackNow()`），不能沿用行动开始时的快照：
  //    本行动内的主动战法可以解掉怯战（疾战 施放 → 免疫怯战把刚由战必挂上的怯战 purge 掉，
  //    2026-10-20 报障「免疫解除了还无法普攻」），快照会把已解除的控制继续当生效。
  const canNormalAttackNow = (): boolean =>
    !unit.statuses.some((s) => s.type === 'cowardice' && !s.pendingNextAct) &&
    !hasStatus(unit, 'no_attack');

  // 暴走：攻击与战法目标不分敌我（可打友军/敌军，不打自己）
  const rampage = hasStatus(unit, 'rampage');
  const combinedPool = [...allies, ...enemies].filter((t) => t.alive && t !== unit);
  const attackPool = rampage ? combinedPool : enemies;

  // 5+6. 主动战法阶段（准备槽**按战法**记录，可同时多段准备）：
  //  a) 先结算准备槽：left > 1 则 −1 继续准备；left === 1 则 prepare_end 并释放该战法。
  //  b) 再逐槽判定主动战法：本回合刚释放的战法与仍在准备中的战法跳过判定，其余照常判定。
  //     **进入准备不中断其他主动的判定**（用户 2026-09-22 口径）：
  //     双准备 = 第 1 回合判 A 成功（登记 A 的准备槽）/ B 失败 → 第 2 回合释放 A + 继续判 B。
  const canCastActive = !hasStatus(unit, 'hesitation');
  const releasedThisTurn = new Set<string>();
  for (const prep of [...unit.preparations]) {
    if (prep.left > 1) {
      prep.left -= 1; // 继续准备（本将仍可普攻、其余主动照常判定）
      continue;
    }
    // 准备完成：释放并移除该准备槽（本回合不再对该战法做发动率判定）
    unit.preparations = unit.preparations.filter((p) => p !== prep);
    releasedThisTurn.add(prep.skillId);
    const prepared = resolveSkill(ctx, prep.skillId);
    if (prepared) {
      ctx.events.push({
        type: 'prepare_end',
        unitId: unit.general.id,
        skillId: prepared.id,
        skillName: prepared.name,
        success: true,
      });
      executePreparedSkill(ctx, unit, prepared, enemies, attackPool);
    } else {
      ctx.events.push({
        type: 'prepare_end',
        unitId: unit.general.id,
        skillId: prep.skillId,
        skillName: prep.skillId,
        success: false,
        reason: '战法不存在',
      });
    }
  }
  if (canCastActive) {
    for (const id of unit.general.activeSkillIds) {
      const active = resolveSkill(ctx, id);
      if (!active) continue;
      // 本回合刚释放的战法、以及仍在准备中的战法：本回合不做发动率判定
      if (releasedThisTurn.has(id)) continue;
      if (unit.preparations.some((p) => p.skillId === id)) continue;
      // 运筹决胜等：判定该主动战法发动率之前先走二类指挥 before_active
      triggerBeforeActiveCommands(ctx, unit);
      if (!unit.alive) break;
      ctx.events.push({
        type: 'unit_act_start',
        unitId: unit.general.id,
        name: unit.general.name,
        position: unit.general.position,
        phase: 'active_skill',
      });
      triggerActiveSkill(ctx, unit, active, enemies, allies, attackPool);
    }
  }

  // 7+8+9. 普通攻击阶段（连击：至多两次普攻，非乘算；怯战无法普攻）。
  // 每次**普攻命中后立即**结算：① 分兵 → ② 追击战法判定（连击：普攻→分兵→追击→普攻→分兵→追击），
  // 而非全部普攻结束后统一判定。时序依赖追击的战法（烈火焚舟：第二刀引爆第一刀挂上的燃烧）依赖该穿插顺序。
  const doOneAttack = (): UnitState | null => {
    if (!unit.alive) return null;
    ctx.events.push({
      type: 'unit_act_start',
      unitId: unit.general.id,
      name: unit.general.name,
      position: unit.general.position,
      phase: 'normal_attack',
    });
    const hit = normalAttack(ctx, unit, attackPool, allies, canNormalAttackNow());
    if (hit && unit.alive) {
      // 分兵（普攻衍生伤害）：**只由普通攻击触发**，命中后随本次普攻立即对相邻敌军溅射（无视攻击距离）。
      // 必须在追击判定之前结算——原先放在两次普攻之后（追击之后）结算，会让分兵事件落进追击战法段
      // （战报看起来像「追击触发了分兵」），且追击打死普攻目标时分兵会被整段吞掉。
      const splitStatus = getStatus(unit, 'split');
      if (splitStatus && hit.alive) {
        executeSplitAttack(ctx, unit, hit, splitStatus, allies, enemies);
        // 次数型分兵（鱼鳞/飒沓）按普攻次数消耗；鹤翼等无 charges 的分兵不扣
        if ('charges' in splitStatus && splitStatus.charges != null) consumeSplitCharges(unit);
      }
      // 本次普攻命中后：逐追击槽判定（目标已死时追击对死目标判定，内部无目标则不生效）
      for (const id of unit.general.pursuitSkillIds) {
        if (!unit.alive) break;
        const pursuit = resolveSkill(ctx, id);
        if (!pursuit) continue;
        ctx.events.push({
          type: 'unit_act_start',
          unitId: unit.general.id,
          name: unit.general.name,
          position: unit.general.position,
          phase: 'pursuit_skill',
        });
        triggerPursuitSkill(ctx, unit, pursuit, hit, enemies);
      }
    }
    if (hit && unit.alive && unit.general.secondaryTroop === '解烦兵' && ctx.rng.chance(0.2)) {
      inflictStatus(ctx, hit, { type: 'siege', duration: 1 }, 'passive', 'trait_jiefan');
    }
    if (hit && unit.alive && unit.general.secondaryTroop === '虎豹骑') {
      ctx.troopOnce ??= new Set();
      const key = `${unit.general.id}:hubao`;
      if (!ctx.troopOnce.has(key)) {
        ctx.troopOnce.add(key);
        inflictStatus(ctx, hit, { type: 'confusion', duration: 1 }, 'passive', 'trait_hubao');
      }
    }
    return hit;
  };
  const comboCount = hasStatus(unit, 'combo') ? 2 : 1;
  const liannu = unit.general.secondaryTroop === '连弩兵' && (ctx.currentRound <= 1 || ctx.rng.chance(0.3));
  for (let i = 0; i < comboCount && unit.alive; i++) doOneAttack();
  if (liannu && unit.alive) doOneAttack();
  // 伏波扬砂（马腾）：普攻后每消耗 4 层【扬砂】追加一次普攻，可重复触发直到不足 4 层
  // （额外普攻同样是普攻 → 继续累计层数；上限 20 次防失控）
  for (let extra = 0; extra < YANGSHA_MAX_EXTRA_ATTACKS; extra++) {
    if (!unit.alive || !consumeStacksForExtraAttack(ctx, unit, canNormalAttackNow())) break;
    doOneAttack();
  }

  endUnitAct(ctx, unit, actEndMarked, statusesAtActStart); // 正常出口：状态在行动结束后递减
}

export function triggerRangeDecayPassives(ctx: CombatContext): void {
  for (const unit of [...ctx.myTeam, ...ctx.enemyTeam]) {
    if (!unit.alive) continue;
    for (const id of unit.general.passiveSkillIds) {
      const skill = resolveSkill(ctx, id);
      if (skill?.type !== 'passive' || !skill.rangeDecayPerRound) continue;
      if (attackRangeOf(unit) <= skill.rangeDecayPerRound.min) continue;
      inflictStatus(
        ctx,
        unit,
        { type: 'range_buff', amount: -skill.rangeDecayPerRound.perRound, duration: 999, stack: true },
        'passive',
        skill.id,
        unit.general.id
      );
    }
  }
}

/** 回合结束：只递减「行动前施加」（appliedRound=0，准备阶段）的计数器回合，到 0 移除。
 *  `untilRoundEnd` 的增伤在此直接移除（本回合结束，不跟携带者行动走）。
 *  行动中施加（appliedRound>0）的：第 1 组 + 其余行动计数型由携带者行动结束后的
 *  tickStatusesOnActEnd 递减；第 2 组（控制/属性/增减伤/连击/分兵）由行动开始时的 markStatusesOnActStart
 *  递减（到期项下次行动开始时移除）；窗口/时点型（priority/counter）也在行动开始时递减，均不在此处理。 */
export function tickRoundStartStatuses(ctx: CombatContext): void {
  const decayEighthsNow = ctx.currentRound !== 1; // 第 1 回合不衰减（保 8/8）
  const units = [...ctx.myTeam, ...ctx.enemyTeam];
  // 宝物「不屈」/「破浪」：受击叠层「本回合」语义 → 每回合开始清零（先于本回合任何伤害结算）
  for (const u of units) {
    for (const s of u.statuses) if (s.type === 'hurt_stack') s.stacks = 0;
  }
  // 百战无怯：每回合开始失去 1 层并恢复（0 层不掉也不回血）——先于本回合任何伤害结算
  for (const u of units) loseStacksReduceOnEvent(ctx, u);
  // 玉玺结转（僭号天子）：第二回合起，每回合开始时对持有者结算「上一回合承担量 × 本回合承担比例」；
  // 本回合承担比例 = 50% 起、每回合 +10%，封顶 100%。账本结算后清零。
  for (const seal of ctx.sealLedgers ?? []) {
    // 第 1 回合不结算（本回合的承担量留给第 2 回合开始结转）——账本只在结算时清零
    if (ctx.currentRound < 2) continue;
    const carried = seal.carried;
    seal.carried = 0;
    if (carried <= 0) continue;
    const caster = castUnit(ctx, seal.casterId);
    if (!caster?.alive) continue;
    const ratio = Math.min(1, 0.5 + 0.1 * (ctx.currentRound - 2));
    const skill = resolveSkill(ctx, seal.skillId);
    const before = caster.troops;
    const ev: Extract<BattleEvent, { type: 'seal_settle' }> = {
      type: 'seal_settle',
      unitId: caster.general.id,
      skillId: seal.skillId,
      skillName: skill?.name ?? seal.skillId,
      carried,
      ratio,
      damage: Math.round(carried * ratio),
      afterTroops: before,
    };
    ctx.events.push(ev);
    ctx.sealResolving = true; // 玉玺 → 持有者的伤害不再被玉玺自己转移（防自循环）
    applyDamage(ctx, caster, ev.damage, undefined, 'strategy', 'skill');
    ctx.sealResolving = false;
    ev.damage = before - caster.troops;
    ev.afterTroops = caster.troops;
  }
  for (const unit of units) {
    if (!unit.alive || !decayEighthsNow) continue;
    for (const s of [...unit.statuses]) {
      // 每回合结束按份衰减（敛微穷极 6）：−1 份，rate = baseRate × 剩余/初始
      if ((s.type === 'damage_boost' || s.type === 'damage_reduce') && s.roundParts !== undefined && s.baseRate !== undefined && s.roundPartsBase !== undefined) {
        s.roundParts -= 1;
        if (s.roundParts <= 0) {
          unit.statuses = unit.statuses.filter((x) => x !== s);
          ctx.events.push({ type: 'status_expired', unitId: unit.general.id, statusType: s.type });
          continue;
        }
        s.rate = s.baseRate * (s.roundParts / s.roundPartsBase);
        ctx.events.push({
          type: 'status_changed',
          unitId: unit.general.id,
          statusType: s.type,
          detail: `${s.rate >= 0 ? '造成的伤害提高' : '造成的伤害降低'} ${Math.round(Math.abs(s.rate) * 100)}% 剩余 ${s.roundParts}/${s.roundPartsBase} 回合`,
        });
        continue;
      }
      if ((s.type !== 'damage_reduce' && s.type !== 'damage_boost') || s.eighths === undefined || s.baseRate === undefined) continue;
      s.eighths -= 1;
      if (s.eighths <= 0) {
        unit.statuses = unit.statuses.filter((x) => x !== s);
        ctx.events.push({
          type: 'status_expired',
          unitId: unit.general.id,
          statusType: s.type,
        });
        continue;
      }
      s.rate = s.baseRate * (s.eighths / 8);
      const durText = s.remaining >= 999 ? '持续至战斗结束' : `持续 ${s.remaining} 回合`;
      const decayDetail =
        s.type === 'damage_boost'
          ? `${(s.direction ?? 'taken') === 'caused' ? '造成的' : '受到的'}伤害${s.rate >= 0 ? '提高' : '降低'} ${Math.round(Math.abs(s.rate) * 100)}% 剩余 ${s.eighths}/8 ${durText}`
          : `${statusName(s.type)} ${s.rate} 剩余 ${s.eighths}/8 ${durText}`;
      ctx.events.push({
        type: 'status_inflicted',
        unitId: unit.general.id,
        statusType: s.type,
        detail: decayDetail,
      });
    }
  }

  // 1.5 一类指挥·首回合开始结算（虎豹督军 / 谋议宏图，「战斗开始后首回合」口径）：
  // 准备阶段只释放+锁目标，这里才把 output 挂到锁定目标上——第 1 回合 8/8、士气只 +8（不叠加准备阶段那一次）。
  if (ctx.currentRound === 1) {
    for (const locked of ctx.lockedCommands) {
      const skill = locked.skill;
      if (skill.phase !== 'prep' || !skill.settleOnFirstRound) continue;
      const caster = castUnit(ctx, locked.casterId);
      if (!caster) continue;
      if (!caster.alive && !skill.retainAfterDeath) continue;
      const targets = locked.targets.filter((t) => t.alive);
      if (targets.length === 0) continue;
      executeSkillOutputs(ctx, caster, skill, targets);
    }
  }

  for (const unit of units) {
    if (!unit.alive) continue;
    for (const id of unit.general.passiveSkillIds) {
      const skill = resolveSkill(ctx, id);
      if (skill?.type !== 'passive' || !skill.selfPhysBoost?.onRoundStart) continue;
      applySelfPhysBoost(ctx, unit, skill);
    }
  }

  runRoundStartRepeats(ctx, false);
}

/** 一类指挥 `roundStartRepeat` 的公共判定：施法者 / 目标存活、全队门槛、回合窗口。 */
function runRoundStartRepeats(ctx: CombatContext, afterDelayed: boolean): void {
  for (const locked of ctx.lockedCommands) {
    const ready = readyRoundStartRepeat(ctx, locked);
    if (!ready) continue;
    if ((ready.rs.afterDelayedOutputs === true) !== afterDelayed) continue;
    executeSkillOutputs(ctx, ready.caster, locked.skill, ready.targets, ready.rs.output);
  }
}

/** 延迟到 `triggerDelayedOutputs` 之后的一类指挥 `roundStartRepeat` 段（酒池肉林段二）。 */
export function triggerPostDelayedRoundStartCommands(ctx: CombatContext): void {
  runRoundStartRepeats(ctx, true);
}

/** 有害状态类型（removeDebuffs 全清 / 垒实迎击「只移除负面」共用同一口径） */
function triggerOnActSegmentsForPrepCommands(ctx: CombatContext, unit: UnitState): void {
  if (!unit.alive) return;
  for (const id of unit.general.commandSkillIds) {
    const skill = resolveSkill(ctx, id);
    if (skill?.type !== 'command' || skill.phase !== 'prep' || !skill.onActSegments) continue;
    executeOnActSegments(ctx, unit, skill);
  }
}

/**
 * 二类指挥·行动时分段（辞后定朝）：携带者行动时（主段之后）按窗口逐段执行。
 * 每段按 `rate`（缺省必发）经士气修正掷一次，命中则结算 `output`（目标池由段内 targetSide /
 * targetMode / targetPick / requireGender 覆盖，缺省沿用锁定目标）；`once: true` 整场只执行一次。
 */
function executeOnActSegments(ctx: CombatContext, unit: UnitState, skill: CommandSkill): void {
  const segments = skill.onActSegments;
  if (!segments || segments.length === 0) return;
  for (const [index, seg] of segments.entries()) {
    if (seg.startRound != null && ctx.currentRound < seg.startRound) continue;
    if (seg.endRound != null && ctx.currentRound > seg.endRound) continue;
    const onceKey = `${skill.id}:${unit.general.id}:${index}`;
    if (seg.once) {
      ctx.onActSegmentFired ??= new Set<string>();
      if (ctx.onActSegmentFired.has(onceKey)) continue;
    }
    const base = seg.rate ?? 1;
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
    if (!success) continue;
    if (seg.once) ctx.onActSegmentFired!.add(onceKey);
    executeSkillOutputs(ctx, unit, skill, [unit], seg.output);
  }
}

/**
 * 攻心 + 士气降低（心战为上）：我军每次**对敌军造成伤害**后（实际扣兵 > 0）——
 * ① 使伤害目标士气 −`moraleReduce`（`morale_boost` 负值状态、整场常驻、同战法累加；
 *    显式 `stack: true` 叠层标记——用户 2026-09-19 确认可叠加，全仓唯一例外特例），
 *    全队累计最多 `maxTriggers` 次（`ctx.healOnDamageTriggers`）；
 * ② 本次为**攻击伤害**（physical）时，造成伤害者按 `healRate`%（受施法者谋略缩放）恢复兵力，
 *    恢复量 = 本次实际扣兵 × 恢复率；heal 事件归属战法施法者（战报统计口径）。
 */
function triggerBasicHitHooks(ctx: CombatContext, attacker: UnitState, hitTarget: UnitState): void {
  if (!attacker.alive || !hitTarget.alive) return;
  const morale = effectiveMorale(attacker);
  for (const id of [...attacker.general.commandSkillIds, ...attacker.general.passiveSkillIds]) {
    const skill = resolveSkill(ctx, id);
    const cfg = skill?.onBasicHit;
    if (!skill || !cfg) continue;
    if (!passesCasterPosition(skill, attacker)) continue;
    if (cfg.startRound != null && ctx.currentRound < cfg.startRound) continue;
    const rate = moraleTriggerRate(morale, cfg.rate);
    const success = ctx.rng.chance(rate);
    ctx.events.push({
      type: 'skill_trigger',
      unitId: attacker.general.id,
      targetId: hitTarget.general.id,
      skillId: skill.id,
      skillName: skill.name,
      success,
      rate: Math.round(rate * 100),
      baseRate: Math.round(cfg.rate * 100),
      morale,
    });
    if (!success) continue;
    executeSkillOutputs(ctx, attacker, skill, [hitTarget], cfg.output);
  }

  // 我军全体「普攻命中后」钩子（合纵连横「对非自身阵营的武将普通攻击后有 40% 几率使目标陷入围困」）：
  // 与上面的 `onBasicHit` 不同——作用单位是**被注册的任意友军**（准备阶段逐单位登记），不是战法携带者本人
  for (const eff of ctx.basicHitProcs ?? []) {
    if (eff.unitId !== attacker.general.id) continue;
    if (eff.targetFactionNotSelf && attacker.general.faction === hitTarget.general.faction) continue;
    const skill = resolveSkill(ctx, eff.skillId);
    if (!skill) continue;
    const effRate = moraleTriggerRate(morale, eff.rate);
    const hitProc = ctx.rng.chance(effRate);
    ctx.events.push({
      type: 'skill_trigger',
      unitId: attacker.general.id,
      targetId: hitTarget.general.id,
      skillId: skill.id,
      skillName: skill.name,
      success: hitProc,
      rate: Math.round(effRate * 100),
      baseRate: Math.round(eff.rate * 100),
      morale,
    });
    if (!hitProc) continue;
    // 结算来源 = 战法携带者（战报归因），属性/兵力读取 = 实际普攻者（监听类通例）
    const owner = castUnit(ctx, eff.casterId) ?? attacker;
    executeSkillOutputs(ctx, owner, skill, [hitTarget], eff.output, false, attacker);
  }

  // 宝物·普攻命中后（蓄锐 / 选锋 / 破障）：无宝物时零开销
  applyTreasureBasicHit(ctx, attacker, hitTarget);
}

/**
 * 宝物·普攻命中后钩子：
 *  - `treasure_basic_count`（蓄锐）：每 every 次普攻 → 叠 1 层「造成追击战法伤害提高」（同源 stack 合并）
 *  - `treasure_basic_next`（选锋）：每次普攻后 → 挂一条一次性「下一次策略伤害提高」（charges=1）
 *  - `treasure_basic_purge`（破障）：每次普攻后 → 移除目标由主动/追击战法带来的 1 种**增益**
 */
export function applyTreasureBasicHit(ctx: CombatContext, attacker: UnitState, target: UnitState): void {
  for (const s of [...attacker.statuses]) {
    if (s.type === 'treasure_basic_count') {
      s.counter += 1;
      if (s.counter % s.every !== 0 || s.stacks >= s.maxStacks) continue;
      s.stacks += 1;
      inflictStatus(
        ctx,
        attacker,
        {
          type: 'damage_boost',
          rate: s.perStack,
          duration: 999,
          direction: 'caused',
          stack: true,
          ...(s.skillTypes ? { skillTypes: s.skillTypes } : {}),
        },
        s.sourceSkillType,
        s.sourceSkillId,
        attacker.general.id,
      );
    } else if (s.type === 'treasure_basic_next') {
      inflictStatus(
        ctx,
        attacker,
        { type: 'damage_boost', rate: s.rate, duration: 999, direction: 'caused', damageType: 'strategy', charges: 1 },
        s.sourceSkillType,
        s.sourceSkillId,
        attacker.general.id,
      );
    } else if (s.type === 'treasure_basic_purge') {
      const idx = target.statuses.findIndex(
        (t) => isBeneficialStatus(t) && (t.sourceSkillType === 'active' || t.sourceSkillType === 'pursuit'),
      );
      if (idx < 0) continue;
      const removed = target.statuses[idx];
      target.statuses = target.statuses.filter((_, i) => i !== idx);
      ctx.events.push({
        type: 'status_changed',
        unitId: target.general.id,
        statusType: removed.type,
        detail: '宝物【破障】移除 1 种由主动/追击战法带来的增益',
      });
    }
  }
}

/** 百战无怯 / 层数型受伤减免：只吃被动战法定义 */
function initStacksReduce(ctx: CombatContext, unit: UnitState, skill: StacksReducePassive): void {
  const cfg = skill.stacksReduceHeal;
  if (!cfg) return;
  ctx.stacksReduceCounters ??= new Map();
  const key = `${unit.general.id}:${skill.id}`;
  if (ctx.stacksReduceCounters.has(key)) return;
  ctx.stacksReduceCounters.set(key, cfg.maxStacks);
  inflictStatus(
    ctx,
    unit,
    { type: 'damage_reduce', rate: cfg.perStack * cfg.maxStacks, duration: 999 },
    skill.type,
    skill.id,
    unit.general.id
  );
}

/**
 * 层数变化（+delta，自动封顶 / 不低于 0）：返回**实际变化量**（正 = 加层，负 = 掉层，0 = 无变化），
 * 并同步刷新 `damage_reduce` 的 rate（= perStack × 当前层数）。
 */
function triggerPrepareStartHooks(ctx: CombatContext, unit: UnitState, castSkill: Skill): void {
  if (!unit.alive) return;
  for (const id of unit.general.passiveSkillIds) {
    const skill = resolveSkill(ctx, id);
    const cfg = skill?.onPrepareStart;
    if (!skill || !cfg) continue;
    if (!passesCasterPosition(skill, unit)) continue;
    if (cfg.mainSkillOnly && castSkill.id !== unit.general.mainSkillId) continue;
    if (cfg.rate != null) {
      const morale = effectiveMorale(unit);
      const rate = moraleTriggerRate(morale, cfg.rate);
      const success = ctx.rng.chance(rate);
      ctx.events.push({
        type: 'skill_trigger',
        unitId: unit.general.id,
        skillId: skill.id,
        skillName: skill.name,
        success,
        rate: Math.round(rate * 100),
        baseRate: Math.round(cfg.rate * 100),
        morale,
      });
      if (!success) continue;
    }
    executeSkillOutputs(ctx, unit, skill, [unit], cfg.output);
    if (!unit.alive) return;
  }
}

/**
 * 「成功发动主动 / 追击战法后」钩子（乘间击隙 / 勠力同心 / 胜兵求战）：
 * - `afterMainActiveStacks`：携带者**主动主战法**发动后同源叠层，满层触发一次 `triggerOutput` 并清空状态；
 *   ⚠️ 层数计数走 `ctx.mainActiveCastCounters`（独立于增伤状态，冲突被拒也照样叠层 / 出伤）；
 * - `dapingCastBuff`：**大营**发动主动/追击后，给指定站位友军（前锋/中军）同源叠层；
 * - `allyActiveCastStack`：任意友军（含自己）成功发动**主动**战法后，给携带者自身同源叠层。
 * `castSkill` 为本次实际发动（释放）的战法（准备战法在释放时算发动）。
 */
function triggerPendingStrikes(ctx: CombatContext, unit: UnitState): void {
  const list = ctx.pendingStrikes?.filter((p) => p.targetId === unit.general.id) ?? [];
  if (list.length === 0) return;
  ctx.pendingStrikes = ctx.pendingStrikes!.filter((p) => p.targetId !== unit.general.id);
  for (const p of list) {
    if (!unit.alive) return;
    const caster = castUnit(ctx, p.casterId);
    const skill = resolveSkill(ctx, p.skillId);
    if (!caster || !caster.alive || !skill) continue;
    executeSkillOutputs(ctx, caster, skill, [unit], p.output);
  }
}

/**
 * 「造成伤害后再受一次策略伤害」标记结算（翕处还张）：持有者**下一次造成伤害**（实际扣兵 > 0）时，
 * 先摘掉其全部标记（防递归），再由原施法者对其打出一次策略伤害（按**触发时**双方生效属性/增减伤实时计算）。
 */
function triggerPursuitAttemptHooks(ctx: CombatContext, unit: UnitState, hitTarget: UnitState): void {
  if (!unit.alive) return;
  for (const id of [...unit.general.passiveSkillIds, ...unit.general.commandSkillIds]) {
    const skill = resolveSkill(ctx, id);
    if (!skill || !passesCasterPosition(skill, unit)) continue;
    const cfg = skill.onPursuitAttempt;
    if (cfg) {
      executeSkillOutputs(ctx, unit, skill, [hitTarget], cfg.output);
      if (!unit.alive) return;
    }
    // 「每试图发动 N 次主动或追击战法后」（兵者诡道）：主动 / 追击共用一个计数
    if (skill.attemptEvery) {
      triggerAttemptEveryHook(ctx, unit, skill);
      if (!unit.alive) return;
    }
  }
}

/**
 * 「每试图发动 N 次主动或追击战法后」计数（兵者诡道）：携带者每次**试图发动**主动或追击战法
 * （进入发动率判定前，无论结果）累计 1 次，达到 `every` 的整数倍时结算 `output`（等价于每满 `every` 次触发一次）。
 * 主动 / 追击共用 `ctx.skillAttemptCounters`（键 `${casterId}:${skillId}`，整场累计不重置）。
 */
function triggerAttemptEveryHook(ctx: CombatContext, unit: UnitState, skill: Skill): void {
  const cfg = skill.attemptEvery;
  if (!cfg) return;
  ctx.skillAttemptCounters ??= new Map();
  const key = `${unit.general.id}:${skill.id}`;
  const count = (ctx.skillAttemptCounters.get(key) ?? 0) + 1;
  ctx.skillAttemptCounters.set(key, count);
  if (count % cfg.every !== 0) return;
  executeSkillOutputs(ctx, unit, skill, [unit], cfg.output);
}

/**
 * 「每次**试图发动主动战法**时」钩子（令无空悬）：进入主动战法发动率判定前（无论判定结果）
 * 对携带者（被动，缺省目标池 = 自身）执行 `output`。与 `triggerPursuitAttemptHooks` 对称；
 * 准备完成释放 / 混乱 / 犹豫不会走到本钩子（`triggerActiveSkill` 只在「试图发动」时被调用）。
 */
function triggerActiveAttemptHooks(ctx: CombatContext, unit: UnitState): void {
  if (!unit.alive) return;
  for (const id of [...unit.general.passiveSkillIds, ...unit.general.commandSkillIds]) {
    const skill = resolveSkill(ctx, id);
    if (!skill || !passesCasterPosition(skill, unit)) continue;
    const cfg = skill.onActiveAttempt;
    if (cfg) {
      executeSkillOutputs(ctx, unit, skill, [unit], cfg.output);
      if (!unit.alive) return;
    }
    // 「每试图发动 N 次主动或追击战法后」（兵者诡道）：主动 / 追击共用一个计数
    if (skill.attemptEvery) {
      triggerAttemptEveryHook(ctx, unit, skill);
      if (!unit.alive) return;
    }
  }
  // 友军「1 回合内首次试图发动主动战法时」待发标记（奇正之势）：由被标记的友军本次试图发动时消耗
  consumeAllyActiveMarks(ctx, unit);
}

/**
 * 奇正之势：登记「攻击最高友军（不含施法者自身）首次试图发动主动战法时」待发标记。
 * 同一「战法 × 施法者」只保留最新一份（重复发动覆盖，避免多份标记叠加）。
 */
function consumeAllyActiveMarks(ctx: CombatContext, unit: UnitState): void {
  const marks = ctx.allyActiveMarks?.filter((m) => m.unitId === unit.general.id);
  if (!marks || marks.length === 0) return;
  ctx.allyActiveMarks = ctx.allyActiveMarks!.filter((m) => m.unitId !== unit.general.id);
  for (const m of marks) {
    const skill = resolveSkill(ctx, m.skillId);
    if (!skill) continue;
    executeSkillOutputs(ctx, unit, skill, [unit], m.output);
    if (!unit.alive) return;
  }
}

/**
 * 兵力阈值首次跨越触发（甚陷不惧）：持有者受击实际扣兵后逐档检查，
 * 命中未触发过的档位（`ctx.troopThresholdKeys` 去重）则对持有者自身结算 output。
 * 同一次结算跨越多档时只结算一次（同源发动率提升不叠加）。
 */
export function triggerRoundStartChance(ctx: CombatContext): void {
  for (const l of ctx.lockedCommands) {
    const skill = l.skill;
    const cfg = skill.type === 'command' ? skill.roundStartChance : undefined;
    if (!skill || !cfg) continue;
    const caster = ctx.myTeam.concat(ctx.enemyTeam).find((u) => u.general.id === l.casterId);
    if (!caster) continue;
    if (!caster.alive && !skill.retainAfterDeath) continue;
    const morale = effectiveMorale(caster);
    const base =
      cfg.strategyScaled && cfg.growthRate !== undefined
        ? roundRate(scaledValue(cfg.chance, cfg.growthRate, effectiveStat(caster, 'strategy')))
        : cfg.chance;
    const rate = moraleTriggerRate(morale, Math.min(1, base / 100));
    const success = ctx.rng.chance(rate);
    ctx.events.push({
      type: 'skill_trigger',
      unitId: caster.general.id,
      skillId: skill.id,
      skillName: skill.name,
      success,
      rate: Math.round(rate * 100),
      baseRate: Math.round(Math.min(1, base / 100) * 100),
      morale,
    });
    if (!success) continue;
    ctx.roundStartChanceFired ??= new Set();
    ctx.roundStartChanceFired.add(`${ctx.currentRound}:${skill.id}`);
    executeSkillOutputs(ctx, caster, skill, l.targets, cfg.output);
  }
}

/**
 * 回合结束：对本回合开始时判定**已触发**的 `roundStartChance` 执行 `roundEndOutput`
 * （锦车持节「以上效果触发后，在回合结束时额外恢复我军兵力最低单体一定兵力」）。
 * 由 combat.ts 回合结束时调用（状态 tick 之前）。
 */
export function triggerRoundEndChanceOutputs(ctx: CombatContext): void {
  if (!ctx.roundStartChanceFired || ctx.roundStartChanceFired.size === 0) return;
  for (const l of ctx.lockedCommands) {
    const skill = l.skill;
    const cfg = skill.type === 'command' ? skill.roundStartChance : undefined;
    if (!skill || !cfg?.roundEndOutput) continue;
    if (!ctx.roundStartChanceFired.has(`${ctx.currentRound}:${skill.id}`)) continue;
    const caster = ctx.myTeam.concat(ctx.enemyTeam).find((u) => u.general.id === l.casterId);
    if (!caster) continue;
    if (!caster.alive && !skill.retainAfterDeath) continue;
    executeSkillOutputs(ctx, caster, skill, l.targets, cfg.roundEndOutput);
  }
}

/**
 * 尽言直谏·友军主动战法**槽**增益（二类指挥，携带者行动时）：
 * 在**其他存活友军的主动战法槽池**里随机抽 `baseCount`（上一窗口有发动 → `firedCount`）个**槽位**
 * （官方「随机令友方群体 2 个主动战法」= 2 个主动战法**槽**，不是 2 名友军；同一单位的多槽各自独立，
 * 也可能被同时抽中），每个被抽中的槽位挂「主动战法发动率 +`triggerRate`」与「主动战法造成伤害 +`damageRate`」
 * （`skillIds:[该槽位战法]` 精确到槽 + `expireAfterOwnAct`：**目标本次行动结束时清除**——用户 2026-09-20 口径）；
 * 同一单位命中多个槽位时合并成**一个**状态（`skillIds` 数组，避免同源刷新互相顶掉）。
 * 记录本窗口监视名单（`ctx.allySlotBoostWatch`，按 (单位, 战法) 槽位）并清空「已发动」标记（供下回合数量升级）。
 */
function executeAllySlotBoost(ctx: CombatContext, caster: UnitState, skill: Extract<Skill, { type: 'command' }>): void {
  const cfg = skill.allySlotBoost;
  if (!cfg) return;
  const count = ctx.allySlotBoostFired ? cfg.firedCount : cfg.baseCount;
  // 暴走：增益类（尽言直谏「随机令友方群体 N 个主动战法发动率提高」）选取目标同样敌我不分
  // —— 用户 2026-10-18 二次口径：凡需选取目标的事件都走敌我不分。
  const mates = (hasStatus(caster, 'rampage')
    ? mixedPool(ctx, caster)
    : caster.side === 'my'
      ? ctx.myTeam
      : ctx.enemyTeam
  ).filter((u) => u.alive && u.general.id !== caster.general.id);
  // 战法槽池：每名友军的主动战法槽（主战法 + 装配主动，id 去重）
  const slotPool: Array<{ unit: UnitState; skillId: string }> = [];
  for (const u of mates) {
    for (const id of new Set(u.general.activeSkillIds)) slotPool.push({ unit: u, skillId: id });
  }
  const picked: Array<{ unit: UnitState; skillId: string }> = [];
  while (picked.length < count && slotPool.length > 0) {
    picked.push(slotPool.splice(ctx.rng.int(slotPool.length), 1)[0]);
  }
  ctx.allySlotBoostWatch = undefined;
  ctx.allySlotBoostFired = false;
  if (picked.length === 0) return;
  // 按单位聚合：同单位的多槽合并成一个状态（skillIds 数组）
  const byUnit = new Map<string, { unit: UnitState; skillIds: string[] }>();
  for (const p of picked) {
    const key = p.unit.general.id;
    const cur = byUnit.get(key) ?? { unit: p.unit, skillIds: [] };
    if (!cur.skillIds.includes(p.skillId)) cur.skillIds.push(p.skillId);
    byUnit.set(key, cur);
  }
  const names = picked.map((p) => `${p.unit.general.name}·${ctx.skills.get(p.skillId)?.name ?? p.skillId}`);
  ctx.events.push({
    type: 'status_changed',
    unitId: caster.general.id,
    statusType: 'trigger_boost',
    detail: `【${skill.name}】随机令 ${picked.length} 个主动战法（${names.join('、')}）发动率提升 ${Math.round(cfg.triggerRate * 100)}% 且造成的伤害增加 ${Math.round(cfg.damageRate * 100)}%（持续到其行动结束）`,
  });
  for (const { unit, skillIds } of byUnit.values()) {
    executeSkillOutputs(ctx, caster, skill, [unit], [
      {
        kind: 'inflict_status',
        status: { type: 'trigger_boost', rate: cfg.triggerRate, duration: 999, skillTypes: ['active'], skillIds, expireAfterOwnAct: true },
      },
      {
        kind: 'inflict_status',
        status: {
          type: 'damage_boost',
          rate: cfg.damageRate,
          duration: 999,
          direction: 'caused',
          skillTypes: ['active'],
          skillIds,
          expireAfterOwnAct: true,
        },
      },
    ]);
  }
  ctx.allySlotBoostWatch = {
    skillId: skill.id,
    casterId: caster.general.id,
    slots: picked.map((p) => ({ unitId: p.unit.general.id, skillId: p.skillId })),
  };
}

/** 尽言直谏·窗口监视：被加持的**槽位**成功发动 → 标记（下回合数量升级为 firedCount） */
function triggerRecoverEachRound(ctx: CombatContext, unit: UnitState): void {
  if (!unit.alive) return;
  for (const id of unit.general.passiveSkillIds) {
    const skill = resolveSkill(ctx, id);
    if (skill?.type !== 'passive' || !skill.recoverEachRound) continue;
    if (!passesCasterPosition(skill, unit)) continue;
    const cfg = skill.recoverEachRound;
    let times = 0;
    for (const tier of cfg.tiers) {
      if (ctx.currentRound >= tier.startRound) times = tier.times;
    }
    if (times <= 0) continue;
    if (hasStatus(unit, 'siege')) {
      ctx.events.push({ type: 'siege_blocked', unitId: unit.general.id, skillId: skill.id });
      continue;
    }
    const rate = roundRate(
      scaledValue(cfg.rate, cfg.growthRate, cfg.defenseScaled ? effectiveStat(unit, 'defense') : 80)
    );
    for (let i = 0; i < times; i++) {
      if (!unit.alive) break;
      const before = unit.troops;
      const healed = recoverTroops(ctx, unit, calcHealAmount(unit.troops, rate));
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
  }
}

/**
 * 象兵「野性」：不受任何指挥战法产生的效果影响（用户 2026-09-20 口径）。
 * 敌我双方一视同仁 —— 敌方指挥的伤害/控制吃不到，我方指挥的增益也吃不到。
 * @param skillType 战法类型；仅 `command` 生效
 */
export function triggerActiveSkill(
  ctx: CombatContext,
  unit: UnitState,
  skill: Skill,
  enemies: UnitState[],
  allies: UnitState[],
  attackPool: UnitState[]
): void {
  // 七步释嫌等：进入主动发动率判定即「试图发动」
  triggerAllyActCommands(ctx, unit);
  if (!unit.alive) return;
  // 令无空悬：每次试图发动主动战法时（进入判定即算，无论发动率结果）
  triggerActiveAttemptHooks(ctx, unit);
  if (!unit.alive) return;
  // 发动率递减（威震河朔）：每次成功发动后基础率 −decay，可叠、最低 0（在 trigger_boost 与士气之前）
  const decayPerCast = skill.triggerRateDecayPerCast ?? 0;
  const castCount = decayPerCast > 0 ? (ctx.skillCastCounters?.get(`${unit.general.id}:${skill.id}`) ?? 0) : 0;
  const rolled = rollTriggerRate(ctx.rng, skill.triggerRate);
  const decayed = decayPerCast > 0 ? Math.max(0, rolled - decayPerCast * castCount) : rolled;
  // 发动率提升：乘算（难知如阴）或加算封顶（动如雷震），再乘士气系数
  const base = boostedBaseRate(unit, 'active', decayed, skill);
  const morale = effectiveMorale(unit);
  const rate = moraleTriggerRate(morale, base);
  const success = ctx.rng.chance(rate);
  ctx.events.push({
    type: 'skill_trigger',
    unitId: unit.general.id,
    skillId: skill.id,
    skillName: skill.name,
    success,
    // 战报显示：当前生效几率（含士气修正）——70% × 士气系数 1.12 = 78%
    rate: Math.round(rate * 100),
    baseRate: Math.round(base * 100),
    morale,
  });
  if (!success) return;

  // 1 回合准备：本回合只登记准备，不释放。
  // 难知如阴跳过准备：施法者被施加 jump_prep 状态（rate=0~1 概率）时，发动即按概率直接释放（无准备回合）
  if (skill.type === 'active' && skill.prepare) {
    // 宝物「谋断」：第 N 次发动需要准备的（主）主动战法时，跳过 1 个准备回合
    applyTreasurePrepareSkip(ctx, unit, skill);
    // 主战法限定（难知如阴 / 胜兵求战「需要准备的**主战法**」）：非主战法不吃跳过准备
    const jump = unit.statuses.find(
      (s): s is Extract<Status, { type: 'jump_prep' }> =>
        s.type === 'jump_prep' && (!s.mainSkillOnly || skill.id === unit.general.mainSkillId)
    );
    if (jump && ctx.rng.chance(jump.rate)) {
      ctx.events.push({
        type: 'prepare_skip',
        unitId: unit.general.id,
        skillId: skill.id,
        skillName: skill.name,
      });
    } else {
      // 登记本战法自己的准备槽（多准备槽：其他准备战法可同时各自准备）
      unit.preparations.push({
        skillId: skill.id,
        left: skill.type === 'active' && skill.prepare ? (skill.prepareTurns ?? 1) : 1,
      });
      ctx.events.push({
        type: 'prepare_start',
        unitId: unit.general.id,
        skillId: skill.id,
        skillName: skill.name,
      });
      // 「发动需要准备的主战法时」钩子（谋定后动）：进入准备时判定/生效（用户确认时点）
      triggerPrepareStartHooks(ctx, unit, skill);
      return;
    }
  }

  executeSkillWithTargets(ctx, unit, skill, enemies, allies, attackPool);
  runPostActiveCastHooks(ctx, unit, skill);
}

/**
 * 「主动战法成功发动后」钩子链（**唯一真源**）：瞬发 / 跳过准备直放（`triggerActiveSkill`）与
 * 准备完成释放（`executePreparedSkill`）共用，**再次发动**（赐剑长驱 `allyRecast` / 正始之变）也从这里走。
 *
 * 用户 2026-10-20 口径（报障 2/3）：「再次发动战法的效果也是属于【发动战法】，要触发发动战法的特效」——
 * 故再次发动同样要叠宝物·金鸠「鸠佑」（`applyTreasureAfterActive`）、计乘间击隙层数并满层出伤
 * （`triggerCastKindHooks`）、给奉令护蜀叠层（`triggerActHooks`）、计归心次数。
 *
 * `allowRecast: false` = 本次本身是「再次发动」：**不再触发再次发动**（否则 正始之变 `everyCast`
 * 会无限递归），也不触发未雨绸缪（`triggerRepeatStrategy`）的再发动链。
 */
function executePreparedSkill(
  ctx: CombatContext,
  unit: UnitState,
  skill: Skill,
  enemies: UnitState[],
  attackPool: UnitState[]
): void {
  const allies = unit.side === 'my' ? ctx.myTeam : ctx.enemyTeam;
  // 释放前先走一遍二类指挥 before_active 链（运筹决胜 / 谋谟帷幄）：释放算一次「发动」。
  // ⚠️ 释放**不是**新的发动率判定 —— 令无空悬（onActiveAttempt）/ 兵者诡道（attemptEvery）
  //    已在「进入准备」那次判定里计过数，不在这里再叠一层（见 tests/active_prepare_not_skip_instant.test.ts）。
  triggerBeforeActiveCommands(ctx, unit);
  if (!unit.alive) return;
  executeSkillWithTargets(ctx, unit, skill, enemies, allies, attackPool);
  runPostActiveCastHooks(ctx, unit, skill);
}

/**
 * 本回合首次主动战法实际释放成功后触发二类指挥（文德椒房）。
 * 进入准备不算；准备完成释放与 jump_prep 跳过准备直放都算。
 * 每次按战法距离 / groupCount 重选目标；施法者已阵亡则只记标记不结算。
 */
function applyTreasurePrepareSkip(ctx: CombatContext, unit: UnitState, skill: Skill): void {
  for (const s of unit.statuses) {
    if (s.type !== 'treasure_prepare_skip') continue;
    if (s.mainSkillOnly && skill.id !== unit.general.mainSkillId) continue;
    const key = `${unit.general.id}:${s.sourceSkillId}`;
    ctx.treasurePrepareCounters ??= new Map();
    const n = (ctx.treasurePrepareCounters.get(key) ?? 0) + 1;
    ctx.treasurePrepareCounters.set(key, n);
    if (n !== s.atCast) continue;
    inflictStatus(ctx, unit, { type: 'jump_prep', rate: 1, duration: 1 }, s.sourceSkillType, s.sourceSkillId, unit.general.id);
  }
}

/**
 * 宝物·主动战法发动后钩子（在主动/准备战法成功释放后调用，与 `triggerPassiveAfterActive` 同点）： *  - `treasure_after_main`（鸠佑）：**主战法**发动后 → 叠 1 层「造成攻击伤害提高」
 *  - `treasure_ally_active_heal`（归心）：我军全体每发动 N 次主动战法 → **携带者自身**恢复
 * 无宝物时零开销（状态不存在即空转）。
 */
function triggerPursuitSkill(
  ctx: CombatContext,
  unit: UnitState,
  skill: Skill,
  hitTarget: UnitState,
  enemies: UnitState[]
): void {
  // 妖术诅咒（密谋定蜀）：试图发动追击战法时（进入判定，无论发动率结果）受到妖术诅咒伤害；诅咒致死则终止判定
  triggerCurseOnPursuit(ctx, unit);
  if (!unit.alive) return;
  // 「试图发动追击战法时」钩子（势无虚动 / 众谋不懈）：进入发动率判定前（无论结果）
  triggerPursuitAttemptHooks(ctx, unit, hitTarget);
  if (!unit.alive) return;
  // 七步释嫌等：进入追击发动率判定即「试图发动」
  triggerAllyActCommands(ctx, unit);
  if (!unit.alive) return;
  // 发动率提升：追击同样吃 trigger_boost（动如雷震仅追击加算 +100 个百分点）
  const rolled = rollTriggerRate(ctx.rng, skill.triggerRate);
  const base = boostedBaseRate(unit, 'pursuit', rolled, skill);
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
  if (!success) return;

  // 宝物「迸发」（元戎）：首次发动**追击主战法**时，额外选取攻击距离内 1 个目标（触发即移除）。
  // 官方文案限定「追击**主**战法」——同次普攻按槽位逐个判定追击，主战法判定失败时装配追击仍会发动，
  // 那种情况下不得消费标记（标记留给之后真正发动的主战法追击）。
  let targets = [hitTarget];
  const isMainPursuit = unit.general.mainSkillId != null && unit.general.mainSkillId === skill.id;
  const extraMark = isMainPursuit
    ? unit.statuses.find((s) => s.type === 'treasure_extra_pursuit_target')
    : undefined;
  if (extraMark) {
    unit.statuses = unit.statuses.filter((s) => s !== extraMark);
    const range = attackRangeOf(unit);
    // 选取池 = 攻击距离内**全部**存活敌军，**含本次命中的目标**（用户口径：官方只写「额外选取攻击距离内
    // 1 个目标」，未排除已命中的那个 → 两次追击可以是同一个目标；单敌 / 攻击距离 1 时也能额外完整结算一次）。
    const candidates = enemies.filter((e) => e.alive && distanceBetween(ctx, unit, e) <= range);
    if (candidates.length > 0) {
      targets = [...targets, candidates[ctx.rng.intInclusive(0, candidates.length - 1)]];
    }
  }

  ctx.events.push({
    type: 'skill_target',
    unitId: unit.general.id,
    skillId: skill.id,
    targetIds: targets.map((t) => t.general.id),
  });
  ctx.events.push({
    type: 'skill_cast',
    unitId: unit.general.id,
    skillId: skill.id,
    skillName: skill.name,
  });
  // 势无虚动：「下一次追击增伤」的消耗点是**追击战法发动**（不要求该战法有直接伤害段）
  const pursuitBoostSnap = snapshotPursuitBoostCharges(unit);
  executeSkillOutputs(ctx, unit, skill, targets);
  consumePursuitBoostOnCast(unit, pursuitBoostSnap);
  triggerPursuitCastHooks(ctx, unit, skill, targets[0]);
}

/**
 * 「追击战法成功发动后」钩子链（唯一真源）：正常发动与再次发动（赐剑长驱 `allyRecast`，若登记追击类型）共用。
 * 用户 2026-10-20 口径：再次发动同样算【发动战法】，要触发发动类特效（奉令护蜀叠层 / 乘间击隙计数等）。
 * `allowRecast: false` = 本次本身是再次发动 → 不再触发再次发动（防递归）。
 */
function normalAttack(
  ctx: CombatContext,
  unit: UnitState,
  enemies: UnitState[],
  allies: UnitState[],
  canAttack: boolean
): UnitState | null {
  if (!canAttack) {
    ctx.events.push({
      type: 'no_attack_target',
      unitId: unit.general.id,
      name: unit.general.name,
      reason: '怯战：无法进行普通攻击',
    });
    return null;
  }

  const chosen = selectAttackTarget(ctx, unit, enemies);
  if (!chosen) {
    ctx.events.push({
      type: 'no_attack_target',
      unitId: unit.general.id,
      name: unit.general.name,
      reason: hasStatus(unit, 'rampage')
        ? `攻击距离 ${attackRangeOf(unit)} 内无存活目标（暴走：敌我全体）`
        : `攻击距离 ${attackRangeOf(unit)} 内无存活敌军`,
    });
    return null;
  }

  // 实际结算目标：`dealAttack` 内部还会走「天子诏令 / 定军山强制目标 → 援护改判 → 舍身卫主承担」，
  // 追击与分兵必须跟随**改判后**的目标（用户 2026-10-17 口径：追击跟着普攻的目标走）。
  const target = dealAttack(ctx, unit, chosen);
  // 宝物「劲弩」（神锋）：第 2 回合起首次发动普通攻击时，对攻击距离内敌军全体各发动 1 次普通攻击
  const sweep = unit.statuses.find((s) => s.type === 'treasure_basic_sweep');
  if (unit.alive && sweep && ctx.currentRound >= 2) {
    unit.statuses = unit.statuses.filter((s) => s !== sweep);
    // 暴走时同样敌我不分（与普攻主目标同口径；同侧距离走压缩位次）
    for (const e of attackTargetsInRange(ctx, unit, rampageAwarePool(ctx, unit, enemies))) {
      if (!unit.alive) break;
      if (e === target) continue;
      dealAttack(ctx, unit, e);
    }
  }
  // 七步释嫌等：成功发动普通攻击（含规避命中）后触发
  triggerAllyActCommands(ctx, unit);
  // 威震逍遥：发动普通攻击后 → 动摇跳 1 次逃兵（含被规避 / 无伤害的普攻，官方「发动…普通攻击后」）
  triggerUnrestOnBasic(ctx, unit);
  // 三军夺帅：成功发动普通攻击后触发；奉令护蜀：本侧友军行动叠层
  triggerActHooks(ctx, unit);
  // 卞夫人【俭仪蹈和】：敌方成功打出普通攻击后，监听方按其锁定目标判定犹豫 / 怯战
  triggerAfterEnemyActWatch(ctx, unit, 'basic');
  return target;
}

/**
 * 宝物「虎啸」（山君·三阶）：携带者身上「由**主战法**提供、给**自身**、作用于**攻击伤害**」的
 * 增伤总量（小数口径，30% → 0.3）。
 * 层数 = 本值 ÷ `layerSize` 向下取整（官方「每提供 30% 攻击伤害提升效果 … +1%」）。
 * 三个限定缺一不可：来源是主战法槽、受术者是携带者自己、只算物理伤害口径的增伤
 * （`damageType` 缺省视为攻击伤害；策略增伤不计）。
 */
export function treasureMainBoostTotal(unit: UnitState): number {
  const mainId = unit.general.mainSkillId;
  if (!mainId) return 0;
  return sumRates(
    unit.statuses.filter(
      (s) =>
        s.type === 'damage_boost' &&
        s.sourceSkillId === mainId &&
        (s as { sourceUnitId?: string }).sourceUnitId === unit.general.id &&
        (!s.damageType || s.damageType === 'physical'),
    ),
    'damage_boost',
    'caused',
  );
}

/**
 * 宝物「奋武」（奋髯·三阶）：取携带者身上的「普攻增伤超阈值 → 无视规避」状态。
 * 与 `fenwuBypass` 拆成两个纯函数，便于单测直接验证阈值判定（普攻路径只做接线）。
 */
export function fenwuStatusOf(unit: UnitState) {
  return unit.statuses.find((s) => s.type === 'ignore_evasion_basic_boost') as
    | Extract<Status, { type: 'ignore_evasion_basic_boost' }>
    | undefined;
}

/**
 * 宝物「奋武」：本次普通攻击的增伤总量（`causedMult - 1`，小数口径）是否**严格大于**阈值。
 * 官方「大于 250%」→ 用 `>`（250% 本身不触发）。
 */
export function fenwuBypass(unit: UnitState, causedMult: number): boolean {
  const s = fenwuStatusOf(unit);
  return s != null && causedMult - 1 > s.threshold;
}

/**
 * 宝物·行动开始钩子（`actUnit` 开头调用）：11/4 甘肃博物馆联动四组的两个「行动时点」特技在这里结算。
 *  - 「虎啸」（山君·三阶）官方「行动时主战法每为自身提供 30% 攻击伤害提升效果，本回合追击战法
 *    发动率提升 1%」→ 按已累计的层数给**本回合**一条 `trigger_boost(pursuit)`。
 *    官方口径是「本回合」→ duration 1，随行动结束/回合结束失效，不跨回合累积。
 *
 *  - 「穿影」（镂影·三阶）官方「自身每对敌军造成 4 次攻击伤害，下次行动前对 3 距离内敌军单体
 *    发动 1 次攻击（伤害率 20%）」→ 逐个消耗攒下的 `pending`，每次对 3 距离内敌军单体打 1 次攻击。
 *    伤害段用 `asAttack: true`（与乘间击隙「发动 1 次攻击（伤害率 240%）」同口径），
 *    因此吃「攻击伤害提高」类增伤而不吃「主动战法增伤」——宝物不是主动战法。
 */
export function triggerTreasureActStart(ctx: CombatContext, unit: UnitState, enemies: UnitState[]): void {
  for (const s of [...unit.statuses]) {
    if (s.type === 'treasure_main_boost_trigger') {
      // 层数 = 「主战法给自身的攻击伤害增伤」总量 ÷ layerSize（向下取整）。
      // 用量而非计数：增伤被驱散 / 到期后层数自动回落，不会残留虚高。
      const layers = Math.floor(treasureMainBoostTotal(unit) / s.layerSize);
      if (layers <= 0) continue;
      const rate = s.perCount * layers;
      inflictStatus(
        ctx,
        unit,
        { type: 'trigger_boost', rate, duration: 1, skillTypes: ['pursuit'] },
        s.sourceSkillType,
        s.sourceSkillId,
        unit.general.id,
      );
      ctx.events.push({
        type: 'treasure_proc',
        unitId: unit.general.id,
        skillId: s.sourceSkillId,
        detail: `【虎啸】主战法自身攻击增伤 ${Math.round(treasureMainBoostTotal(unit) * 100)}% → ${layers} 层，本回合追击战法发动率 +${Math.round(rate * 100)}%`,
      });
    } else if (s.type === 'treasure_attack_hit_charge') {
      if (s.pending <= 0) continue;
      const strikeOutput: SkillOutput[] = [{ kind: 'physical_damage', rate: s.rate * 100, asAttack: true }];
      const strike = {
        id: `${s.sourceSkillId}:strike`,
        name: '穿影·额外攻击',
        type: 'passive',
        range: s.range,
        triggerRate: 1,
        tags: [],
        timing: 'round_start',
        targetMode: 'all',
        output: strikeOutput,
      } as unknown as Skill;
      while (s.pending > 0 && unit.alive) {
        const pool = rampageAwarePool(ctx, unit, enemies).filter((e) => e.alive);
        if (pool.length === 0) break;
        const picked = skillTargets(ctx, unit, pool, s.range, 'random_single');
        if (picked.length === 0) break;
        s.pending -= 1;
        ctx.events.push({
          type: 'treasure_proc',
          unitId: unit.general.id,
          skillId: s.sourceSkillId,
          detail: `【穿影】行动前额外发动 1 次攻击（伤害率 ${Math.round(s.rate * 100)}%，剩余 ${s.pending} 次）`,
        });
        executeSkillOutputs(ctx, unit, strike, picked, strikeOutput);
      }
    }
  }
}

/** 计算并结算一次普攻；返回**实际结算目标**（强制目标 / 援护改判 / 承担改判后的目标）。 */
function dealAttack(ctx: CombatContext, unit: UnitState, target: UnitState): UnitState {
  // 天子诏令：本回合首次伤害/普攻强制选中点名目标（无视距离）；定军山：首次普攻按几率选中敌军指定站位
  target = decreeForceTarget(ctx, unit) ?? consumePositionSnipe(ctx, unit, 'basic') ?? target;
  // 援护（唯一结算点）：不论目标来自随机选敌 / 挑衅 / 强制目标 / 连击第二刀，都改由保护者承接。
  // 官方「为其抵挡普通攻击」= 攻击**选取**到被保护者就换成保护者，因此追击 / 分兵也随之跟随。
  target = applyCoverRedirect(ctx, target);
  const hit = redirectPhysicalHit(ctx, target);
  if (!hit.alive) return hit;
  // 距离口径与选敌一致：暴走普攻同侧目标走同侧压缩位次（大营→中军 = 1），
  // 不能统一用敌对矩阵（否则战报会把同侧距离写成 3/4）。
  const distance = attackDistanceBetween(ctx, unit, hit);
  // 常驻伤害前叠层（持节镇西）：攻击方叠攻击、受击者叠防御
  triggerStackBuff(ctx, unit, hit, 'physical');
  const atk = effectiveStat(unit, 'attack');
  // 宝物锻造词条「藏锋」：若上回合未进行普通攻击，本回合**首次**普攻无视目标 rate 比例防御。
  // 与 ignore_def（击势/统军畏慎）是**两次独立折减**（乘法叠加），不是求和后一次折减。
  const cangfengIgnore = consumeBasicIgnoreDef(ctx, unit);
  const baseDef = physicalTargetDefense(unit, hit);
  const def = cangfengIgnore > 0 ? applyIgnoreDef(baseDef, cangfengIgnore) : baseDef;
  // 本回合已进行普通攻击（供下回合藏锋条件判定；被规避的普攻同样算「进行了普攻」）
  unit.basicAttackedThisRound = true;
  const hitCtx: DamageHitContext = { damageSource: 'basic', damageType: 'physical' };
  const { causedMult, takenMult } = damageBoosts(ctx, unit, hit, hitCtx);
  const reduce = sumReduce(ctx, hit, hitCtx, unit) + troopCounterReduceOf(unit, hit);
  const mult = buffMult(causedMult, takenMult, reduce);
  const { damage, breakdown } = calcDamage(
    {
      damageType: 'physical',
      rate: 100,
      attackerAttack: atk,
      attackerStrategy: unit.general.strategy,
      attackerTroops: unit.troops,
      targetDefense: def,
      targetStrategy: hit.general.strategy,
      mult,
    },
    ctx.rng
  );
  const capped = applyTroopCap(damage, hit.troops);

  // 规避：命中前判定免疫
  // 宝物「奋武」（奋髯·三阶）：官方「自身的普通攻击伤害提升效果大于 250% 时，普通攻击无视规避」
  // —— `causedMult - 1` 就是本次普攻的增伤总量（已按 hitCtx 过滤为只算对普攻生效的增伤），
  // 超阈值则跳过规避判定且**不消耗**对方规避层数（是「无视」，不是「抵消一次」）。
  const fenwu = fenwuStatusOf(unit);
  const fenwuBypass = fenwu != null && causedMult - 1 > fenwu.threshold;
  if (fenwuBypass) {
    // 奋武自己提供「无视规避」，但**消耗制**标记（缚父临危 code 515）仍必须被这次伤害用掉：
    // 它的到期条件是「下一次造成的伤害」，不是「下一次被规避的伤害」——
    // 同一入口在目标压根没有规避层时也照常消耗，所以跳到规避判定外面不能免掉这次消耗。
    // 旧实现整段跳过 consumeEvasion → 标记白留到下一次普攻，等于多吃一轮无视规避（2026-12-13 修）。
    consumeIgnoreEvasionCharge(ctx, unit);
    ctx.events.push({
      type: 'treasure_proc',
      unitId: unit.general.id,
      skillId: fenwu!.sourceSkillId,
      detail: `【奋武】普攻增伤 ${Math.round((causedMult - 1) * 100)}% > ${Math.round(fenwu!.threshold * 100)}% → 本次普通攻击无视规避`,
    });
  }
  if (!fenwuBypass && consumeEvasion(ctx, hit, unit.general.id)) {
    consumeAttackCharges(ctx, unit, { damageSource: 'basic', damageType: 'physical' });
    // 奉令护蜀：本次普攻已打出 → 只清**增伤层**（减伤层保留，两段独立计数）
    consumePendingBoostStacks(ctx, unit);
    return hit;
  }

  // 伏波扬砂：普攻命中后把该次伤害的**增减伤净幅度**（百分点，含兵种克制）累入【扬砂】计数器
  accumulateStacksConsume(ctx, unit, (mult - 1) * 100);

  const basicMods = collectDamageModifiers(ctx, unit, hit, true, hitCtx);
  ctx.events.push({
    type: 'attack_hit',
    sourceId: unit.general.id,
    targetId: hit.general.id,
    distance,
    damage: capped,
    breakdown,
    modifiers: basicMods,
  });
  applyDamage(ctx, hit, capped, unit, 'physical', 'basic', basicMods);
  // 普攻命中后钩子（疾风迅雷）：未被规避且命中目标存活时判定
  triggerBasicHitHooks(ctx, unit, hit);
  consumeAttackCharges(ctx, unit, { damageSource: 'basic', damageType: 'physical' });
  // 奉令护蜀：普攻打出后只清**增伤层**（攻击已消耗本次增伤；减伤层保留）
  consumePendingBoostStacks(ctx, unit);
  return hit;
}

/** 持续型急救受击触发（皇裔流离/金匮要略）：目标受到伤害后判定。
 *  每个急救状态独立判定一次：按战法级计数器当前触发率 rng 判定，成功则恢复兵力（受围困拦截），
 *  并累计战法级总生效次数——每达到 triggerUpEvery 次，触发率 +triggerUpIncrement（可叠加）。
 *  兵力已归零或已阵亡时不判定（致死一击不可救回、不可复活）。 */
export /** 妖术诅咒（密谋定蜀）：携带者试图发动追击战法时触发——结算一次妖术伤害（挂上时冻结），
 *  每次判定追击都触发、不消耗状态；诅咒致死则终止后续追击判定。 */
function triggerCurseOnPursuit(ctx: CombatContext, unit: UnitState): void {
  const curses = unit.statuses.filter((s): s is Extract<Status, { type: 'curse' }> => s.type === 'curse');
  for (const curse of curses) {
    dealDotDamage(ctx, unit, curse);
    if (!unit.alive) break;
  }
}

/** 引燃标记（火势风威）：携带者受到伤害时触发——额外引发一次燃烧伤害（挂上时冻结），
 *  随后标记移除（一次性）。 */
/**
 * 自身造成伤害后追加打击（京观垒冢，皇甫嵩「自身造成伤害时，有 70.0% 几率对目标额外发动一次攻击
 * （伤害率 200.0%）或策略攻击（伤害率 200.0%）」）：携带者每次造成伤害（实际扣兵 > 0）后按 `chance`
 * 判定（走士气修正，同 actLayer / first_aid 口径，**推定**），命中则对**同一目标**结算 `output`
 * （「或」= `random_pick` 50/50，三军夺帅先例）。追加打击自身不再回灌本钩子（`resolvingDealStrike`）。
 */
