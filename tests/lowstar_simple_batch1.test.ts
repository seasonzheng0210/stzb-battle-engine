/**
 * 缺口 G 简单层 · 第 1 批（2026-10-24）—— 锁定用例。
 *
 * 这 6 个战法**全部用现有引擎原语实现**（不需新原语），数值取自官方包内表
 * `tb_cfg_skill_detail_40000.bin`，换算：基值@80 = f13 + 0.4×f12；成长率 = f12/200。
 */
import { describe, it, expect } from 'vitest';
import { SKILL_REGISTRY } from '../src/data/skills';
import { ALL_HEROES } from '../web/heroes';
import { SKILL_MECHANISMS } from '../src/data/mechanisms';
import type { Skill, SkillOutput } from '../src/engine/types';

type Cmd = Extract<Skill, { type: 'command' }>;
type Active = Extract<Skill, { type: 'active' }>;
type Passive = Extract<Skill, { type: 'passive' }>;
type StatusOut = Extract<SkillOutput, { kind: 'inflict_status' }>;

describe('G 简单层第 1 批（6 个）', () => {
  describe('援军之策（少帝 h414）', () => {
    const s = SKILL_REGISTRY.yuanjun_zhice as Cmd;
    it('第 5 回合起每回合恢复我军群体 76%（受谋略，成长 0.7）', () => {
      expect(s.type).toBe('command');
      const rest = s.output.find(
        (o): o is StatusOut => o.kind === 'inflict_status'
          && !Array.isArray(o.status) && o.status.type === 'rest',
      );
      expect(rest?.status).toMatchObject({
        rate: 76, growthRate: 0.7, duration: 999, startRound: 5, strategyScaled: true,
      });
    });
    it('是通用战法（dismantling 非空）→ 少帝的 mainSkillId 必须留空', () => {
      // 通用战法写进 mainSkillId 会被 MAIN_SKILL_IDS 排除 → 从战法背包消失
      expect(ALL_HEROES.find((h) => h.id === 'h414')?.mainSkillId).toBe('');
    });
  });

  describe('身佑废皇（曹节 h471）', () => {
    const s = SKILL_REGISTRY.shenyou_feihuang as Cmd;
    it('友军全体受到伤害与造成伤害都降 28%（受谋略，成长 0.225），持续 2 回合', () => {
      const reduce = s.output.find(
        (o): o is StatusOut => o.kind === 'inflict_status'
          && !Array.isArray(o.status) && o.status.type === 'damage_reduce',
      );
      expect(reduce?.status).toMatchObject({
        rate: 0.28, duration: 2, strategyScaled: true, growthRate: 0.225,
        damageType: 'physical',
      });
      const boost = s.output.find(
        (o): o is StatusOut => o.kind === 'inflict_status'
          && !Array.isArray(o.status) && o.status.type === 'damage_boost',
      );
      expect(boost?.status).toMatchObject({
        rate: -0.28, duration: 2, direction: 'caused',
        strategyScaled: true, growthRate: 0.225,
      });
    });
    it('曹节 已回填 mainSkillId（专属战法）', () => {
      expect(ALL_HEROES.find((h) => h.id === 'h471')?.mainSkillId).toBe('shenyou_feihuang');
    });
  });

  describe('斩将搴旗（丁奉 h481）', () => {
    const s = SKILL_REGISTRY.zhanzhan_qianqi as Active;
    it('对敌军单体猛攻 325%，此后 1 回合无法普通攻击', () => {
      const dmg = s.output.find(
        (o): o is Extract<SkillOutput, { kind: 'physical_damage' }> => o.kind === 'physical_damage',
      );
      expect(dmg).toMatchObject({ rate: 325 });
      const noAtk = s.output.find(
        (o): o is StatusOut => o.kind === 'inflict_status'
          && !Array.isArray(o.status) && o.status.type === 'no_attack',
      );
      expect(noAtk?.status).toMatchObject({ duration: 1 });
    });
    it('丁奉 已回填 mainSkillId', () => {
      expect(ALL_HEROES.find((h) => h.id === 'h481')?.mainSkillId).toBe('zhanzhan_qianqi');
    });
  });

  describe('望族不息（蒯良＆蒯越 h499）', () => {
    const s = SKILL_REGISTRY.wangzu_bufu as Passive;
    it('自身受策略攻击伤害后 90% 几率恢复 136%（受谋略，成长 1.0）', () => {
      expect(s.type).toBe('passive');
      expect(s.onHurt).toMatchObject({
        victim: 'self', rate: 0.9, damageKind: 'strategy', applyTo: 'victim',
      });
      const heal = s.onHurt && !Array.isArray(s.onHurt)
        ? s.onHurt.output?.find((o): o is Extract<SkillOutput, { kind: 'heal' }> => o.kind === 'heal')
        : undefined;
      expect(heal).toMatchObject({ rate: 136, strategyScaled: true, growthRate: 1.0 });
    });
    it('蒯良＆蒯越 已回填 mainSkillId', () => {
      expect(ALL_HEROES.find((h) => h.id === 'h499')?.mainSkillId).toBe('wangzu_bufu');
    });
  });

  describe('奇士薄寿（戏志才 h503）', () => {
    const s = SKILL_REGISTRY.qishi_boshou as Passive;
    it('自身谋略+50、前 4 回合防御-50%、处于洞察', () => {
      const strat = s.output.find(
        (o): o is StatusOut => o.kind === 'inflict_status'
          && !Array.isArray(o.status) && o.status.type === 'strategy_buff',
      );
      expect(strat?.status).toMatchObject({ amount: 50, duration: 999 });
      const def = s.output.find(
        (o): o is StatusOut => o.kind === 'inflict_status'
          && !Array.isArray(o.status) && o.status.type === 'defense_buff',
      );
      expect(def?.status).toMatchObject({ amount: -50, percent: true, duration: 4 });
      const ins = s.output.find(
        (o): o is StatusOut => o.kind === 'inflict_status'
          && !Array.isArray(o.status) && o.status.type === 'insight',
      );
      expect(ins?.status).toMatchObject({ duration: 999 });
    });
    it('戏志才 已回填 mainSkillId', () => {
      expect(ALL_HEROES.find((h) => h.id === 'h503')?.mainSkillId).toBe('qishi_boshou');
    });
  });

  describe('固陵杀将（潘璋 h504）', () => {
    const s = SKILL_REGISTRY.guling_shajiang as Active;
    it('自身攻击伤害+42%（受攻击，成长 0.15）持续 1 回合 + 对敌军单体攻击 130%', () => {
      const boost = s.output.find(
        (o): o is StatusOut => o.kind === 'inflict_status'
          && !Array.isArray(o.status) && o.status.type === 'damage_boost',
      );
      expect(boost?.status).toMatchObject({
        rate: 0.42, duration: 1, direction: 'caused',
        attackScaled: true, growthRate: 0.15,
      });
      const dmg = s.output.find(
        (o): o is Extract<SkillOutput, { kind: 'physical_damage' }> => o.kind === 'physical_damage',
      );
      expect(dmg).toMatchObject({ rate: 130 });
    });
    it('潘璋 已回填 mainSkillId', () => {
      expect(ALL_HEROES.find((h) => h.id === 'h504')?.mainSkillId).toBe('guling_shajiang');
    });
  });

  describe('机制码挂载', () => {
    it('6 个战法都挂了官方 effect 位串', () => {
      expect(SKILL_MECHANISMS.yuanjun_zhice).toBeDefined();
      expect(SKILL_MECHANISMS.shenyou_feihuang).toBeDefined();
      expect(SKILL_MECHANISMS.zhanzhan_qianqi).toBeDefined();
      expect(SKILL_MECHANISMS.wangzu_bufu).toBeDefined();
      expect(SKILL_MECHANISMS.qishi_boshou).toBeDefined();
      expect(SKILL_MECHANISMS.guling_shajiang).toBeDefined();
    });
  });
});
