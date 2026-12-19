/**
 * 属性四维「数值替换」与「无视规避」状态档口径（2026-12-13）
 *
 * 依据（双重印证，不靠推断）：
 *  ① 官方攻略《活用战法冲突规则助你出奇制胜》(stzb.163.com) 三条规则原文：
 *     · 前置：「战法分为四类：被动 / 指挥 / 主动 / 追击。后文所说的『同类战法』，均指同为四大类中的一类。」
 *     · 规则二：「同类战法的增减属性效果，冲突规则是数值替换」；开篇「数值替换，意味着效果更高的会保留」。
 *     · 规则三：「同类战法的相同增益、减益和控制效果，冲突规则为不可叠加」（后释放的直接失效）。
 *  ② 客户端资源表机制字典（`src/data/mechanisms.ts`）：
 *     攻击提高 101 / 防御 102 / 谋略 103 / 速度 104、对应降低 201~204 → **conflictType 全部 = 0（属性替换）**；
 *     无视规避 515 → **conflictType = 3（不叠加 · 先施加者生效）**。
 *
 * 修复前的两处错位：
 *  · 属性四维拿**裸值**比大小，降属性（amount 为负）方向整个反了 —— 实测整场 20/20 局里
 *    「俭仪蹈和 −100%」被「魏武之世 −15%（受缩放 −21.1%）」覆盖，降幅损失 79 个百分点；
 *    且更弱 / 同等者仍走 `remaining = max(旧, 新)`，等于给强效果续命。
 *  · 无视规避按 `sourceSkillId` 去重，同大类不同战法会各自共存（官方规则三应后施加者失效）；
 *    消耗侧用 `.find()` 取第一条，是否消耗取决于入栈顺序。
 */
import { describe, it, expect } from 'vitest';
import { inflictStatus, consumeIgnoreEvasionCharge } from '../src/engine/action';
import type { CombatContext } from '../src/engine/action';
import type { CreateStatus, Status, UnitState } from '../src/engine/types';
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

type SkillType = 'active' | 'command' | 'passive' | 'pursuit';
const attr = (
  type: 'attack_buff' | 'defense_buff' | 'strategy_buff' | 'speed_buff',
  amount: number,
  duration = 3
) => ({ type, amount, percent: true, duration }) as CreateStatus;

/** 依次施加（同大类 / 跨大类由各例自己给 sourceSkillType） */
function apply(
  ctx: CombatContext,
  t: UnitState,
  seq: Array<{ st: CreateStatus; stype: SkillType; sid: string }>
) {
  for (const { st, stype, sid } of seq) inflictStatus(ctx, t, st, stype, sid, 'c');
}

const inst = (t: UnitState, type: string) => t.statuses.filter((s) => s.type === type);
const detailOf = (ctx: CombatContext) =>
  ctx.events
    .filter((e) => e.type === 'status_conflict')
    .map((e) => String((e as { detail?: string }).detail ?? ''));

