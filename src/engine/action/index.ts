/**
 * `engine/action` 目录入口（P0-2 拆分后的兼容层）
 * ---------------------------------------------------------------------------
 * `action.ts` 11,750 行按依赖层级拆成本目录 6 个文件：
 *   base → status → modifiers → flow → core → hooks（箭头 = import 方向）
 * 本文件只做**显式具名 re-export**，导出面与拆分前**逐名字一致** ——
 * 外部所有 `from '../engine/action'` 的 import 点零改动。
 */
/**
 * ⚠️ **类型必须用 `export type` 单独导出**（TS 3.8+）：
 * `export { CombatContext } from './base'` 里，esbuild 在单文件转换时**不知道**
 * `CombatContext` 是 interface 还是 const，只能保守地保留成运行时导入；
 * 而 `./base` 编译后根本没有这个导出（interface 被擦掉）→ 运行时
 * `SyntaxError: does not provide an export named 'CombatContext'` → **整页白屏**。
 * tsc 知道它是类型所以**不报错**（tsc 0 错误但页面打不开，就是这么来的）。
 * 纯值（函数 / 常量）用普通 `export { … }`。
 */
export type {
  BasicHitProcEffect,
  CombatContext,
  DamageHitContext,
  FirstAidCounter,
  LockedCommand,
  StackBuffEffect,
} from './base';
export {
  avoidChargeRateOf,
  casterTreasureKind,
  damageClassKey,
  effectiveMorale,
  elephantImmuneToCommand,
  getStatus,
  hasStatus,
  isBeneficialStatus,
  removeDebuffs,
  teamAttackRangesDistinct,
  teamFactionsDistinct,
  teamFactionsSame,
  teamGendersMatch,
  teamPassesTroopFilter,
  teamTroopsDistinct,
  teamTroopsSame,
  troopRatioMatches,
  updateTreasureOnHurt,
  updateTreasureOnAttackHit,
} from './base';
export {
  consumeEvasion,
  consumeIgnoreEvasionCharge,
  decayWoundedPool,
  effectiveStat,
  hasRequiredSelfStatus,
  markFirstHitReduceUsed,
  outputConditionMatches,
  pickExtraControlTarget,
  removeBeneficialStatuses,
  statusMatchesHit,
  tickStatuses,
} from './status';
export {
  triggerAllyActStacks,
} from './modifiers';
export {
  sumReduce,
} from './flow';
export {
  applyDamage,
  applyTreasureAfterActive,
  dealDotDamage,
  inflictStatus,
  recoverTroops,
  triggerActHooks,
  triggerAfterEnemyActWatch,
  triggerAllyRecastCommands,
  triggerOnAttrChange,
  triggerPassiveAfterAct,
  triggerPassiveAfterActive,
} from './core';
export {
  actUnit,
  applyTreasureBasicHit,
  grantSecondaryTroopStatuses,
  tickRoundStartStatuses,
  triggerActiveSkill,
  triggerAllyActCommands,
  triggerAllyBeforeActiveCommands,
  triggerBeforeActiveCommands,
  triggerCommandSkills,
  triggerCurseOnPursuit,
  triggerDelayedOutputs,
  triggerImperialDecrees,
  triggerLastActStrike,
  triggerPassiveSkills,
  triggerPendingRoundOutputs,
  triggerPostDelayedRoundStartCommands,
  triggerPreparedEffectOnAct,
  triggerRangeDecayPassives,
  triggerRoundCommandOnAct,
  triggerRoundEndChanceOutputs,
  triggerRoundEndCommands,
  triggerRoundStartChance,
  // 宝物「虎啸」/「穿影」/「奋武」（11/4 甘肃联动三阶特技）
  triggerTreasureActStart,
  treasureMainBoostTotal,
  fenwuStatusOf,
  fenwuBypass,
} from './hooks';
// P2-7 状态目录：状态名 / 诊断可读名 / 增益减益类别 / 有益性判定 / **冲突策略**，五维同表
export {
  STATUS_CATALOG,
  STATE_FIRST_WINS_TYPES,
  isStateFirstWins,
} from './statusCatalog';
