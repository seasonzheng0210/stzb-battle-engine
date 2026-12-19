/**
 * 吕布·天下无双（`tianxia_wushuang`，官方 skill_id 200010）—— 主战法实现锁定。
 *
 * 官方文案：战斗开始后前 4 回合，使自身获得：攻击属性提高 45.0、攻击距离 +2、洞察
 * （免疫混乱/犹豫/怯战/暴走/挑衅）、受到普通攻击后反击（伤害率 200.0%），
 * 并挑衅敌军全体使其攻击自身。
 *
 * 取值来源：包内表 `tb_cfg_skill_detail` 200010 共 5 行，**全部 f12 = 0**（无属性成长）：
 *   20001001 eff=101 f13=4500 → 45.0（属性点类 ÷100）
 *   20001002 eff=106 f13=2    → 攻击距离 +2
 *   20001003 eff=511 f13=0    → 洞察
 *   20001004 eff=551 f13=200  → 反击伤害率 200%
 *   20001015 eff=505 f13=0    → 挑衅
 *   五行 available_round 均为 4 → duration 4。
 */
import { describe, expect, it } from 'vitest';

import { inflictStatus } from '../src/engine/action';
import type { CombatContext } from '../src/engine/action';
import { Rng } from '../src/engine/rng';
import type { CreateStatus, SkillOutput, UnitState } from '../src/engine/types';
import { SKILL_REGISTRY } from '../src/data/skills';
import heroesJson from '../web/data/heroes.json';

const heroes = heroesJson as Array<{ id: string; mainSkillId: string; mainSkillName: string }>;

function makeUnit(id: string): UnitState {
  return {
    general: {
      id,
      name: id,
      rarity: '5星',
      cost: 3,
      faction: '群',
      tags: [],
      mutualExclusionGroup: null,
      troopType: 'cavalry',
      position: '前锋',
      attack: 100,
      defense: 100,
      strategy: 100,
      speed: 50,
      attackRange: 3,
      maxTroops: 10000,
      mainSkillName: '',
      skillDesc: '',
      activeSkillIds: [],
      passiveSkillIds: [],
      commandSkillIds: [],
      pursuitSkillIds: [],
      morale: 100,
    },
    side: 'enemy',
    troops: 10000,
    alive: true,
    wounded: 0,
    totalDead: 0,
    statuses: [],
    preparations: [],
  } as UnitState;
}

function makeCtx(): CombatContext {
  return {
    rng: new Rng(7),
    myTeam: [],
    enemyTeam: [],
    events: [],
    skills: new Map(),
    lockedCommands: [],
    stackBuffs: [],
    currentRound: 1,
  };
}

function outputsOf(): SkillOutput[] {
  const skill = SKILL_REGISTRY.tianxia_wushuang;
  return skill.type === 'passive' ? skill.output : [];
}

describe('吕布·天下无双', () => {
  it('已注册为被动、战斗开始触发、距离 5、目标自己', () => {
    const skill = SKILL_REGISTRY.tianxia_wushuang;
    expect(skill).toBeDefined();
    expect(skill.name).toBe('天下无双');
    expect(skill.type).toBe('passive');
    expect(skill.type === 'passive' && skill.timing).toBe('battle_start');
    expect(skill.range).toBe(5);
    expect(skill.triggerRate).toBe(1);
  });

  it('五段效果与包内表取值一一对应，duration 全部为 4', () => {
    const outs = outputsOf();
    expect(outs).toHaveLength(5);

    // ① 攻击属性 +45
    expect(outs[0]).toMatchObject({
      kind: 'inflict_status',
      target: 'self',
      status: { type: 'attack_buff', amount: 45, duration: 4 },
    });
    // ② 攻击距离 +2
    expect(outs[1]).toMatchObject({
      kind: 'inflict_status',
      target: 'self',
      status: { type: 'range_buff', amount: 2, duration: 4 },
    });
    // ③ 洞察
    expect(outs[2]).toMatchObject({ kind: 'inflict_status', target: 'self', status: { type: 'insight', duration: 4 } });
    // ④ 反击 200%
    expect(outs[3]).toMatchObject({ kind: 'inflict_status', target: 'self', status: { type: 'counter', rate: 200, duration: 4 } });
    // ⑤ 挑衅敌军全体
    expect(outs[4]).toMatchObject({
      kind: 'inflict_status',
      targetSide: 'enemy',
      targetMode: 'all',
      status: { type: 'taunt', duration: 4, targetId: '' },
    });
  });

  it('五段都不吃属性成长（包内表 f12 全为 0）', () => {
    // 只要有一处 growthRate，就说明与包内表矛盾
    const json = JSON.stringify(outputsOf());
    expect(json).not.toContain('growthRate');
    expect(json).not.toContain('Scaled');
  });

  it('吕布 h10 已挂上主战法（因此在配将池内）', () => {
    const lubu = heroes.find((h) => h.id === 'h10');
    expect(lubu?.mainSkillName).toBe('天下无双');
    expect(lubu?.mainSkillId).toBe('tianxia_wushuang');
  });

  it('挑衅的 targetId 留空时由引擎兜底填施加者（否则挑衅静默失效）', () => {
    const ctx = makeCtx();
    const enemy = makeUnit('enemy1');
    // 战法数据里 targetId 写空串 = 「挑衅者就是施加者」
    inflictStatus(ctx, enemy, { type: 'taunt', duration: 4, targetId: '' } as CreateStatus, 'passive', 'tianxia_wushuang', 'lubu');
    const taunt = enemy.statuses.find((s) => s.type === 'taunt');
    expect(taunt).toBeDefined();
    expect(taunt && 'targetId' in taunt ? taunt.targetId : undefined).toBe('lubu');
  });

  it('显式指定 targetId 时不被兜底覆盖', () => {
    const ctx = makeCtx();
    const enemy = makeUnit('enemy2');
    inflictStatus(ctx, enemy, { type: 'taunt', duration: 1, targetId: 'other' } as CreateStatus, 'active', 'x', 'lubu');
    const taunt = enemy.statuses.find((s) => s.type === 'taunt');
    expect(taunt && 'targetId' in taunt ? taunt.targetId : undefined).toBe('other');
  });
});
