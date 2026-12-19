/**
 * 战法表可注入（P1-5）
 * ---------------------------------------------------------------------------
 * 来源：`docs/Stronghold复刻版拆解与引擎优化建议.md` §P1-5。
 *
 * 注入点：`BattleConfig.skills?: Map<string, Skill>`
 *   · 缺省 = 内置注册表（438 条 + 百家战法）——行为与从前**逐字节一致**；
 *   · 显式传入 = **完全替换**内置战法表（只保留百家战法）。
 *
 * 本测试守四件事：
 *   ① 注入的战法真的生效（引擎查的是 `ctx.skills`，不是硬编码的全局表）
 *   ② **没注入的战法不生效**（挂一个内置战法 id 但不注入它 → 一次都不发动）
 *   ③ 注入的数值真的被采用（同一个战法，rate 不同 → 治疗量不同）
 *   ④ 对拍能力：注入「内置表副本」与走默认路径，结果**完全一致**
 *
 * 收益对应文档里的三条：旧数据+新引擎对拍 / fixture 自带极简表 / 引擎不依赖数据模块。
 */
import { describe, it, expect } from 'vitest';
import { runBattle } from '../src/engine/combat';
import { SKILL_REGISTRY } from '../src/data/skills';
import { digestOfConfig } from './scenarios';
import type { BattleConfig, General, Skill } from '../src/engine/types';

const SEED = 20261026;

function mkGeneral(id: string, position: '前锋' | '中军' | '大营', o: Partial<General> = {}): General {
  return {
    id,
    name: `单位${id}`,
    rarity: '5星',
    cost: 3,
    faction: '汉',
    tags: [],
    mutualExclusionGroup: null,
    troopType: 'infantry',
    position,
    attack: 200,
    defense: 100,
    strategy: 150,
    speed: 80,
    attackRange: 2,
    maxTroops: 3000,
    mainSkillName: '',
    skillDesc: '',
    activeSkillIds: [],
    passiveSkillIds: [],
    commandSkillIds: [],
    pursuitSkillIds: [],
    morale: 100,
    ...o,
  };
}

/** 我方施法者挂指定主动战法；敌方三人会还手（保证我方会掉兵，治疗类战法才有机会发动） */
function mkConfig(activeSkillIds: string[], skills?: Map<string, Skill>): BattleConfig {
  const myTeam = [
    mkGeneral('my-front', '前锋'),
    mkGeneral('my-mid', '中军'),
    mkGeneral('my-back', '大营', { activeSkillIds, speed: 100 }),
  ];
  const enemyTeam = [
    mkGeneral('e1', '前锋', { attack: 150, defense: 50, strategy: 50, speed: 30, maxTroops: 3000 }),
    mkGeneral('e2', '中军', { attack: 150, defense: 50, strategy: 50, speed: 30, maxTroops: 3000 }),
    mkGeneral('e3', '大营', { attack: 150, defense: 50, strategy: 50, speed: 30, maxTroops: 3000 }),
  ];
  return { myTeam, enemyTeam, seed: SEED, maxRounds: 4, ...(skills ? { skills } : {}) };
}

/** 探针战法：必定发动的物理主动战法（100% 伤害率） */
const probeAtk: Skill = {
  id: 'probe_atk',
  name: '探针攻击',
  type: 'active',
  prepare: false,
  range: 5,
  triggerRate: 1,
  targetMode: 'single',
  targetSide: 'enemy',
  tags: ['damage'],
  output: [{ kind: 'physical_damage', rate: 100 }],
};

/** 探针战法：治疗友军（rate 越大治疗越多） */
const mkHeal = (rate: number): Skill => ({
  id: 'probe_heal',
  name: '探针治疗',
  type: 'active',
  prepare: false,
  range: 5,
  triggerRate: 1,
  targetMode: 'group',
  targetSide: 'ally',
  tags: ['heal'],
  output: [{ kind: 'heal', rate, strategyScaled: true, growthRate: 0.975 }],
});

const castIds = (events: { type: string; skillId?: string }[]): string[] =>
  events.filter((e) => e.type === 'skill_cast').map((e) => e.skillId ?? '');

describe('战法表可注入（P1-5）', () => {
  it('注入的战法会发动，且用的是注入的那份定义', () => {
    const skills = new Map<string, Skill>([['probe_atk', probeAtk]]);
    const report = runBattle(mkConfig(['probe_atk'], skills));
    expect(castIds(report.events as never)).toContain('probe_atk');
    // 敌方确实被打掉血（总兵力 < 3 × 3000）
    const enemyTotal = report.finalEnemyTroops.reduce((a, b) => a + b, 0);
    expect(enemyTotal).toBeLessThan(9000);
  });

  it('没注入的战法**一次都不发动**（证明查的是注入表，不是硬编码全局表）', () => {
    // 'baozha'（包扎）是内置战法，但本次不注入它
    const skills = new Map<string, Skill>([['probe_atk', probeAtk]]);
    const report = runBattle(mkConfig(['probe_atk', 'baozha'], skills));
    expect(castIds(report.events as never)).toContain('probe_atk');
    expect(castIds(report.events as never)).not.toContain('baozha');
  });

  it('注入的数值真的被采用（同战法不同 rate → 治疗量不同）', () => {
    const low = runBattle(mkConfig(['probe_heal'], new Map([['probe_heal', mkHeal(20)]])));
    const high = runBattle(mkConfig(['probe_heal'], new Map([['probe_heal', mkHeal(400)]])));
    const healOf = (r: typeof low): number =>
      r.stats.filter((s) => s.side === 'my').reduce((a, s) => a + s.healAmount, 0);
    expect(healOf(high), '注入 rate 400 的治疗量应大于 rate 20').toBeGreaterThan(healOf(low));
  });

  it('注入表可覆盖内置同 id 的战法（改内置战法定义 → 结果随之变）', () => {
    const builtin = SKILL_REGISTRY['baozha'] as Skill;
    const patched: Skill = {
      ...builtin,
      output: [{ kind: 'heal', rate: 900, strategyScaled: true, growthRate: 0.975 }],
    };
    const base = runBattle(mkConfig(['baozha']));
    const injected = runBattle(mkConfig(['baozha'], new Map([['baozha', patched]])));
    const healOf = (r: typeof base): number =>
      r.stats.filter((s) => s.side === 'my').reduce((a, s) => a + s.healAmount, 0);
    expect(castIds(base.events as never)).toContain('baozha');
    expect(castIds(injected.events as never)).toContain('baozha');
    expect(healOf(injected), '注入改过的包扎治疗量应不同').not.toBe(healOf(base));
  });

  it('注入「内置表副本」与走默认路径，结果完全一致（对拍能力的基线）', () => {
    const copy = new Map(Object.entries(SKILL_REGISTRY));
    const withSkills = digestOfConfig(mkConfig(['baozha', 'jiagong'], copy), 'inject-copy');
    const without = digestOfConfig(mkConfig(['baozha', 'jiagong']), 'inject-default');
    // 只比战斗结果，忽略 digest 里的场景标签 id（两个标签本来就不同）
    const strip = (d: unknown): string => JSON.stringify({ ...(d as object), id: 0 });
    expect(strip(withSkills)).toBe(strip(without));
  });

  it('不注入时行为与从前一致（默认走内置注册表）', () => {
    const report = runBattle(mkConfig(['baozha', 'jiagong']));
    expect(castIds(report.events as never)).toContain('baozha');
    expect(report.events.length).toBeGreaterThan(0);
  });
});
