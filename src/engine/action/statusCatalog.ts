/**
 * 状态目录（P2-7）：一张表管住状态类型的**全部四维**
 * ---------------------------------------------------------------------------
 * 拆之前，这四维信息散在三个地方：
 *   ① `action/base.ts` 的 `statusName` switch —— 战报里的简短名（65 个 case，缺返回路径会 TS2366）
 *   ② `diagnosis.ts` 的 `STATUS_META`     —— 诊断覆盖率用的可读名 + 增益/减益类别
 *   ③ `action/benefit.ts` 的有益性判定表    —— 看破/索敌/驱逐的「有益」判定
 *
 * 合成一张表之后：
 *   · 类型是 `{ [T in StatusType]: … }` → **缺一个状态类型就编译不过**（双向穷尽），
 *     新增状态时不可能再「忘了写处理分支」；
 *   · ① 与 ② 的名字略有差异是**刻意的**（战报用短名、诊断用可读名），故分 name / label 两列；
 *   · 后续要加「冲突策略 / 递减分组」两维，直接往这张表里加字段即可，不必再动大 switch。
 *
 * 表内容由脚本从上述三处**逐条提取**后落盘（行为等价，不是手抄）。
 */
import type { Status, StatusType } from '../types';

/** 状态类别（与 diagnosis 的 EffectKind 同义，此处本地定义以免 action 反向依赖 diagnosis） */
export type StatusEffectKind = '增益' | '减益' | '中性';

/**
 * 冲突策略 —— `mechanisms.ts` 里 **`conflictType`**（客户端资源表静态解析）的引擎落地口径：
 *  - `state_first_wins` 状态档（包内 ct=3）：同类效果不叠加，**先施加者生效**，后施加者整段被拒
 *    （既不新增实例、也不刷新 remaining / 顺延时长）。
 *  - `value_replace`     属性替换（包内 ct=0）：新数值替换旧数值，需在专用分支里比量纲 /
 *    定方向。官方原文「数值替换，意味着**效果更高的会保留**」，故更弱 / 同等者整段不生效
 *    （不刷新时长）。落地处：DoT 比冻结跳伤、持续急救比每次恢复量、休整比 healAmount、
 *    **属性四维按幅度绝对值**（降 30% 强于降 20%，提高与降低是 101/201 两个机制码、正负相反不冲突）。
 *  - `numeric_higher`    数值档（包内 ct=2）：同号才冲突，**按幅度绝对值取较高**、持续取较长。
 *    「取绝对值」是必须的：负值在这里表示反向效果（减伤方向的负 rate / 受到恢复降低），
 *    比裸值会让「减伤 −30% vs −20%」判成 −20 更高 → 更弱的减益覆盖更强的（2026-12-13 修）。
 *  - `independent`       不参与冲突（包内 ct=1 或宝物/引擎内部原语）：各自独立共存，或同源自去重。
 *
 * 已知错位：**无**。历史上仅有属性四维（旧 `numeric_higher`）、无视规避（旧按 sourceSkillId 去重）
 * 两处与包内分组不一致，已于 2026-12-13 按官方口径对齐（→ `value_replace` / `state_first_wins`）。
 * 校验见 `tests/status_conflict_policy.test.ts`（穷尽性 + 一致性）。
 */
export type ConflictPolicy = 'state_first_wins' | 'value_replace' | 'numeric_higher' | 'independent';

