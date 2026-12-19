/**
 * 五星主战法补全 · 幽兰洛神（SP甄洛 h102005）—— 锁定用例（2026-10-24）。
 *
 * 缺口 E：`web/data/heroes.json` 里 5 个五星武将的主战法未实现，
 * 配将池因此少 5 张卡（`HEROES` 只出五星 → 主战法没实现的五星进不了池）。
 * 本批先补**幽兰洛神**（SP甄洛 · 五星 · 群 · 弓）。
 *
 * 官方文案：恢复友军单体一定兵力（恢复率105.0%，受谋略属性影响），
 *   并使其受到普通攻击的伤害降低33.0%（受谋略属性影响）
 *
 * 数值来源（官方包内表 `tb_cfg_skill_detail_40000.bin`，skill_id=200708，effect=`351;401`）：
 *   - detail 01（401 急救恢复）：intel=225 const=15
 *     → base80 = 15 + 0.4×225 = 105 ✅（文案「恢复率105.0%」）
 *     → growth = 225/200 = 1.125
 *   - detail 02（351 普攻减伤）：intel=45 const=15
 *     → base80 = 15 + 0.4×45 = 33 ✅（文案「伤害降低33.0%」）
 *     → growth = 45/200 = 0.225
 *
 * 换算公式（与包内表 `intel_param`/`constant_param` 逐条验算通过）：
 *   基值@80 = f13 + 0.4×f12 ；成长率 = f12/200
 */
import { describe, it, expect } from 'vitest';
import { SKILL_REGISTRY } from '../src/data/skills';
import type { Skill, SkillOutput } from '../src/engine/types';

type Active = Extract<Skill, { type: 'active' }>;
type HealOut = Extract<SkillOutput, { kind: 'heal' }>;
import { ALL_HEROES, HEROES, isMainSkill } from '../web/heroes';
import { SKILL_MECHANISMS } from '../src/data/mechanisms';

describe('五星主战法 · 幽兰洛神（SP甄洛 h102005）', () => {
  const s = SKILL_REGISTRY.youlan_luoshen as Active;

  it('注册表存在且是主动战法', () => {
    expect(s).toBeDefined();
    expect(s.name).toBe('幽兰洛神');
    expect(s.type).toBe('active');
    expect(s.prepare).toBe(false);
  });

  it('恢复友军单体 105%（受谋略，成长 1.125/点）', () => {
    const heal = s.output.find((o): o is HealOut => o.kind === 'heal');
    expect(heal).toMatchObject({
      rate: 105,
      strategyScaled: true,
      growthRate: 1.125,
      targetSide: 'ally',
      targetMode: 'random_single',
    });
  });

  it('「并使其…」用 attachStatus —— 必须是**同一目标**', () => {
    // 官方语义是「恢复友军单体…并使其受到普通攻击的伤害降低」——
    // 拆成两段会各自重选（第二段可能减伤到没被恢复的另一个友军身上）。
    // 引擎的 `heal.attachStatus` 正是「恢复的同时对**同一目标**追加状态」。
    const heal = s.output.find((o) => o.kind === 'heal');
    expect(heal && 'attachStatus' in heal ? heal.attachStatus : undefined).toMatchObject({
      type: 'damage_reduce',
      rate: 0.33,
      strategyScaled: true,
      growthRate: 0.225,
      damageSource: 'basic',   // 只吃普通攻击
    });
  });

  it('机制码挂载（官方 effect 351;401）', () => {
    expect(SKILL_MECHANISMS.youlan_luoshen).toEqual({ 351: 1, 401: 1 });
  });

  it('SP甄洛 已回填 mainSkillId 并进入配将池', () => {
    const hero = ALL_HEROES.find((h) => h.id === 'h102005');
    expect(hero?.mainSkillId).toBe('youlan_luoshen');
    // 五星 + 主战法已实现 + 未下架 → 进配将池
    expect(HEROES.some((h) => h.id === 'h102005')).toBe(true);
  });

  it('是专属主战法（不进可学习池）', () => {
    expect(isMainSkill('youlan_luoshen')).toBe(true);
  });
});
