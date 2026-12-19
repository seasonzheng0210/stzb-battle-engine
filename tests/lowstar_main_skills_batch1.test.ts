/**
 * 低星主战法补全 —— 首批 3 个的锁定用例（2026-10-24）。
 *
 * 背景：`web/data/heroes.json` 里 152 个低星武将的 `mainSkillId` 留空，
 * 原因是主战法名对不上已实现战法。本批先补 3 个做**可行性验证**，
 * 本文件锁住它们的**数值与机制**，防回归。
 *
 * 数值来源（官方包内表 `tb_cfg_skill_detail_40000.bin`，
 *   导出见 `stzb_capture/skill_detail_full.csv`）：
 *
 * | 战法 | skill_id | 官方 effect | 包内表数值 | 官方文案 |
 * |---|---|---|---|---|
 * | 北疆白马 | 200703 | `101;104` | detail 01 `constant_param=3600`（攻+36）、02 `constant_param=5000`（速+50） | 战斗开始后前3回合，使我军全体骑兵攻击属性提高36.0，速度属性提高50.0 |
 * | 乱离中宫 | 200604 | `101;100000513` | detail 02 `base_at_80=2700`、`growth_rate=15.0` | 移除友军全体的有害效果，并使其攻击属性提高27.0（受谋略属性影响），持续2回合 |
 * | 斫方善辞 | 200780 | `401;100000513` | detail 02 `base_at_80=105.0`、`growth_rate=1.0` | 移除我军群体的有害效果，并立即恢复其一定兵力（恢复率105.0%，受谋略属性影响） |
 *
 * 换算口径（与 `src/data/skills.ts` 既有实现对齐）：
 *   - 属性点值 = 包内表 `base_at_80` ÷ 100（北疆白马 3600 → 36）
 *   - `growthRate` = 包内表 `growth_rate` ÷ 1000（乱离中宫 15.0 → 0.015）
 *
 * ⚠️ 已知未实现段（不是 bug，是引擎能力缺口，见
 *    `docs/低星主战法补全-2026-10-24.md` §四）：
 *   乱离中宫 / 斫方善辞 的「移除（我军）有害效果」——
 *   引擎的 `remove_debuffs` 只作用于自身 pool，不支持群体净化。
 */
import { describe, it, expect } from 'vitest';
import { SKILL_REGISTRY } from '../src/data/skills';
import type { Skill, SkillOutput } from '../src/engine/types';

/** 指挥类战法（收窄联合类型，便于访问 phase / targetMode 等字段） */
type Cmd = Extract<Skill, { type: 'command' }>;
/** 施加状态段（status 可能是数组，这里统一取单个） */
type StatusOut = Extract<SkillOutput, { kind: 'inflict_status' }>;
import { ALL_HEROES } from '../web/heroes';
import { SKILL_MECHANISMS } from '../src/data/mechanisms';
import skillDismantlingJson from '../web/data/skill_dismantling.json';