/** 状态目录：每个状态类型都必须显式登记（缺键 / 多键 = 编译错误） */
export const STATUS_CATALOG: {
  [T in StatusType]: {
    /** 战报里的简短名 */
    name: string;
    /** 诊断覆盖率里的可读名 */
    label: string;
    /** 增益 / 减益 / 中性 */
    kind: StatusEffectKind;
    /** 冲突策略（见 `ConflictPolicy`） */
    conflict: ConflictPolicy;
    /** 与包内 `conflictType` 的差异 / 依据说明（无差异不填） */
    conflictNote?: string;
    /** 是否为有益状态（看破 / 索敌 / 驱逐 / 火积 的判定） */
    beneficial: (s: Extract<Status, { type: T }>) => boolean;
  };
} = {
  confusion: {
    name: '混乱',
    label: '混乱',
    kind: '减益',
    conflict: 'state_first_wins',
    conflictNote: '501 混乱（ct3）',
    beneficial: () => false,
  },
  rampage: {
    name: '暴走',
    label: '暴走',
    kind: '减益',
    conflict: 'state_first_wins',
    conflictNote: '503 暴走（ct3）',
    beneficial: () => false,
  },
  cowardice: {
    name: '怯战',
    label: '怯战',
    kind: '减益',
    conflict: 'state_first_wins',
    conflictNote: '552 怯战（ct3）',
    beneficial: () => false,
  },
  hesitation: {
    name: '犹豫',
    label: '犹豫',
    kind: '减益',
    conflict: 'state_first_wins',
    conflictNote: '502 犹豫（ct3）',
    beneficial: () => false,
  },
  evasion: {
    name: '规避',
    label: '规避（层数）',
    kind: '增益',
    conflict: 'state_first_wins',
    conflictNote: '514 规避（ct3）——入口专用分支：跨战法类型也拒',
    beneficial: () => true,
  },
  evade_chance: {
    name: '概率规避',
    label: '概率规避',
    kind: '增益',
    conflict: 'state_first_wins',
    conflictNote: '514 规避（ct3）——概率规避，同/异源均先施加者生效',
    beneficial: () => true,
  },
  hurt_control: {
    name: '受击判定',
    label: '受击判定（控制）',
    kind: '减益',
    conflict: 'independent',
    beneficial: () => false,
  },
  combo: {
    name: '连击',
    label: '连击',
    kind: '增益',
    conflict: 'state_first_wins',
    conflictNote: '544 连击（ct3）',
    beneficial: () => true,
  },
  attack_buff: {
    name: '攻击增益',
    label: '攻击属性',
    kind: '增益',
    conflict: 'value_replace',
    conflictNote:
      '101 提高 / 201 降低（ct0 属性替换）→ 官方规则二「效果更高的会保留」；冲突域为 sourceSkillType，提高(101) 与降低(201) 正负相反不冲突。2026-12-13 由「同号取较高 + 时长取较长」改为按幅度绝对值比较：更强才替换并刷新时长，更弱 / 同等整段不生效',
    beneficial: (s) => 'amount' in s && s.amount > 0,
  },
  defense_buff: {
    name: '防御增益',
    label: '防御属性',
    kind: '增益',
    conflict: 'value_replace',
    conflictNote: '102 提高 / 202 降低（ct0 属性替换，官方规则二）→ 幅度更强才替换并刷新时长，见 attack_buff 条',
    beneficial: (s) => 'amount' in s && s.amount > 0,
  },
  strategy_buff: {
    name: '谋略增益',
    label: '谋略属性',
    kind: '增益',
    conflict: 'value_replace',
    conflictNote: '103 提高 / 203 降低（ct0 属性替换，官方规则二）→ 幅度更强才替换并刷新时长，见 attack_buff 条',
    beneficial: (s) => 'amount' in s && s.amount > 0,
  },
  speed_buff: {
    name: '速度增益',
    label: '速度属性',
    kind: '增益',
    conflict: 'value_replace',
    conflictNote: '104 提高 / 204 降低（ct0 属性替换，官方规则二）→ 幅度更强才替换并刷新时长，见 attack_buff 条',
    beneficial: (s) => 'amount' in s && s.amount > 0,
  },
  damage_reduce: {
    name: '减伤',
    label: '受到伤害降低',
    kind: '增益',
    conflict: 'numeric_higher',
    beneficial: (s) => s.rate > 0,
  },
  damage_boost: {
    name: '增伤',
    label: '伤害增减',
    kind: '中性',
    conflict: 'numeric_higher',
    beneficial: (s) => {
      const dir = s.direction ?? 'taken';
      return dir === 'caused' ? s.rate > 0 : s.rate < 0;
    },
  },
  avoid_charge: {
    name: '避锐',
    label: '避锐（层数减伤）',
    kind: '增益',
    conflict: 'independent',
    beneficial: () => true,
  },
  strategy_flux: {
    name: '策略伤害浮动',
    label: '策略伤害浮动',
    kind: '中性',
    conflict: 'independent',
    beneficial: () => true,
  },
  damage_share: {
    name: '伤害分摊',
    label: '伤害分摊',
    kind: '增益',
    conflict: 'independent',
    beneficial: () => true,
  },
  heal_boost: {
    name: '恢复提升',
    label: '受到恢复提高',
    kind: '增益',
    conflict: 'numeric_higher',
    beneficial: (s) => s.rate > 0,
  },
  trigger_boost: {
    name: '发动率提升',
    label: '发动率提高',
    kind: '增益',
    conflict: 'numeric_higher',
    beneficial: () => true,
  },
  insight: {
    name: '洞察',
    label: '洞察',
    kind: '增益',
    conflict: 'independent',
    conflictNote: '511 洞察（ct3 先施加者生效）；幂等标记，共存无副作用',
    beneficial: () => true,
  },
  control_extend: {
    name: '控制延时',
    label: '控制时长增加',
    kind: '增益',
    conflict: 'independent',
    conflictNote: '宝物原语（观星/惑言/慑心）；宝物与任何来源都不冲突，且每将只佩一件 → 不会有多实例歧义',
    beneficial: () => true,
  },
  control_immune: {
    name: '免疫控制',
    label: '控制免疫',
    kind: '增益',
    conflict: 'independent',
    conflictNote: '591~594 免疫（ct3）；幂等标记，共存无副作用',
    beneficial: () => true,
  },
  no_retaliate: {
    name: '不触发反击',
    label: '不触发反击',
    kind: '增益',
    conflict: 'independent',
    conflictNote: '553 无视反击（ct3）；幂等标记，共存无副作用',
    beneficial: () => true,
  },
  hurt_stack: {
    name: '受击叠层',
    label: '受击叠层',
    kind: '中性',
    conflict: 'numeric_higher',
    beneficial: () => true,
  },
  hurt_evade_once: {
    name: '首次受击规避',
    label: '受击后规避',
    kind: '增益',
    conflict: 'independent',
    beneficial: () => true,
  },
  treasure_basic_count: {
    name: '普攻计数叠层',
    label: '普攻计数（宝物）',
    kind: '中性',
    conflict: 'independent',
    beneficial: () => true,
  },
  treasure_basic_next: {
    name: '下次策略增伤',
    label: '下次普攻强化',
    kind: '增益',
    conflict: 'independent',
    beneficial: () => true,
  },
  treasure_basic_purge: {
    name: '普攻移除增益',
    label: '普攻清除（宝物）',
    kind: '中性',
    conflict: 'independent',
    beneficial: () => true,
  },
  heal_out_boost: {
    name: '恢复效果提高',
    label: '造成恢复提高',
    kind: '增益',
    conflict: 'numeric_higher',
    beneficial: () => true,
  },
  heal_trigger_reduce: {
    name: '恢复触发减伤',
    label: '恢复触发减伤',
    kind: '增益',
    conflict: 'numeric_higher',
    beneficial: () => true,
  },
  treasure_after_main: {
    name: '主战法后增伤',
    label: '主战法后增伤',
    kind: '增益',
    conflict: 'independent',
    beneficial: () => true,
  },
  treasure_ally_active_heal: {
    name: '全体主动计数恢复',
    label: '友军主动后恢复',
    kind: '增益',
    conflict: 'independent',
    beneficial: () => true,
  },
  treasure_control_amplify: {
    name: '控制目标易伤',
    label: '受控期间增伤',
    kind: '增益',
    conflict: 'independent',
    beneficial: () => true,
  },
  dot_tick_heal: {
    name: 'DoT 跳伤恢复',
    label: 'DoT 跳伤后恢复',
    kind: '增益',
    conflict: 'independent',
    beneficial: () => true,
  },
  treasure_prepare_skip: {
    name: '第 N 次跳过准备',
    label: '跳过准备',
    kind: '增益',
    conflict: 'independent',
    beneficial: () => true,
  },
  no_attack: {
    name: '无法普通攻击',
    label: '无法普攻',
    kind: '减益',
    conflict: 'independent',
    beneficial: () => true,
  },
  heal_low_troops: {
    name: '兵力越低恢复越高',
    label: '低兵力恢复',
    kind: '增益',
    conflict: 'independent',
    beneficial: () => true,
  },
  treasure_extra_pursuit_target: {
    name: '首次追击额外目标',
    label: '追击额外目标',
    kind: '增益',
    conflict: 'independent',
    beneficial: () => true,
  },
  treasure_basic_sweep: {
    name: '首次普攻横扫',
    label: '普攻横扫',
    kind: '增益',
    conflict: 'independent',
    beneficial: () => true,
  },
  treasure_main_boost_trigger: {
    name: '主战法增伤转追击发动率',
    label: '虎啸·追击发动率',
    kind: '增益',
    conflict: 'independent',
    beneficial: () => true,
  },
  treasure_attack_hit_charge: {
    name: '攻击伤害累计触发额外攻击',
    label: '穿影·累计攻击',
    kind: '增益',
    conflict: 'independent',
    beneficial: () => true,
  },
  ignore_evasion_basic_boost: {
    name: '普攻增伤超阈值无视规避',
    label: '奋武·普攻无视规避',
    kind: '增益',
    conflict: 'independent',
    beneficial: () => true,
  },
  cowardice_immune: {
    name: '免疫怯战',
    label: '免疫怯战',
    kind: '增益',
    conflict: 'independent',
    conflictNote: '594 免疫怯战（ct3）；幂等标记，共存无副作用',
    beneficial: () => true,
  },
  siege: {
    name: '围困',
    label: '围困',
    kind: '减益',
    conflict: 'independent',
    beneficial: () => false,
  },
  no_recover: {
    name: '无法恢复兵力',
    label: '无法恢复兵力',
    kind: '减益',
    conflict: 'independent',
    conflictNote: '207 不可回复兵力（ct0）；幂等标记',
    beneficial: () => false,
  },
  sorcery: {
    name: '妖术',
    label: '妖术',
    kind: '减益',
    conflict: 'value_replace',
    conflictNote: '306 妖术（ct0）',
    beneficial: () => false,
  },
  burning: {
    name: '燃烧',
    label: '燃烧',
    kind: '减益',
    conflict: 'value_replace',
    conflictNote: '305 燃烧（ct0）',
    beneficial: () => false,
  },
  panic: {
    name: '恐慌',
    label: '恐慌',
    kind: '减益',
    conflict: 'value_replace',
    conflictNote: '304 恐慌（ct0）',
    beneficial: () => false,
  },
  unrest: {
    name: '动摇',
    label: '动摇',
    kind: '减益',
    conflict: 'value_replace',
    conflictNote: '303 动摇（ct0）',
    beneficial: () => false,
  },
  curse: {
    name: '妖术诅咒',
    label: '妖术诅咒',
    kind: '减益',
    conflict: 'value_replace',
    conflictNote: '密谋定蜀妖术诅咒，走 DoT 数值替换分支',
    beneficial: () => false,
  },
  ignite: {
    name: '引燃',
    label: '引燃',
    kind: '减益',
    conflict: 'value_replace',
    conflictNote: '307 火攻（ct1 不冲突）；引燃标记随 DoT 数值替换分支处理',
    beneficial: () => false,
  },
  split: {
    name: '分兵',
    label: '分兵',
    kind: '增益',
    conflict: 'state_first_wins',
    conflictNote: '545 分兵（ct3）',
    beneficial: () => true,
  },
  jump_prep: {
    name: '跳过准备',
    label: '跳过准备（状态）',
    kind: '增益',
    conflict: 'independent',
    conflictNote: '跳过准备阶段标记；同源重复施加幂等',
    beneficial: () => true,
  },
  taunt: {
    name: '挑衅',
    label: '挑衅',
    kind: '减益',
    conflict: 'state_first_wins',
    conflictNote: '505 挑衅（ct3）——2026-12-13 由「取较高」改为先施加者生效',
    beneficial: () => false,
  },
  counter: {
    name: '反击',
    label: '反击',
    kind: '增益',
    conflict: 'state_first_wins',
    conflictNote: '551 反击（ct3）',
    beneficial: () => true,
  },
  cover: {
    name: '援護',
    label: '援护',
    kind: '增益',
    conflict: 'state_first_wins',
    conflictNote: '504 援护（ct3）——2026-12-13 由「取较高」改为先施加者生效（旧实现会静默丢失后施加者的 protectId）',
    beneficial: () => true,
  },
  first_aid: {
    name: '持续型急救',
    label: '持续型急救',
    kind: '增益',
    conflict: 'value_replace',
    conflictNote: '401 急救（ct0 属性替换）——专用分支按每次恢复量替换',
    beneficial: () => true,
  },
  rest: {
    name: '休整',
    label: '休整',
    kind: '增益',
    conflict: 'value_replace',
    conflictNote: '402 休整（ct0 属性替换）——专用分支按每次恢复量替换',
    beneficial: () => true,
  },
  morale_boost: {
    name: '士气提高',
    label: '士气',
    kind: '中性',
    conflict: 'independent',
    conflictNote: '113/114 士气（ct1 不冲突）',
    beneficial: (s) => 'amount' in s && s.amount > 0,
  },
  ignore_def: {
    name: '无视防御',
    label: '无视防御',
    kind: '增益',
    conflict: 'numeric_higher',
    conflictNote: '161 无视敌方属性（ct0 替换）；引擎取较高',
    beneficial: () => true,
  },
  basic_ignore_def: {
    name: '藏锋',
    label: '无视防御（普攻）',
    kind: '增益',
    conflict: 'independent',
    conflictNote:
      '宝物锻造词条「藏锋」，宝物体系 → 施加方整段豁免冲突判定（每将只佩一件宝物，无双实例歧义）；'
      + '一次性：同一回合只对首次普攻生效，靠 `usedRound` 记账、不消耗状态本身（效果每回合可按条件复现）',
    beneficial: () => true,
  },
  range_buff: {
    name: '攻击距离',
    label: '攻击距离',
    kind: '中性',
    conflict: 'numeric_higher',
    conflictNote: '106 攻击距离提高（ct0 替换）；引擎取较高',
    beneficial: () => true,
  },
  skill_range_buff: {
    name: '战法距离',
    label: '战法距离',
    kind: '中性',
    conflict: 'numeric_higher',
    conflictNote: '106 攻击距离提高（ct0 替换）；引擎取较高',
    beneficial: () => true,
  },
  priority: {
    name: '先手',
    label: '先手',
    kind: '增益',
    conflict: 'state_first_wins',
    conflictNote: '561 先手（ct3）——2026-12-13 由「取较高」改为先施加者生效（旧实现让后施加者的时长顶掉先施加者）',
    beneficial: () => true,
  },
  repeat_strategy: {
    name: '未雨绸缪',
    label: '未雨绸缪',
    kind: '增益',
    conflict: 'independent',
    beneficial: () => true,
  },
  retaliate: {
    name: '受击追加攻击',
    label: '受击追加攻击',
    kind: '增益',
    conflict: 'independent',
    conflictNote: '专用分支：同战法刷新剩余次数，不同战法各自共存',
    beneficial: () => true,
  },
  pending_stacks: {
    name: '叠层待发',
    label: '叠层待发',
    kind: '增益',
    conflict: 'independent',
    beneficial: () => true,
  },
  ignore_evasion: {
    name: '无视规避',
    label: '无视规避',
    kind: '增益',
    conflict: 'state_first_wins',
    conflictNote:
      '515 无视规避（ct3 = 不叠加 · 先施加者生效）；冲突域为 sourceSkillType，故 势无虚动(被动) / 缚父临危·举抑臧否(主动) / 计险远近(指挥) **跨大类共存**（官方「同类战法」= 同为四大类之一），同大类则后施加者被拒；宝物「识破」属宝物体系，施加与判冲突双向豁免',
    beneficial: () => true,
  },
  control_spread: {
    name: '控制效果 +1 目标',
    label: '控制扩散',
    kind: '增益',
    conflict: 'independent',
    beneficial: () => true,
  },
};

/**
 * 状态档（包内 `conflictType 3`）类型集合 —— **由 `STATUS_CATALOG.conflict` 派生**。
 *
 * 这是「同类型不同战法 → 先施加者生效、后施加者被拒」的唯一事实源：
 * `inflictStatusCore` 的 `sameType` 分支直接读它，**不要在别处再手写类型清单**
 * （旧实现在 `core.ts` 里手写了 8 个类型，援护 / 先手 / 挑衅因为漏登记而落到
 * 「数值取较高 NaN + 顺延时长」兜底，等于后施加者部分生效 —— 2026-12-13 修）。
 */
export const STATE_FIRST_WINS_TYPES: readonly StatusType[] = (
  Object.keys(STATUS_CATALOG) as StatusType[]
).filter((t) => STATUS_CATALOG[t].conflict === 'state_first_wins');

/** 是否状态档（包内 ct=3）：同类效果不叠加、先施加者生效 */
export function isStateFirstWins(type: StatusType): boolean {
  return STATUS_CATALOG[type].conflict === 'state_first_wins';
}