describe('属性四维：官方规则二「数值替换，效果更高的会保留」', () => {
  it('同为降低（负数）：降幅更大的替换掉更小的', () => {
    const { ctx, t } = bench();
    apply(ctx, t, [
      { st: attr('attack_buff', -20), stype: 'command', sid: 'skill_A' },
      { st: attr('attack_buff', -30), stype: 'command', sid: 'skill_B' },
    ]);
    const list = inst(t, 'attack_buff');
    expect(list).toHaveLength(1);
    expect((list[0] as Extract<Status, { type: 'attack_buff' }>).amount).toBe(-30);
  });

  it('同为降低：更弱的减益**不得**覆盖更强的减益（旧实现把 −100% 变 −15%/受缩放）', () => {
    const { ctx, t } = bench();
    apply(ctx, t, [
      { st: attr('attack_buff', -100), stype: 'command', sid: 'skill_A' },
      { st: attr('attack_buff', -15), stype: 'command', sid: 'skill_B' },
    ]);
    const list = inst(t, 'attack_buff');
    expect(list).toHaveLength(1);
    expect((list[0] as Extract<Status, { type: 'attack_buff' }>).amount).toBe(-100);
    // 来源仍是先施加者（未被更弱的后者接管）
    expect(list[0].sourceSkillId).toBe('skill_A');
    expect(detailOf(ctx).some((d) => d.includes('已有更高的效果'))).toBe(true);
  });

  it('同为提高：更强才替换，且时长取**新状态**的（数值替换 ≠ 叠时长）', () => {
    const { ctx, t } = bench();
    apply(ctx, t, [
      { st: attr('attack_buff', 20, 2), stype: 'command', sid: 'skill_A' },
      { st: attr('attack_buff', 30, 4), stype: 'command', sid: 'skill_B' },
    ]);
    const list = inst(t, 'attack_buff');
    expect(list).toHaveLength(1);
    const s = list[0] as Extract<Status, { type: 'attack_buff' }>;
    expect(s.amount).toBe(30);
    expect(s.remaining).toBe(4);
    expect(s.sourceSkillId).toBe('skill_B');
  });

  it('更强但更短：时长按新的取（旧实现在此走 max 会留下旧的长时长）', () => {
    const { ctx, t } = bench();
    apply(ctx, t, [
      { st: attr('attack_buff', 20, 9), stype: 'command', sid: 'skill_A' },
      { st: attr('attack_buff', 30, 2), stype: 'command', sid: 'skill_B' },
    ]);
    const s = inst(t, 'attack_buff')[0] as Extract<Status, { type: 'attack_buff' }>;
    expect(s.amount).toBe(30);
    expect(s.remaining).toBe(2);
  });

  it('更弱者不得刷新时长（旧实现 remaining = max 等于给强效果续命）', () => {
    const { ctx, t } = bench();
    apply(ctx, t, [
      { st: attr('attack_buff', 30, 1), stype: 'command', sid: 'skill_A' },
      { st: attr('attack_buff', 20, 9), stype: 'command', sid: 'skill_B' },
    ]);
    const s = inst(t, 'attack_buff')[0] as Extract<Status, { type: 'attack_buff' }>;
    expect(s.amount).toBe(30);
    expect(s.remaining).toBe(1);
  });

  it('同等数值不刷新（官方「更高的才保留」，类推持续性效果的「同等无法刷新」）', () => {
    const { ctx, t } = bench();
    apply(ctx, t, [
      { st: attr('attack_buff', 30, 1), stype: 'command', sid: 'skill_A' },
      { st: attr('attack_buff', 30, 9), stype: 'command', sid: 'skill_B' },
    ]);
    const s = inst(t, 'attack_buff')[0] as Extract<Status, { type: 'attack_buff' }>;
    expect(s.remaining).toBe(1);
    expect(s.sourceSkillId).toBe('skill_A');
    expect(detailOf(ctx).some((d) => d.includes('已有同等的效果'))).toBe(true);
  });

  it('提高与降低正负相反 → 不冲突（101 与 201 是不同机制码）', () => {
    const { ctx, t } = bench();
    apply(ctx, t, [
      { st: attr('attack_buff', -15), stype: 'command', sid: 'skill_A' },
      { st: attr('attack_buff', 20), stype: 'command', sid: 'skill_B' },
    ]);
    expect(inst(t, 'attack_buff')).toHaveLength(2);
  });

  it('跨大类（指挥 vs 主动）→ 各自共存（官方「同类战法」= 同为四大类之一）', () => {
    const { ctx, t } = bench();
    apply(ctx, t, [
      { st: attr('attack_buff', 20), stype: 'command', sid: 'skill_A' },
      { st: attr('attack_buff', 30), stype: 'active', sid: 'skill_B' },
    ]);
    expect(inst(t, 'attack_buff')).toHaveLength(2);
  });

  it('替换时清掉旧战法的量纲字段（衰减份数不残留到新效果上）', () => {
    const { ctx, t } = bench();
    // 旧：抚民励德式「按 4 份造成伤害衰减」的属性提高
    inflictStatus(
      ctx, t,
      { type: 'attack_buff', amount: 20, percent: true, duration: 3 } as CreateStatus,
      'command', 'skill_A', 'c'
    );
    const s0 = inst(t, 'attack_buff')[0] as unknown as Record<string, unknown>;
    s0.baseAmount = 20;
    s0.dealParts = 4;
    s0.dealPartsBase = 4;
    // 新：更强、但不带衰减
    inflictStatus(ctx, t, attr('attack_buff', 40, 3), 'command', 'skill_B', 'c');
    const s1 = inst(t, 'attack_buff')[0] as unknown as Record<string, unknown>;
    expect(s1.amount).toBe(40);
    expect(s1.baseAmount).toBeUndefined();
    expect(s1.dealParts).toBeUndefined();
    expect(s1.dealPartsBase).toBeUndefined();
  });
});

