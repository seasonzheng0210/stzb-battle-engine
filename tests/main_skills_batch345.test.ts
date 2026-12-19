/**
 * 五星主战法补全第三/四/五批 —— 锁定用例（2026-10-24）。
 * 覆盖：酩酊不休（妺喜 h374）/ 中郎尽瘁（SP卢植 h102004）/ 绮阁飘香（西施 h690）。
 *
 * 数值均取自官方包内表 `tb_cfg_skill_detail_40000.bin`，换算公式
 * （已在多个已实现战法上逐条验算通过）：
 *   基值@80 = f13 + 0.4×f12 ；成长率 = f12/200
 * 「大幅度 / 极大量」= 极大值 9999（仓库口径，先例 十面埋伏 的 -99.99）。
 */
import { describe, it, expect } from 'vitest';
import { SKILL_REGISTRY } from '../src/data/skills';
import { ALL_HEROES, HEROES, isMainSkill } from '../web/heroes';
import { SKILL_MECHANISMS } from '../src/data/mechanisms';
import type { Skill, SkillOutput } from '../src/engine/types';

type Active = Extract<Skill, { type: 'active' }>;
type Cmd = Extract<Skill, { type: 'command' }>;
type StatusOut = Extract<SkillOutput, { kind: 'inflict_status' }>;

describe('五星主战法 · 酩酊不休（妺喜 h374）', () => {
  const s = SKILL_REGISTRY.mingdian_buxiu as Active;

  it('注册表存在且是主动战法', () => {
    expect(s).toBeDefined();
    expect(s.name).toBe('酩酊不休');
    expect(s.type).toBe('active');
  });

  it('该目标受到的伤害提升 30%（受谋略，成长 0.2/点），持续 2 回合', () => {
    const boost = s.output.find(
      (o): o is StatusOut => o.kind === 'inflict_status'
        && !Array.isArray(o.status) && o.status.type === 'damage_boost',
    );
    expect(boost?.status).toMatchObject({
      rate: 0.3,
      duration: 2,
      direction: 'taken',
      strategyScaled: true,
      growthRate: 0.2,
    });
  });

  it('下次行动前受到一次策略攻击 240%（受谋略，成长 2.5/点）', () => {
    const sched = s.output.find(
      (o): o is Extract<SkillOutput, { kind: 'schedule_strike' }> => o.kind === 'schedule_strike',
    );
    expect(sched).toBeDefined();
    const dmg = sched?.output.find(
      (o): o is Extract<SkillOutput, { kind: 'strategy_damage' }> => o.kind === 'strategy_damage',
    );
    expect(dmg).toMatchObject({ rate: 240, strategyScaled: true, growthRate: 2.5 });
  });

  it('机制码挂载（官方 effect 302;521;523）', () => {
    expect(SKILL_MECHANISMS.mingdian_buxiu).toEqual({ 302: 1, 521: 1, 523: 1 });
  });

  it('妺喜 已回填 mainSkillId 并进入配将池', () => {
    expect(ALL_HEROES.find((h) => h.id === 'h374')?.mainSkillId).toBe('mingdian_buxiu');
    expect(HEROES.some((h) => h.id === 'h374')).toBe(true);
    expect(isMainSkill('mingdian_buxiu')).toBe(true);
  });
});

