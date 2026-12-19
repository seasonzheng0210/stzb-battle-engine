/**
 * 消耗制「无视规避」标记（缚父临危 code 515）的消耗一致性（2026-12-13）
 *
 * 官方文案：「使友军中吕布**下一次造成的伤害**无视规避」——
 * 到期条件是「下一次造成伤害」**本身**，不是「下一次被规避的伤害」。
 * 既存语义佐证：`consumeEvasion` 在目标**根本没有规避层**时也照常消耗该标记。
 *
 * 修复前的错位：`world` 里凡是「本次伤害本来就不进规避判定」的旁路，都整段跳过了
 * `consumeEvasion` → 标记不被消耗、无限期留在身上：
 *   · 宝物奋武（普攻增伤 > 250% 无视规避）；
 *   · 战法自带 `ignoresEvasion` / `ignoresEvasionFirstRepeat` 的伤害段。
 * 现在把消耗点抽成 `consumeIgnoreEvasionCharge`，旁路也要调用。
 */
import { describe, it, expect } from 'vitest';
import { consumeEvasion, consumeIgnoreEvasionCharge } from '../src/engine/action';
import { runBattle } from '../src/engine/combat';
import type { CombatContext } from '../src/engine/action';
import type { BattleConfig, BattleEvent, CreateStatus, General, UnitState } from '../src/engine/types';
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
function makeCtx(round = 1): CombatContext {
  return {
    rng: new Rng(1), myTeam: [], enemyTeam: [], events: [], skills: new Map(),
    lockedCommands: [], stackBuffs: [], currentRound: round,
  } as unknown as CombatContext;
}
const marker = (extra: Record<string, unknown> = {}) =>
  ({
    type: 'ignore_evasion', appliedRound: 1, sourceSkillType: 'active', sourceSkillId: 'fufu_linwei',
    ...extra,
  }) as unknown as UnitState['statuses'][number];

describe('原语：消耗制标记的消耗点', () => {
  it('消耗制（无 throughRound）：第一次调用即消耗并留 status_expired 事件', () => {
    const ctx = makeCtx();
    const a = makeUnit('a');
    a.statuses.push(marker());
    expect(consumeIgnoreEvasionCharge(ctx, a)).toBe(true);
    expect(a.statuses.filter((s) => s.type === 'ignore_evasion')).toHaveLength(0);
    expect(ctx.events.filter((e) => e.type === 'status_expired')).toHaveLength(1);
    // 第二次没有标记了
    expect(consumeIgnoreEvasionCharge(ctx, a)).toBe(false);
  });

  it('宝物识破（throughRound）：窗口内每次返回 true、但状态不消耗', () => {
    const ctx = makeCtx(3);
    const a = makeUnit('a');
    a.statuses.push(marker({ throughRound: 4, sourceSkillId: 'shihpo' }));
    expect(consumeIgnoreEvasionCharge(ctx, a)).toBe(true);
    expect(consumeIgnoreEvasionCharge(ctx, a)).toBe(true);
    expect(a.statuses.filter((s) => s.type === 'ignore_evasion')).toHaveLength(1);
  });

  it('识破窗口外：既不生效、也不消耗', () => {
    const ctx = makeCtx(5);
    const a = makeUnit('a');
    a.statuses.push(marker({ throughRound: 4, sourceSkillId: 'shihpo' }));
    expect(consumeIgnoreEvasionCharge(ctx, a)).toBe(false);
    expect(a.statuses.filter((s) => s.type === 'ignore_evasion')).toHaveLength(1);
  });

  it('consumeEvasion：目标没有规避层时，标记照样被消耗（既存语义的锚）', () => {
    const ctx = makeCtx();
    const a = makeUnit('a');
    const t = makeUnit('t', 'enemy');
    ctx.myTeam = [a]; ctx.enemyTeam = [t];
    a.statuses.push(marker());
    expect(consumeEvasion(ctx, t, 'a')).toBe(false);
    expect(a.statuses.filter((s) => s.type === 'ignore_evasion')).toHaveLength(0);
  });
});

