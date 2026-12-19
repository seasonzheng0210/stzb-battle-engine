/**
 * 五星主战法补全 · 遗志（孙坚 h33）—— 锁定用例（2026-10-24）。
 *
 * 官方文案：战斗开始后第3回合，使我军**前锋步兵或弓兵**恢复极大量兵力，此后，
 *   受到普通攻击可以进行反击（伤害率85.0%），同时无法恢复兵力，持续直到战斗结束。
 *
 * 数值来源（官方包内表 `tb_cfg_skill_detail_40000.bin`，skill_id=200033，effect=`207;551;100000401`）：
 *   - detail 01（401 急救恢复）constant_param=9999 → 极大量
 *     （仓库口径「大幅度/极大量」= 极大值 9999）
 *   - detail 02（207 不可回复兵力）→ `no_recover`
 *   - detail 03（551 反击）constant_param=85 → 反击 85%
 *
 * 实现为**被动战法**：官方口径是「战斗开始后第3回合」= 战斗的第 3 回合，
 * 不依赖携带者主动发动。被动战法的 `roundStartRepeat.rounds` 可精确限定回合。
 *
 * 引擎配套（2 项新增原语）：
 *   ① `heal.positions` / `heal.troopTypes` —— 恢复段的站位 + 兵种限定
 *   ② 新状态 `no_recover` —— 无法恢复兵力
 */
import { describe, it, expect } from 'vitest';
import { SKILL_REGISTRY } from '../src/data/skills';
import type { Skill, SkillOutput } from '../src/engine/types';

type Passive = Extract<Skill, { type: 'passive' }>;
type StatusOut = Extract<SkillOutput, { kind: 'inflict_status' }>;
import { ALL_HEROES, HEROES, isMainSkill } from '../web/heroes';
import { SKILL_MECHANISMS } from '../src/data/mechanisms';

describe('五星主战法 · 遗志（孙坚 h33）', () => {
  const s = SKILL_REGISTRY.yizhi as Passive;

  it('注册表存在且是被动战法（战斗第3回合自动触发，不依赖主动发动）', () => {
    expect(s).toBeDefined();
    expect(s.name).toBe('遗志');
    expect(s.type).toBe('passive');
    expect(s.timing).toBe('battle_start');
  });

  it('第 3 回合恢复我军前锋的步兵/弓兵（极大量 9999）', () => {
    const rs = s.roundStartRepeat;
    expect(rs).toBeDefined();
    expect(rs?.rounds).toEqual([3]);   // 精确限定「第 3 回合」
    const heal = rs?.output.find(
      (o): o is Extract<SkillOutput, { kind: 'heal' }> => o.kind === 'heal',
    );
    expect(heal).toMatchObject({
      rate: 9999,                 // 极大量（官方 constant_param=9999）
      targetSide: 'ally',
      targetMode: 'all',
      positions: ['前锋'],         // 站位限定
      troopTypes: ['infantry', 'archer'],   // 兵种限定
    });
  });

  it('自身获得反击 85% + 无法恢复兵力', () => {
    const counter = s.output.find(
      (o): o is StatusOut => o.kind === 'inflict_status'
        && !Array.isArray(o.status) && o.status.type === 'counter',
    );
    expect(counter?.status).toMatchObject({ rate: 85, duration: 999 });
    const noRec = s.output.find(
      (o): o is StatusOut => o.kind === 'inflict_status'
        && !Array.isArray(o.status) && o.status.type === 'no_recover',
    );
    expect(noRec?.status).toMatchObject({ duration: 999 });
  });

  it('机制码挂载（官方 effect 207;551;100000401 → 归一 401）', () => {
    expect(SKILL_MECHANISMS.yizhi).toEqual({ 207: 1, 551: 1, 401: 1 });
  });

  it('孙坚 已回填 mainSkillId 并进入配将池', () => {
    const hero = ALL_HEROES.find((h) => h.id === 'h33');
    expect(hero?.mainSkillId).toBe('yizhi');
    expect(HEROES.some((h) => h.id === 'h33')).toBe(true);
  });

  it('是专属主战法（不进可学习池）', () => {
    expect(isMainSkill('yizhi')).toBe(true);
  });
});