describe('五星主战法 · 中郎尽瘁（SP卢植 h102004）', () => {
  const s = SKILL_REGISTRY.zhonglang_jincui as Active;

  it('注册表存在且是主动战法', () => {
    expect(s).toBeDefined();
    expect(s.name).toBe('中郎尽瘁');
    expect(s.type).toBe('active');
  });

  it('自身攻击伤害大幅降低（极大值 −99.99%）', () => {
    const boost = s.output.find(
      (o): o is StatusOut => o.kind === 'inflict_status'
        && !Array.isArray(o.status) && o.status.type === 'damage_boost',
    );
    expect(boost?.status).toMatchObject({
      rate: -99.99,
      direction: 'caused',
      duration: 999,
    });
  });

  it('受到主动、追击战法的伤害降低 46%（受防御，成长 0.325/点）', () => {
    const reduce = s.output.find(
      (o): o is StatusOut => o.kind === 'inflict_status'
        && !Array.isArray(o.status) && o.status.type === 'damage_reduce',
    );
    expect(reduce?.status).toMatchObject({
      rate: 0.46,
      defenseScaled: true,
      growthRate: 0.325,
      skillTypes: ['active', 'pursuit'],
    });
  });

  it('援护友军全体（cover 缺省 = 全体）', () => {
    const cover = s.output.find(
      (o): o is StatusOut => o.kind === 'inflict_status'
        && !Array.isArray(o.status) && o.status.type === 'cover',
    );
    expect(cover?.status).toMatchObject({ duration: 999 });
  });

  it('士气高昂时进入休整（恢复率 152%，受防御，成长 0.9/点）持续 2 回合', () => {
    const branch = s.output.find(
      (o): o is Extract<SkillOutput, { kind: 'morale_branch' }> => o.kind === 'morale_branch',
    );
    expect(branch).toBeDefined();
    expect(branch?.by).toBe('caster');
    expect(branch?.threshold).toBe(100);
    const rest = branch?.high.find(
      (o): o is StatusOut => o.kind === 'inflict_status'
        && !Array.isArray(o.status) && o.status.type === 'rest',
    );
    expect(rest?.status).toMatchObject({
      rate: 152, growthRate: 0.9, duration: 2, defenseScaled: true,
    });
  });

  it('机制码挂载（官方 effect 352;355;402;504;532）', () => {
    expect(SKILL_MECHANISMS.zhonglang_jincui).toEqual({
      352: 1, 355: 1, 402: 1, 504: 1, 532: 1,
    });
  });

  it('SP卢植 已回填 mainSkillId 并进入配将池', () => {
    expect(ALL_HEROES.find((h) => h.id === 'h102004')?.mainSkillId).toBe('zhonglang_jincui');
    expect(HEROES.some((h) => h.id === 'h102004')).toBe(true);
    expect(isMainSkill('zhonglang_jincui')).toBe(true);
  });
});

describe('五星主战法 · 绮阁飘香（西施 h690）', () => {
  const s = SKILL_REGISTRY.qige_piaoxiang as Cmd;

  it('注册表存在且是一类指挥（官方 type=指挥）', () => {
    expect(s).toBeDefined();
    expect(s.name).toBe('绮阁飘香');
    expect(s.type).toBe('command');
    expect(s.phase).toBe('prep');
    expect(s.range).toBe(4);      // 官方 distance=4
  });

  it('每回合结算（roundRepeat）', () => {
    expect(s.roundRepeat).toBeDefined();
    expect(s.roundRepeat?.rate).toBe(1);
  });

  it('代价：自身承受 80% 策略伤害', () => {
    const self = s.output.find(
      (o): o is Extract<SkillOutput, { kind: 'strategy_damage' }> =>
        o.kind === 'strategy_damage' && o.target === 'self',
    );
    expect(self).toMatchObject({ rate: 80 });
  });

  it('敌军当前兵力最高单体：攻击/谋略/防御各降 6%（受谋略，成长 12.5/点），可叠加', () => {
    const pick = s.output.filter(
      (o): o is StatusOut => o.kind === 'inflict_status'
        && !Array.isArray(o.status)
        && (o.status.type === 'attack_buff' || o.status.type === 'strategy_buff'
          || o.status.type === 'defense_buff'),
    );
    expect(pick.length).toBe(3);
    for (const p of pick) {
      expect(p.targetPick).toBe('highest_troops_enemy');
      expect(p.status).toMatchObject({
        amount: -6,
        percent: true,
        duration: 999,
        strategyScaled: true,
        growthRate: 12.5,
        stack: true,
      });
    }
  });

  it('当该武将谋略低于自身时 → 其下一次造成的伤害大幅降低（极大值，charges=1）', () => {
    const cond = s.output.find(
      (o): o is StatusOut => o.kind === 'inflict_status'
        && !Array.isArray(o.status) && o.status.type === 'damage_boost',
    );
    expect(cond?.requireTargetStrategyBelowSelf).toBe(true);
    expect(cond?.status).toMatchObject({
      rate: -99.99,
      direction: 'caused',
      charges: 1,
    });
  });

  it('机制码挂载（官方 effect 201;202;203;302;532;534）', () => {
    expect(SKILL_MECHANISMS.qige_piaoxiang).toEqual({
      201: 1, 202: 1, 203: 1, 302: 1, 532: 1, 534: 1,
    });
  });

  it('西施 已回填 mainSkillId 并进入配将池', () => {
    expect(ALL_HEROES.find((h) => h.id === 'h690')?.mainSkillId).toBe('qige_piaoxiang');
    expect(HEROES.some((h) => h.id === 'h690')).toBe(true);
    expect(isMainSkill('qige_piaoxiang')).toBe(true);
  });
});