describe('低星主战法补全 · 首批 3 例（2026-10-24）', () => {
  describe('北疆白马（公孙瓒 h484）', () => {
    const s = SKILL_REGISTRY.beijiang_baima as Cmd;
    it('注册表存在且是指挥类', () => {
      expect(s).toBeDefined();
      expect(s.name).toBe('北疆白马');
      expect(s.type).toBe('command');
      expect(s.phase).toBe('prep');
    });

    it('前 3 回合生效（官方「战斗开始后前3回合」）', () => {
      expect(s.priorityRounds).toBe(3);
    });

    it('全体骑兵 攻击+36 / 速度+50（官方 constant_param 3600 / 5000）', () => {
      expect(s.targetMode).toBe('all');
      expect(s.targetSide).toBe('ally');
      const atk = s.output.find(
        (o): o is StatusOut => o.kind === 'inflict_status'
          && !Array.isArray(o.status) && o.status.type === 'attack_buff',
      );
      const spd = s.output.find(
        (o): o is StatusOut => o.kind === 'inflict_status'
          && !Array.isArray(o.status) && o.status.type === 'speed_buff',
      );
      expect(atk?.status).toMatchObject({ amount: 36, duration: 3 });
      expect(spd?.status).toMatchObject({ amount: 50, duration: 3 });
      // 限定骑兵
      expect(atk?.troopTypes).toEqual(['cavalry']);
      expect(spd?.troopTypes).toEqual(['cavalry']);
    });

    it('机制码挂载（官方 effect 101;104）', () => {
      expect(SKILL_MECHANISMS.beijiang_baima).toEqual({ 101: 1, 104: 1 });
    });
  });

  describe('乱离中宫（伏寿 h378）', () => {
    const s = SKILL_REGISTRY.luoli_zhonggong as Cmd;
    it('注册表存在且是指挥类', () => {
      expect(s).toBeDefined();
      expect(s.name).toBe('乱离中宫');
      expect(s.type).toBe('command');
    });

    it('我军全体 攻击+27（受谋略缩放），持续 2 回合', () => {
      expect(s.targetMode).toBe('all');
      expect(s.targetSide).toBe('ally');
      const atk = s.output.find(
        (o): o is StatusOut => o.kind === 'inflict_status'
          && !Array.isArray(o.status) && o.status.type === 'attack_buff',
      );
      expect(atk?.status).toMatchObject({
        amount: 27, duration: 2, strategyScaled: true, growthRate: 0.015,
      });
    });

    it('机制码挂载（官方 effect 101;100000513 → 归一 513）', () => {
      expect(SKILL_MECHANISMS.luoli_zhonggong).toEqual({ 101: 1, 513: 1 });
    });
  });

  describe('斫方善辞（诸葛瑾 h527）', () => {
    const s = SKILL_REGISTRY.zhuofang_shanci as Cmd;
    it('注册表存在且是指挥类', () => {
      expect(s).toBeDefined();
      expect(s.name).toBe('斫方善辞');
      expect(s.type).toBe('command');
    });

    it('我军群体恢复 105%（受谋略缩放）', () => {
      expect(s.targetSide).toBe('ally');
      const heal = s.output.find((o): o is Extract<SkillOutput, { kind: 'heal' }> => o.kind === 'heal');
      expect(heal).toMatchObject({
        rate: 105, strategyScaled: true, growthRate: 0.001,
        targetSide: 'ally', targetMode: 'group',
      });
    });

    it('机制码挂载（官方 effect 401;100000513 → 归一 513）', () => {
      expect(SKILL_MECHANISMS.zhuofang_shanci).toEqual({ 401: 1, 513: 1 });
    });
  });

  describe('回填与判据的一致性', () => {
    it('3 个武将的 mainSkillId 已回填', () => {
      const byId = new Map(ALL_HEROES.map((h) => [h.id, h]));
      expect(byId.get('h484')?.mainSkillId).toBe('beijiang_baima');
      expect(byId.get('h378')?.mainSkillId).toBe('luoli_zhonggong');
      expect(byId.get('h527')?.mainSkillId).toBe('zhuofang_shanci');
    });

    it('这 3 个是专属主战法（不在通用可学习池里）', () => {
      // 通用战法被低星借用时**不能**写进 mainSkillId —— 会从战法背包消失
      const generic = new Set(skillDismantlingJson.generic);
      for (const id of ['beijiang_baima', 'luoli_zhonggong', 'zhuofang_shanci']) {
        expect(generic.has(id)).toBe(false);
      }
    });

    it('通用战法借用的 12 个低星武将仍保持留空', () => {
      // 溃堤 2 / 落石 4 / 伏兵 2 / 浴血 2 / 狼烟 1 / 谨言 1
      const names = ['溃堤', '落石', '伏兵', '浴血', '狼烟', '谨言'];
      const borrowed = ALL_HEROES.filter(
        (h) => !h.mainSkillId && names.includes(h.mainSkillName),
      );
      expect(borrowed.length).toBe(12);
    });
  });
});
