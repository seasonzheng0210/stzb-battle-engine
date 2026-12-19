/**
 * 持续性效果「数值替换」口径（2026-12-13）
 *
 * 依据（双重印证，不靠推断）：
 *  ① 客户端资源表静态解析 —— `src/data/mechanisms.ts` 的 `conflictType`
 *     妖术 306 / 恐慌 304 / 燃烧 305 / 动摇 303 / 急救 401 / 休整 402 **全部 = 0（属性替换）**；
 *  ② 网易官方攻略「战法冲突原则」原文：
 *     「同类战法的同类持续性效果，冲突规则数值替换」
 *     「【黄天当立】【算无遗策】【破凰】【乱政】【索命连环】【密谋定蜀】【未笄难言】施加的
 *       妖术效果均冲突，冲突规则数值替换」
 *     「已存在同等伤害的妖术状态，无法刷新妖术状态」（同等不刷新时长）
 *
 * 修复前的错位：DoT 与主动型持续急救都无条件 `pushStatus`，同一战法反复发动会堆出多条
 * 独立伤害轨（实测同源实例 3 条、跳伤按条数翻倍）；持续急救只对「两边都是指挥」互斥。
 */
import { describe, it, expect } from 'vitest';
import { inflictStatus } from '../src/engine/action';
import type { CombatContext } from '../src/engine/action';
import type { CreateStatus, UnitState } from '../src/engine/types';
import { Rng } from '../src/engine/rng';

function makeUnit(id: string, side: 'my' | 'enemy' = 'my'): UnitState {
  return {
    general: {
      id, name: id, rarity: '5星', cost: 3, faction: '吴', tags: [],
      mutualExclusionGroup: null, troopType: 'archer', position: '前锋',
      attack: 100, defense: 100, strategy: 100, speed: 50, attackRange: 3,
      maxTroops: 10000, mainSkillName: '', skillId: 'main_x', mainSkillId: 'main_x',
      skillDesc: '', activeSkillIds: [], passiveSkillIds: [], commandSkillIds: [],
      pursuitSkillIds: [], morale: 100,
    },
    side, troops: 10000, alive: true, wounded: 0, totalDead: 0,
    statuses: [], preparations: [],
  } as unknown as UnitState;
}

function makeCtx(round = 1, seed = 1): CombatContext {
  return {
    rng: new Rng(seed), myTeam: [], enemyTeam: [], events: [], skills: new Map(),
    lockedCommands: [], stackBuffs: [], currentRound: round,
  } as unknown as CombatContext;
}

/** 标准实验台：我方施法者 c、敌方目标 t */
function bench(seed = 1) {
  const ctx = makeCtx(1, seed);
  const c = makeUnit('c');
  const t = makeUnit('t', 'enemy');
  ctx.myTeam = [c];
  ctx.enemyTeam = [t];
  return { ctx, c, t };
}

const sorcery = (rate: number, extra: Partial<Extract<CreateStatus, { type: 'sorcery' }>> = {}) =>
  ({ type: 'sorcery', duration: 2, rate, growthRate: 1, ...extra }) as CreateStatus;

const count = (u: UnitState, t: string) => u.statuses.filter((s) => s.type === t).length;
const conflicts = (ctx: CombatContext) =>
  ctx.events.filter((e) => e.type === 'status_conflict').map((e) => String((e as { detail?: string }).detail ?? ''));

