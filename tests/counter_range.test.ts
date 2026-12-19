/**
 * 受击反击的**距离上限**（2026-11-29 缨宁号 ③「许褚攻击范围才 2、带健卒反击不到任何人」）。
 *
 * 背景：`onHurtSourceMaxDistance` 原来在战法没写 `sourceMaxDistance` 时直接 `return Infinity`
 * —— 于是【回马】【健卒不殆】【断首何怒】这类「对伤害来源反击」的战法
 * **够得着地图上任何一个敌人**：2 距离的许褚站大营，照样反击敌方前锋（距离 3）。
 *
 * 现在的口径：显式声明了上限的（舍身卫主 2 / 赏顺伐逆 5）按声明走；
 * 没声明的按**携带者自己的攻击距离**封顶（`attackRangeOf`，含 range_buff 与二级兵种修正，
 * 与普攻同一口径）—— 反击的前提是你够得着。
 */
import { describe, it, expect } from 'vitest';

import { triggerOnHurt } from '../src/engine/action/core';
import type { CombatContext } from '../src/engine/action';
import { SKILL_REGISTRY } from '../src/data/skills';
import { Rng } from '../src/engine/rng';
import type { BattleEvent, General, Position, Skill, UnitState } from '../src/engine/types';

function general(id: string, position: Position, extra: Partial<General> = {}): General {
  return {
    id,
    name: id,
    rarity: '4星',
    cost: 1,
    faction: '汉',
    tags: [],
    mutualExclusionGroup: null,
    troopType: 'infantry',
    position,
    attack: 100,
    defense: 80,
    strategy: 80,
    speed: 50,
    attackRange: 2,
    maxTroops: 10000,
    mainSkillName: '',
    skillDesc: '',
    activeSkillIds: [],
    passiveSkillIds: [],
    commandSkillIds: [],
    pursuitSkillIds: [],
    morale: 100,
    ...extra,
  };
}

function unit(g: General, side: 'my' | 'enemy'): UnitState {
  return {
    general: g,
    side,
    troops: g.maxTroops,
    wounded: 0,
    totalDead: 0,
    alive: true,
    statuses: [],
    preparations: [],
    hasActedThisRound: false,
  };
}

function makeCtx(my: General[], enemies: General[]): CombatContext {
  return {
    rng: new Rng(7),
    myTeam: my.map((g) => unit(g, 'my')),
    enemyTeam: enemies.map((g) => unit(g, 'enemy')),
    events: [],
    skills: new Map<string, Skill>(Object.entries(SKILL_REGISTRY) as Array<[string, Skill]>),
    lockedCommands: [],
    stackBuffs: [],
    currentRound: 1,
  } as unknown as CombatContext;
}

const counterHits = (ctx: CombatContext, skillId: string): Array<Extract<BattleEvent, { type: 'damage' }>> =>
  ctx.events.filter(
    (e): e is Extract<BattleEvent, { type: 'damage' }> => e.type === 'damage' && e.skillId === skillId,
  );

/** 敌方前锋（距离矩阵里 我方大营→敌方前锋 = 3、我方中军→敌方前锋 = 2） */
const enemyFront = (): General[] => [
  general('enemy-front', '前锋'),
  general('enemy-mid', '中军'),
  general('enemy-back', '大营'),
];

describe('受击反击 · 攻击距离封顶（未声明 sourceMaxDistance 的战法）', () => {
  it('健卒不殆：攻击距离 2 站大营，反击不到 3 距离外的敌方前锋', () => {
    const far = general('ally-back', '大营', { attackRange: 2, passiveSkillIds: ['jianzu_budai'] });
    const ctx = makeCtx([general('ally-front', '前锋'), general('ally-mid', '中军'), far], enemyFront());
    const victim = ctx.myTeam[2]!;
    const source = ctx.enemyTeam[0]!;
    triggerOnHurt(ctx, victim, source, 'physical', 'basic', 'after_damage');
    expect(counterHits(ctx, 'jianzu_budai')).toHaveLength(0);
  });

  it('健卒不殆：同样站大营，攻击距离 3 就能反击（不是把战法整体禁掉）', () => {
    const far = general('ally-back', '大营', { attackRange: 3, passiveSkillIds: ['jianzu_budai'] });
    const ctx = makeCtx([general('ally-front', '前锋'), general('ally-mid', '中军'), far], enemyFront());
    triggerOnHurt(ctx, ctx.myTeam[2]!, ctx.enemyTeam[0]!, 'physical', 'basic', 'after_damage');
    expect(counterHits(ctx, 'jianzu_budai').length).toBeGreaterThan(0);
  });

  it('回马：攻击距离 2 站中军（到敌方前锋 = 2）能反击', () => {
    const mid = general('ally-mid', '中军', { attackRange: 2, passiveSkillIds: ['huima'] });
    const ctx = makeCtx([general('ally-front', '前锋'), mid, general('ally-back', '大营')], enemyFront());
    triggerOnHurt(ctx, ctx.myTeam[1]!, ctx.enemyTeam[0]!, 'physical', 'basic', 'after_damage');
    expect(counterHits(ctx, 'huima').length).toBeGreaterThan(0);
  });

  it('显式声明优先：舍身卫主写明 2，即使攻击距离 5 也只能反击 2 距离内', () => {
    const back = general('ally-back', '大营', { attackRange: 5, passiveSkillIds: ['sheshen_weizhu'] });
    const ctx = makeCtx([general('ally-front', '前锋'), general('ally-mid', '中军'), back], enemyFront());
    // 敌方前锋离我方大营 = 3 > 声明的 2
    triggerOnHurt(ctx, ctx.myTeam[2]!, ctx.enemyTeam[0]!, 'physical', 'skill', 'after_damage');
    expect(counterHits(ctx, 'sheshen_weizhu')).toHaveLength(0);
    // 敌方中军离我方大营 = 4 …… 换一个 2 距离内的来源（敌方前锋 vs 我方中军）才该触发
    const ctx2 = makeCtx(
      [general('ally-front', '前锋'), general('ally-mid2', '中军', { passiveSkillIds: ['sheshen_weizhu'] }), general('ally-back2', '大营')],
      enemyFront(),
    );
    triggerOnHurt(ctx2, ctx2.myTeam[1]!, ctx2.enemyTeam[0]!, 'physical', 'skill', 'after_damage');
    expect(counterHits(ctx2, 'sheshen_weizhu').length).toBeGreaterThan(0);
  });
});
