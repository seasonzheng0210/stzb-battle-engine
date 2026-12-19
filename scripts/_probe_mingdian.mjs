/**
 * 酩酊不休（妺喜 h374 · 五星）—— 五星主战法补全第三批（缺口 E）。
 *
 * 官方文案：使敌军单体受到的伤害提升30.0%（受谋略属性影响），持续2回合，
 *   同时该目标**下次行动时**，受到一次猛烈的策略攻击（伤害率240.0%，受谋略属性影响）。
 *
 * 数值来源（官方包内表 `tb_cfg_skill_detail_40000.bin`，skill_id=200936，
 *   effect=`302;521;523`）：
 *   - detail 01（521 受到伤害提高）intel=40 const=14
 *     → base80 = 14 + 0.4×40 = **30** ✅（文案「伤害提升30.0%」）
 *     → growth = 40/200 = **0.2**
 *   - detail 02（523 同上，另一条同参行）→ 同上
 *   - detail 03（302 策略伤害）intel=500 const=40
 *     → base80 = 40 + 0.4×500 = **240** ✅（文案「伤害率240.0%」）
 *     → growth = 500/200 = **2.5**
 *
 * 引擎配套：**无新增原语** —— `kind: 'schedule_strike'` 正是「在目标**下一次行动前**
 * 由原施法者结算」的既有输出（道行险阻「同时在目标下一次行动前对其发动一次策略攻击
 * 和一次攻击」用的就是它）。官方说「下次行动时」，引擎口径是「下次行动**开始前**」——
 * 同一时点，伤害在目标行动前打出。
 */
export default function build() {
  return {
    id: 'mingdian_buxiu',
    name: '酩酊不休',
    type: 'active',
    prepare: false,
    range: 5,
    triggerRate: 1,
    targetMode: 'random_single',
    targetSide: 'enemy',
    tags: ['damage_boost', 'damage'],
    output: [
      // ① 该目标受到的伤害提升 30%（受谋略，成长 0.2/点），持续 2 回合
      {
        kind: 'inflict_status',
        status: {
          type: 'damage_boost',
          rate: 0.3,
          duration: 2,
          direction: 'taken',
          strategyScaled: true,
          growthRate: 0.2,
        },
      },
      // ② 该目标下次行动开始前，受到一次猛烈的策略攻击（伤害率 240%，受谋略，成长 2.5/点）
      {
        kind: 'schedule_strike',
        output: [
          { kind: 'strategy_damage', rate: 240, strategyScaled: true, growthRate: 2.5 },
        ],
      },
    ],
  };
}
