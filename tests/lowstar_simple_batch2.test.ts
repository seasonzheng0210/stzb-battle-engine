/**
 * 缺口 G 简单层 · 第 2 批（2026-10-24）—— 锁定用例。
 *
 * 7 个战法全部用现有引擎原语实现，数值取自官方包内表
 * `tb_cfg_skill_detail_40000.bin`，换算：基值@80 = f13 + 0.4×f12；成长率 = f12/200。
 */
import { describe, it, expect } from 'vitest';
import { SKILL_REGISTRY } from '../src/data/skills';
import { ALL_HEROES } from '../web/heroes';
import { SKILL_MECHANISMS } from '../src/data/mechanisms';
import type { Skill, SkillOutput } from '../src/engine/types';

type Active = Extract<Skill, { type: 'active' }>;
type StatusOut = Extract<SkillOutput, { kind: 'inflict_status' }>;

describe('G 简单层第 2 批（7 个）', () => {
  describe('花中秀（花鬘 h520）', () => {
    const s = SKILL_REGISTRY.huazhong_xiu as Active;
    it('对敌军单体攻击 255% + 攻击/谋略降 45%（受攻击），持续 2 回合', () => {
      const dmg = s.output.find(
        (o): o is Extract<SkillOutput, { kind: 'physical_damage' }> => o.kind === 'physical_damage',
      );
      expect(dmg).toMatchObject({ rate: 255 });
      for (const t of ['attack_buff', 'strategy_buff'] as const) {
        const st = s.output.find(
          (o): o is StatusOut => o.kind === 'inflict_status'
            && !Array.isArray(o.status) && o.status.type === t,
        );
        expect(st?.status).toMatchObject({
          amount: -45, percent: true, duration: 2, attackScaled: true, growthRate: 0.25,
        });
      }
    });
    it('花鬘 已回填 mainSkillId', () => {
      expect(ALL_HEROES.find((h) => h.id === 'h520')?.mainSkillId).toBe('huazhong_xiu');
    });
  });

  describe('龙骧虎步（何进 h570）', () => {
    const s = SKILL_REGISTRY.longxiang_hubu as Active;
    it('准备 1 回合 + 对敌军群体猛击 200% + 自身攻防+20 持续 2 回合', () => {
      expect(s.prepare).toBe(true);
      const dmg = s.output.find(
        (o): o is Extract<SkillOutput, { kind: 'physical_damage' }> => o.kind === 'physical_damage',
      );
      expect(dmg).toMatchObject({ rate: 200 });
      for (const t of ['attack_buff', 'defense_buff'] as const) {
        const st = s.output.find(
          (o): o is StatusOut => o.kind === 'inflict_status'
            && !Array.isArray(o.status) && o.status.type === t,
        );
        expect(st?.status).toMatchObject({ amount: 20, duration: 2 });
      }
    });
    it('何进 已回填 mainSkillId', () => {
      expect(ALL_HEROES.find((h) => h.id === 'h570')?.mainSkillId).toBe('longxiang_hubu');
    });
  });

  describe('叛羌急袭（俄何烧戈 h637）', () => {
    const s = SKILL_REGISTRY.panqiang_jixi as Active;
    it('对敌军群体攻击 225% + 下一回合自身犹豫（duration 2 = 覆盖下个行动回合）', () => {
      const dmg = s.output.find(
        (o): o is Extract<SkillOutput, { kind: 'physical_damage' }> => o.kind === 'physical_damage',
      );
      expect(dmg).toMatchObject({ rate: 225 });
      const hes = s.output.find(
        (o): o is StatusOut => o.kind === 'inflict_status'
          && !Array.isArray(o.status) && o.status.type === 'hesitation',
      );
      expect(hes?.status).toMatchObject({ duration: 2 });
      expect(hes?.target).toBe('self');
    });
    it('俄何烧戈 已回填 mainSkillId', () => {
      expect(ALL_HEROES.find((h) => h.id === 'h637')?.mainSkillId).toBe('panqiang_jixi');
    });
  });

  describe('疫箭拦江（朵思大王 h640）', () => {
    const s = SKILL_REGISTRY.yijian_lanjiang as Active;
    it('准备 1 回合 + 敌军群体动摇 130% + 恐慌 130%（受谋略，成长 0.875）持续 2 回合', () => {
      expect(s.prepare).toBe(true);
      const unrest = s.output.find(
        (o): o is StatusOut => o.kind === 'inflict_status'
          && !Array.isArray(o.status) && o.status.type === 'unrest',
      );
      expect(unrest?.status).toMatchObject({ duration: 2, rate: 130 });
      const panic = s.output.find(
        (o): o is StatusOut => o.kind === 'inflict_status'
          && !Array.isArray(o.status) && o.status.type === 'panic',
      );
      expect(panic?.status).toMatchObject({ duration: 2, rate: 130, growthRate: 0.875 });
    });
    it('朵思大王 已回填 mainSkillId', () => {
      expect(ALL_HEROES.find((h) => h.id === 'h640')?.mainSkillId).toBe('yijian_lanjiang');
    });
  });

  describe('月偃蛮平（关索 h642）', () => {
    const s = SKILL_REGISTRY.yueyan_manping as Active;
    it('对敌军单体攻击 190% + 犹豫 2 回合', () => {
      const dmg = s.output.find(
        (o): o is Extract<SkillOutput, { kind: 'physical_damage' }> => o.kind === 'physical_damage',
      );
      expect(dmg).toMatchObject({ rate: 190 });
      const hes = s.output.find(
        (o): o is StatusOut => o.kind === 'inflict_status'
          && !Array.isArray(o.status) && o.status.type === 'hesitation',
      );
      expect(hes?.status).toMatchObject({ duration: 2 });
    });
    it('关索 已回填 mainSkillId', () => {
      expect(ALL_HEROES.find((h) => h.id === 'h642')?.mainSkillId).toBe('yueyan_manping');
    });
  });

  describe('勇而无算（文钦 h643）', () => {
    const s = SKILL_REGISTRY.yonger_wusuan as Active;
    it('对敌军群体攻击 200% + 自身受策略伤害提高 50% 持续 1 回合', () => {
      const dmg = s.output.find(
        (o): o is Extract<SkillOutput, { kind: 'physical_damage' }> => o.kind === 'physical_damage',
      );
      expect(dmg).toMatchObject({ rate: 200 });
      const boost = s.output.find(
        (o): o is StatusOut => o.kind === 'inflict_status'
          && !Array.isArray(o.status) && o.status.type === 'damage_boost',
      );
      expect(boost?.status).toMatchObject({
        rate: 0.5, duration: 1, direction: 'taken', damageType: 'strategy',
      });
    });
    it('文钦 已回填 mainSkillId', () => {
      expect(ALL_HEROES.find((h) => h.id === 'h643')?.mainSkillId).toBe('yonger_wusuan');
    });
  });

  describe('赈穷救急（张邈 h694）', () => {
    const s = SKILL_REGISTRY.zhengqiong_jiuji as Active;
    it('恢复友军单体 160%（受谋略，成长 1.25）+ 其下次攻击伤害提高 20%', () => {
      const heal = s.output.find(
        (o): o is Extract<SkillOutput, { kind: 'heal' }> => o.kind === 'heal',
      );
      expect(heal).toMatchObject({
        rate: 160, strategyScaled: true, growthRate: 1.25,
        targetSide: 'ally', targetMode: 'random_single', excludeSelf: true,
      });
      // 恢复与增伤作用于**同一目标** → attachStatus
      expect(heal && 'attachStatus' in heal ? heal.attachStatus : undefined).toMatchObject({
        type: 'damage_boost', rate: 0.2, direction: 'caused', charges: 1,
      });
    });
    it('张邈 已回填 mainSkillId', () => {
      expect(ALL_HEROES.find((h) => h.id === 'h694')?.mainSkillId).toBe('zhengqiong_jiuji');
    });
  });

  describe('机制码挂载', () => {
    it('7 个战法都挂了官方 effect 位串', () => {
      for (const id of [
        'huazhong_xiu', 'longxiang_hubu', 'panqiang_jixi', 'yijian_lanjiang',
        'yueyan_manping', 'yonger_wusuan', 'zhengqiong_jiuji',
      ]) {
        expect(SKILL_MECHANISMS[id], id).toBeDefined();
      }
    });
  });
});