describe('持续性伤害 · 数值替换（conflictType 0）', () => {
  it('同战法重复施加：不会堆出多条伤害轨（旧实现堆 3 条）', () => {
    const { ctx, c, t } = bench();
    for (let i = 0; i < 3; i++) inflictStatus(ctx, t, sorcery(100), 'active', 'same_skill', 'c');
    expect(count(t, 'sorcery')).toBe(1);
  });

  it('同类型战法、同等强度 → 连时长都不刷新（官方「无法刷新妖术状态」）', () => {
    const { ctx, c, t } = bench();
    inflictStatus(ctx, t, sorcery(100), 'active', 'skill_a', 'c');
    const first = t.statuses.find((s) => s.type === 'sorcery') as { remaining: number };
    // 把剩余回合改小，模拟「过了一回合」
    first.remaining = 1;
    inflictStatus(ctx, t, sorcery(100), 'active', 'skill_b', 'c');
    expect(count(t, 'sorcery')).toBe(1);
    expect(first.remaining).toBe(1);           // 未顺延
    expect(conflicts(ctx).some((d) => d.includes('不更强'))).toBe(true);
  });

  it('同类型战法、新值更强 → 替换并刷新时长', () => {
    const { ctx, c, t } = bench();
    inflictStatus(ctx, t, sorcery(50), 'active', 'skill_a', 'c');
    const weak = t.statuses.find((s) => s.type === 'sorcery') as { remaining: number };
    weak.remaining = 1;
    inflictStatus(ctx, t, sorcery(200), 'active', 'skill_b', 'c');
    expect(count(t, 'sorcery')).toBe(1);
    const now = t.statuses.find((s) => s.type === 'sorcery') as { remaining: number; sourceSkillId: string };
    expect(now.sourceSkillId).toBe('skill_b');
    expect(now.remaining).toBe(2);             // duration 2 重新计时
    expect(conflicts(ctx).some((d) => d.includes('数值替换'))).toBe(true);
  });

  it('不同类型来源（指挥的动摇 vs 主动的动摇）不冲突、各自共存', () => {
    const { ctx, c, t } = bench();
    inflictStatus(ctx, t, { type: 'unrest', duration: 2, rate: 100, sourceAttack: 100 } as CreateStatus, 'command', 'cmd_skill', 'c');
    inflictStatus(ctx, t, { type: 'unrest', duration: 2, rate: 100, sourceAttack: 100 } as CreateStatus, 'active', 'act_skill', 'c');
    expect(count(t, 'unrest')).toBe(2);
  });

  it('触发条件不同的变体互不替换（破凰受击触发 vs 普通妖术）', () => {
    const { ctx, c, t } = bench();
    inflictStatus(ctx, t, sorcery(100, { onHurt: true, charges: 3 }), 'active', 'po_huang', 'c');
    inflictStatus(ctx, t, sorcery(100), 'active', 'skill_b', 'c');
    expect(count(t, 'sorcery')).toBe(2);
  });

  it('六种 DoT 全部走同一口径（同源连施 3 次都只剩 1 条）', () => {
    const cases: CreateStatus[] = [
      sorcery(100),
      { type: 'burning', duration: 2, rate: 100, growthRate: 1 } as CreateStatus,
      { type: 'panic', duration: 2, rate: 100, growthRate: 1 } as CreateStatus,
      { type: 'unrest', duration: 2, rate: 100, sourceAttack: 100 } as CreateStatus,
      { type: 'curse', duration: 2, rate: 100, growthRate: 1 } as CreateStatus,
      { type: 'ignite', duration: 2, rate: 100, growthRate: 1 } as CreateStatus,
    ];
    for (const cs of cases) {
      const { ctx, c, t } = bench();
      for (let i = 0; i < 3; i++) inflictStatus(ctx, t, cs, 'active', 'same_skill', 'c');
      expect(count(t, cs.type), `${cs.type} 应合并为 1 条`).toBe(1);
    }
  });
});

describe('持续型急救 · 数值替换（急救 conflictType 0）', () => {
  const aid = (healRate: number) =>
    ({ type: 'first_aid', healRate, healGrowthRate: 0, triggerUpEvery: 0, triggerUpIncrement: 0, duration: 999 }) as CreateStatus;

  it('同类型重复施加不堆实例（旧实现主动型会堆 3 条）', () => {
    const { ctx, c, t } = bench();
    for (let i = 0; i < 3; i++) inflictStatus(ctx, t, aid(0.5), 'active', 'xuying_daijie', 'c');
    expect(count(t, 'first_aid')).toBe(1);
  });

  it('同类型、更弱 → 不替换、保留更强的原状态', () => {
    const { ctx, c, t } = bench();
    inflictStatus(ctx, t, aid(0.8), 'command', 'huangyi_liuli', 'c');
    inflictStatus(ctx, t, aid(0.3), 'command', 'jinkui_yaolue', 'c');
    expect(count(t, 'first_aid')).toBe(1);
    expect((t.statuses.find((s) => s.type === 'first_aid') as { sourceSkillId: string }).sourceSkillId).toBe('huangyi_liuli');
    expect(conflicts(ctx).some((d) => d.includes('持续型急救冲突'))).toBe(true);
  });

  it('同类型、更强 → 替换', () => {
    const { ctx, c, t } = bench();
    inflictStatus(ctx, t, aid(0.3), 'command', 'jinkui_yaolue', 'c');
    inflictStatus(ctx, t, aid(0.8), 'command', 'huangyi_liuli', 'c');
    expect(count(t, 'first_aid')).toBe(1);
    expect((t.statuses.find((s) => s.type === 'first_aid') as { sourceSkillId: string }).sourceSkillId).toBe('huangyi_liuli');
    expect(conflicts(ctx).some((d) => d.includes('持续型急救数值替换'))).toBe(true);
  });

  it('不同类型（指挥 vs 被动）各自独立共存', () => {
    const { ctx, c, t } = bench();
    inflictStatus(ctx, t, aid(0.5), 'command', 'huangyi_liuli', 'c');
    inflictStatus(ctx, t, aid(0.5), 'passive', 'shengfu_xianzheng', 'c');
    expect(count(t, 'first_aid')).toBe(2);
  });
});

describe('受击追加攻击标记（忠克猛烈）· 同源刷新', () => {
  const mark = () => ({ type: 'retaliate', duration: 999, rate: 120, maxTriggers: 2 }) as CreateStatus;

  it('同战法重复施加 = 刷新，不叠成多条（旧实现一次受击触发多次追击）', () => {
    const { ctx, c, t } = bench();
    for (let i = 0; i < 3; i++) inflictStatus(ctx, t, mark(), 'passive', 'zhongke_menglie', 'c');
    expect(count(t, 'retaliate')).toBe(1);
    expect((t.statuses.find((s) => s.type === 'retaliate') as { maxTriggers: number }).maxTriggers).toBe(2);
  });

  it('不同战法各自独立共存', () => {
    const { ctx, c, t } = bench();
    inflictStatus(ctx, t, mark(), 'passive', 'skill_a', 'c');
    inflictStatus(ctx, t, mark(), 'passive', 'skill_b', 'c');
    expect(count(t, 'retaliate')).toBe(2);
  });
});