describe('无视规避：官方规则三「同类战法不叠加，先施加者生效」', () => {
  const ignore = () => ({ type: 'ignore_evasion', duration: 999 }) as CreateStatus;

  it('同大类不同战法 → 后施加者整段失效', () => {
    const { ctx, t } = bench();
    apply(ctx, t, [
      { st: ignore(), stype: 'active', sid: 'fufu_linwei' },
      { st: ignore(), stype: 'active', sid: 'juyizangfou' },
    ]);
    const list = inst(t, 'ignore_evasion');
    expect(list).toHaveLength(1);
    expect(list[0].sourceSkillId).toBe('fufu_linwei');
    expect(detailOf(ctx).some((d) => d.includes('无视规避冲突'))).toBe(true);
  });

  it('跨大类共存：被动 势无虚动 / 主动 缚父临危 / 指挥 计险远近 各一条', () => {
    const { ctx, t } = bench();
    apply(ctx, t, [
      { st: ignore(), stype: 'passive', sid: 'shiwu_xudong' },
      { st: ignore(), stype: 'active', sid: 'fufu_linwei' },
      { st: { type: 'ignore_evasion', duration: 999, throughRound: 999 } as CreateStatus, stype: 'command', sid: 'jixian_yuanjin' },
    ]);
    expect(inst(t, 'ignore_evasion')).toHaveLength(3);
  });

  it('消耗制标记：伤害发生即消耗 1 条，且与窗口型共存时结果确定（不依赖入栈顺序）', () => {
    for (const windowFirst of [true, false]) {
      const ctx = makeCtx(2);
      const attacker = makeUnit('a');
      const windowMark = {
        type: 'ignore_evasion', appliedRound: 1, sourceSkillType: 'command',
        sourceSkillId: 'jixian_yuanjin', throughRound: 999,
      } as Status;
      const chargeMark = {
        type: 'ignore_evasion', appliedRound: 1, sourceSkillType: 'active',
        sourceSkillId: 'fufu_linwei',
      } as Status;
      attacker.statuses = windowFirst ? [windowMark, chargeMark] : [chargeMark, windowMark];

      expect(consumeIgnoreEvasionCharge(ctx, attacker)).toBe(true);
      // 窗口型不消耗、消耗制必被用掉一条 —— 两种情况一致
      const left = attacker.statuses.filter((s) => s.type === 'ignore_evasion');
      expect(left).toHaveLength(1);
      expect((left[0] as Extract<Status, { type: 'ignore_evasion' }>).throughRound).toBe(999);
    }
  });

  it('窗口型过期后不再提供「无视规避」', () => {
    const ctx = makeCtx(9);
    const attacker = makeUnit('a');
    attacker.statuses = [{
      type: 'ignore_evasion', appliedRound: 1, sourceSkillType: 'command',
      sourceSkillId: 'jixian_yuanjin', throughRound: 3,
    } as Status];
    expect(consumeIgnoreEvasionCharge(ctx, attacker)).toBe(false);
  });
});