// ── 整场：奋武普攻必须把标记用掉 ────────────────────────────────────────────
function unit(id: string, extra: Partial<General> = {}): General {
  return {
    id, name: id, rarity: '5星', cost: 3, faction: '汉', tags: [],
    mutualExclusionGroup: null, troopType: 'infantry', position: '大营',
    attack: 300, defense: 200, strategy: 100, speed: 90, attackRange: 5,
    maxTroops: 90000, mainSkillName: '', skillDesc: '', morale: 100,
    activeSkillIds: [], passiveSkillIds: [], commandSkillIds: [], pursuitSkillIds: [],
    ...extra,
  };
}
const det = (e: BattleEvent) => String((e as { detail?: string }).detail ?? '');

/**
 * 布阵把「标记来源」与「奋武攻击者」拆开：
 *   a = 吕布，带增伤被动 + 奋武宝物，唯一伤害来源是普攻；
 *   b = 缚父临危持有者，只负责把「下次伤害无视规避」贴到 a 身上。
 * 这样 a 的普攻才会碰到标记，能干净地观察消耗时机。
 */
function fenwuConfig(seed: number): BattleConfig {
  return {
    myTeam: [
      unit('a', {
        name: '吕布',
        mainSkillId: 'xuejian_huangsha',
        passiveSkillIds: ['xuejian_huangsha', 'huoshou_chongfeng', 'ji_ang'],
        treasure: { treasureId: 1135, level: 10 },
      }),
      unit('b', { attack: 10, mainSkillId: 'fufu_linwei', activeSkillIds: ['fufu_linwei'] }),
    ],
    enemyTeam: [
      unit('c', { faction: '魏', attack: 5, defense: 300, maxTroops: 900000, commandSkillIds: ['panzhen_shanshou'] }),
    ],
    seed,
    maxRounds: 8,
  } as BattleConfig;
}

/** 统计「标记恰在奋武 proc 旁被消耗」的次数（同一分支内两步相邻） */
function consumedOnFenwuHit(ev: BattleEvent[]): number {
  let n = 0;
  for (let i = 0; i < ev.length; i++) {
    const e = ev[i];
    if (e.type !== 'status_expired' || (e as { statusType?: string }).statusType !== 'ignore_evasion') continue;
    for (let j = i + 1; j <= Math.min(ev.length - 1, i + 2); j++) {
      const nx = ev[j];
      if (nx.type === 'treasure_proc' && /奋武/.test(det(nx))) { n += 1; break; }
      if (nx.type === 'attack_hit' || nx.type === 'status_expired') break;
    }
  }
  return n;
}

describe('整场战斗：奋武无视规避时仍消耗缚父临危标记', () => {
  it('修复前该数字恒为 0（旁路跳过整段），现在必须 > 0', () => {
    let onFenwu = 0;
    let fenwuProcs = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const ev = runBattle(fenwuConfig(seed)).events;
      onFenwu += consumedOnFenwuHit(ev);
      fenwuProcs += ev.filter((e) => e.type === 'treasure_proc' && /奋武/.test(det(e))).length;
    }
    expect(fenwuProcs).toBeGreaterThan(0);
    expect(onFenwu).toBeGreaterThan(0);
  });

  it('标记不会无限期残留：施加数与消耗数基本闭合（差额只剩战斗末尾那一条）', () => {
    let inflicted = 0;
    let consumed = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const ev = runBattle(fenwuConfig(seed)).events;
      inflicted += ev.filter((e) => e.type === 'status_inflicted' && (e as { statusType?: string }).statusType === 'ignore_evasion').length;
      consumed += ev.filter((e) => e.type === 'status_expired' && (e as { statusType?: string }).statusType === 'ignore_evasion').length;
    }
    expect(inflicted).toBeGreaterThan(0);
    // 每场最多残留 1 条（最后一回合贴上、之后没有伤害）——远小于施加总数的 10%
    expect(inflicted - consumed).toBeLessThanOrEqual(20);
    expect((inflicted - consumed) / inflicted).toBeLessThan(0.1);
  });
});
