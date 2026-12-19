/**
 * 冲突策略登记表 + 状态档「先施加者生效」（2026-12-13）
 *
 * 依据：客户端资源表静态解析 `src/data/mechanisms.ts` 的 `conflictType`
 *   援护 504 / 先手 561 / 挑衅 505 / 混乱 501 / 犹豫 502 / 暴走 503 / 怯战 552 /
 *   连击 544 / 分兵 545 / 反击 551 / 规避 514 / 无视规避 515 全部 = **3（不叠加·先施加者生效）**
 *
 * 修复前的错位：`inflictStatusCore` 的 `sameType` 分支手写了 8 个类型清单，漏登记的
 * 援护 / 先手 / 挑衅 落到「数值取较高 NaN + remaining 取 max」兜底 —— 等于**后施加者部分生效**：
 *   · 援护：后施加者的 protectId 静默丢失（实测 A 保护张三 → B 保护李四，结果仍是张三）；
 *   · 先手：A(2 回合) → B(999 回合) 结果 remaining=999，先施加者被顶掉。
 *
 * 现在清单唯一事实源 = `STATUS_CATALOG[type].conflict`，`STATE_FIRST_WINS_TYPES` 由它派生。
 */
import { describe, it, expect } from 'vitest';
import { inflictStatus } from '../src/engine/action';
import type { CombatContext } from '../src/engine/action';
import {
  STATUS_CATALOG,
  STATE_FIRST_WINS_TYPES,
  isStateFirstWins,
} from '../src/engine/action/statusCatalog';
import type { CreateStatus, StatusType, UnitState } from '../src/engine/types';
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

function makeCtx(): CombatContext {
  return {
    rng: new Rng(1), myTeam: [], enemyTeam: [], events: [], skills: new Map(),
    lockedCommands: [], stackBuffs: [], currentRound: 1,
  } as unknown as CombatContext;
}

/** 同战法类型、不同战法的两次施加（A → B），返回目标状态与冲突事件 */
function twoSources(target: UnitState, first: CreateStatus, second: CreateStatus) {
  const ctx = makeCtx();
  const c = makeUnit('c');
  ctx.myTeam = [c];
  ctx.enemyTeam = [target];
  inflictStatus(ctx, target, first, 'active', 'skill_A', 'c');
  inflictStatus(ctx, target, second, 'active', 'skill_B', 'c');
  const conflicts = ctx.events.filter(
    (e) => e.type === 'status_conflict' && (e as { statusType?: string }).statusType === second.type
  );
  return { insts: target.statuses.filter((s) => s.type === second.type), conflicts };
}

describe('冲突策略：登记表穷尽性', () => {
  it('每种状态类型都有 conflict 策略（StatusType 69 条全覆盖，缺键编译期就该拦住）', () => {
    const keys = Object.keys(STATUS_CATALOG) as StatusType[];
    expect(keys.length).toBe(69);
    for (const k of keys) {
      expect(['state_first_wins', 'value_replace', 'numeric_higher', 'independent']).toContain(
        STATUS_CATALOG[k].conflict
      );
    }
  });

  it('STATE_FIRST_WINS_TYPES 与目录登记完全一致（派生，不是手写第二份清单）', () => {
    const derived = (Object.keys(STATUS_CATALOG) as StatusType[]).filter(
      (t) => STATUS_CATALOG[t].conflict === 'state_first_wins'
    );
    expect([...STATE_FIRST_WINS_TYPES].sort()).toEqual(derived.sort());
  });

  it('状态档清单含 援护 / 先手 / 挑衅 / 控制四类 / 连击 / 分兵 / 反击 / 规避', () => {
    for (const t of ['cover', 'priority', 'taunt', 'confusion', 'rampage', 'cowardice',
      'hesitation', 'combo', 'split', 'counter', 'evasion', 'evade_chance'] as StatusType[]) {
      expect(isStateFirstWins(t), `${t} 应为状态档`).toBe(true);
    }
    // 反面对照：DoT 属属性替换，不是状态档
    expect(isStateFirstWins('sorcery')).toBe(false);
    expect(isStateFirstWins('damage_boost')).toBe(false);
  });
});

describe('状态档 sameType：先施加者生效（援护 / 先手 / 挑衅）', () => {
  it('援护：后施加者被拒，protectId 仍是先施加者选的友军', () => {
    const t = makeUnit('t', 'enemy');
    const { insts, conflicts } = twoSources(
      t,
      { type: 'cover', duration: 3, protectId: 'zhangsan' } as CreateStatus,
      { type: 'cover', duration: 3, protectId: 'lisi' } as CreateStatus
    );
    expect(insts).toHaveLength(1);
    expect((insts[0] as { protectId?: string }).protectId).toBe('zhangsan');
    expect(conflicts).toHaveLength(1);
    expect(String((conflicts[0] as { detail?: string }).detail)).toContain('援护冲突');
    // 关键回归：修复前 remaining 被后施加者顺延，现在不动
    expect((insts[0] as { remaining: number }).remaining).toBe(3);
  });

  it('先手：后施加者的长时长不再顶掉先施加者（2 回合 → 不变成 999）', () => {
    const t = makeUnit('t', 'enemy');
    const { insts, conflicts } = twoSources(
      t,
      { type: 'priority', duration: 2 } as CreateStatus,
      { type: 'priority', duration: 999 } as CreateStatus
    );
    expect(insts).toHaveLength(1);
    expect((insts[0] as { remaining: number }).remaining).toBe(2);
    expect(String((conflicts[0] as { detail?: string }).detail)).toContain('先手冲突');
  });

  it('挑衅：后施加者不生效、不顺延时长', () => {
    const t = makeUnit('t', 'enemy');
    const { insts } = twoSources(
      t,
      { type: 'taunt', duration: 2, targetId: 'x' } as CreateStatus,
      { type: 'taunt', duration: 9, targetId: 'x' } as CreateStatus
    );
    expect(insts).toHaveLength(1);
    expect((insts[0] as { remaining: number }).remaining).toBe(2);
  });

  it('对照：混乱本来就该被拒（回归保护，防止改表时误伤）', () => {
    const t = makeUnit('t', 'enemy');
    const { insts } = twoSources(
      t,
      { type: 'confusion', duration: 2 } as CreateStatus,
      { type: 'confusion', duration: 999 } as CreateStatus
    );
    expect(insts).toHaveLength(1);
    expect((insts[0] as { remaining: number }).remaining).toBe(2);
  });

  it('数值档不受影响：两种不同战法的增伤仍按「同分类取较高」处理', () => {
    const t = makeUnit('t', 'enemy');
    const { insts } = twoSources(
      t,
      { type: 'damage_boost', rate: 0.2, direction: 'caused', duration: 2 } as CreateStatus,
      { type: 'damage_boost', rate: 0.3, direction: 'caused', duration: 2 } as CreateStatus
    );
    expect(insts).toHaveLength(1);
    expect((insts[0] as { rate: number }).rate).toBeCloseTo(0.3, 6);
  });
});
