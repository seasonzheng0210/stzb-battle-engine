/**
 * 宝物锻造词条「藏锋」「善战」—— 2026-12-13 补齐的两条词条缺口。
 *
 * 背景：`AFFIXES` 38 条里只有这两条在 `MECHANICS` 没有实现，`buildTreasureStatuses`
 * 遇到没有实现的词条会**静默 `continue`**（不报错、不产生状态）—— 玩家锻出来等于没带。
 * 本文件锁住：① 两条词条都能产出状态；② 各自的触发口径正确；③ 接线点没被搬走。
 *
 *   · 藏锋：若本回合未进行普通攻击，下回合的首次普通攻击无视目标 10%~30% 的防御属性。
 *   · 善战：每造成一次攻击或策略伤害，自身攻击或策略伤害提高 2%，可叠加 3~7 次
 *     （层数上限取官方区间上限 7 —— `AffixDef` 只存每层数值，区间未结构化）。
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { consumeBasicIgnoreDef, dealStackBoostStatuses, hurtStackBoostStatuses } from '../src/engine/action/base';
import { getStatus, inflictStatus } from '../src/engine/action';
import { buildTreasureStatuses } from '../src/engine/treasure';
import { runBattle } from '../src/engine/combat';
import type { CombatContext } from '../src/engine/action';
import type { BattleConfig, BattleEvent, CreateStatus, General, Skill, Status, UnitState } from '../src/engine/types';
import { Rng } from '../src/engine/rng';

function makeUnit(id: string, side: 'my' | 'enemy' = 'my'): UnitState {
  return {
    general: {
      id, name: id, rarity: '5星', cost: 3, faction: '吴', tags: [],
      mutualExclusionGroup: null, troopType: 'archer', position: '前锋',
      attack: 100, defense: 100, strategy: 100, speed: 50, attackRange: 3,
      maxTroops: 10000, mainSkillName: '', mainSkillId: 'main_x', skillDesc: '',
      activeSkillIds: [], passiveSkillIds: [], commandSkillIds: [], pursuitSkillIds: [], morale: 100,
    },
    side, troops: 10000, alive: true, wounded: 0, totalDead: 0, statuses: [], preparations: [],
  } as unknown as UnitState;
}

function makeCtx(round = 2, seed = 1): CombatContext {
  return {
    rng: new Rng(seed), myTeam: [], enemyTeam: [], events: [], skills: new Map(),
    lockedCommands: [], stackBuffs: [], currentRound: round,
  } as unknown as CombatContext;
}

const CANG_FENG: CreateStatus = { type: 'basic_ignore_def', rate: 0.3, duration: 999 };

/** 造一件带指定锻造词条的宝物装配，拿到 `buildTreasureStatuses` 的产出 */
function statusesOfAffix(name: string, value: number) {
  const self = makeUnit('self').general;
  return buildTreasureStatuses({ treasureId: 1001, level: 10, affix: { name, value } }, self);
}

// ── 藏锋 ──────────────────────────────────────────────────────────────────────

describe('宝物词条 · 藏锋（上回合未普攻 → 本回合首次普攻无视防御）', () => {
  it('词条能产出 basic_ignore_def 状态（不再静默跳过）', () => {
    const out = statusesOfAffix('藏锋', 30);
    const hit = out.find((s) => s.create.type === 'basic_ignore_def');
    expect(hit, '藏锋 必须产出状态，产不出说明 MECHANICS 里又缺了').toBeDefined();
    expect((hit!.create as { rate: number }).rate).toBeCloseTo(0.3, 6);
    expect(hit!.sourceId).toContain('藏锋');
  });

  it('上回合未普攻 → 生效并记 usedRound；同回合第二次普攻不再吃', () => {
    const ctx = makeCtx(2);
    const u = makeUnit('a');
    u.basicAttackedLastRound = false;
    inflictStatus(ctx, u, CANG_FENG, 'passive', 'treasure:affix:藏锋', 'a');

    const first = consumeBasicIgnoreDef(ctx, u);
    expect(first).toBeCloseTo(0.3, 6);
    expect(getStatus(u, 'basic_ignore_def')!.usedRound).toBe(2);
    expect(consumeBasicIgnoreDef(ctx, u)).toBe(0); // 一次性
    expect(ctx.events.some((e) => e.type === 'status_changed' && /藏锋/.test(String((e as { detail?: string }).detail ?? '')))).toBe(true);
  });

  it('下一回合按条件重新生效（状态本体不被消耗）', () => {
    const ctx = makeCtx(2);
    const u = makeUnit('a');
    u.basicAttackedLastRound = false;
    inflictStatus(ctx, u, CANG_FENG, 'passive', 'treasure:affix:藏锋', 'a');
    expect(consumeBasicIgnoreDef(ctx, u)).toBeCloseTo(0.3, 6);

    ctx.currentRound = 3;
    expect(consumeBasicIgnoreDef(ctx, u)).toBeCloseTo(0.3, 6);
    expect(getStatus(u, 'basic_ignore_def')).toBeDefined();
  });

  it('上回合普攻过 → 不生效', () => {
    const ctx = makeCtx(2);
    const u = makeUnit('a');
    u.basicAttackedLastRound = true;
    inflictStatus(ctx, u, CANG_FENG, 'passive', 'treasure:affix:藏锋', 'a');
    expect(consumeBasicIgnoreDef(ctx, u)).toBe(0);
    expect(getStatus(u, 'basic_ignore_def')!.usedRound).toBeUndefined();
  });

  it('第 1 回合（没有「上回合」）→ 不生效', () => {
    const ctx = makeCtx(1);
    const u = makeUnit('a');
    // basicAttackedLastRound 为 undefined：战斗开始时本就没有上一回合
    inflictStatus(ctx, u, CANG_FENG, 'passive', 'treasure:affix:藏锋', 'a');
    expect(consumeBasicIgnoreDef(ctx, u)).toBe(0);
  });
});

// ── 善战 ──────────────────────────────────────────────────────────────────────

describe('宝物词条 · 善战（每造成一次伤害叠 1 层，上限 7 层）', () => {
  it('词条能产出带 dealStackPer 的增伤状态（层数上限 7）', () => {
    const out = statusesOfAffix('善战', 2);
    const hit = out.find((s) => s.create.type === 'damage_boost');
    expect(hit, '善战 必须产出状态').toBeDefined();
    const c = hit!.create as Extract<CreateStatus, { type: 'damage_boost' }>;
    expect(c.rate).toBeCloseTo(0.02, 6);
    expect(c.dealStackPer).toBeCloseTo(0.02, 6);
    expect(c.maxStacks).toBe(7);
    expect(c.direction).toBe('caused');
  });

  it('每造成一次伤害 +1 层，封顶 7 层后不再增加', () => {
    const ctx = makeCtx(2);
    const u = makeUnit('a');
    inflictStatus(ctx, u, { type: 'damage_boost', direction: 'caused', rate: 0.02, dealStackPer: 0.02, stacks: 1, maxStacks: 7, duration: 999 }, 'passive', 'treasure:affix:善战', 'a');
    const st = getStatus(u, 'damage_boost') as Extract<Status, { type: 'damage_boost' }>;
    expect(st.perStack).toBeCloseTo(0.02, 6);
    expect(st.stacksOnDeal).toBe(true);
    expect(st.stacks).toBe(1);

    for (let i = 0; i < 10; i++) dealStackBoostStatuses(ctx, u);
    expect(st.stacks).toBe(7);
    expect(st.rate).toBeCloseTo(0.14, 6); // 0.02 × 7
  });

  it('两条叠层钩子互不误触：造成伤害叠层不吃受击、受击叠层不吃造成伤害', () => {
    const ctx = makeCtx(2);
    const dealer = makeUnit('d');
    const hittee = makeUnit('h');
    inflictStatus(ctx, dealer, { type: 'damage_boost', direction: 'caused', rate: 0.02, dealStackPer: 0.02, stacks: 1, maxStacks: 7, duration: 999 }, 'passive', 'treasure:affix:善战', 'd');
    // 凤仪亭口径：受击叠层（无 stacksOnDeal）
    inflictStatus(ctx, hittee, { type: 'damage_boost', direction: 'caused', rate: 0.2, hurtStackPer: 0.2, stacks: 1, maxStacks: 4, duration: 999 }, 'command', 'fengyiting', 'h');

    const dSt = getStatus(dealer, 'damage_boost') as Extract<Status, { type: 'damage_boost' }>;
    const hSt = getStatus(hittee, 'damage_boost') as Extract<Status, { type: 'damage_boost' }>;

    hurtStackBoostStatuses(ctx, dealer);
    expect(dSt.stacks, '造成伤害叠层不该被受击钩子推动').toBe(1);

    dealStackBoostStatuses(ctx, hittee);
    expect(hSt.stacks, '受击叠层不该被造成伤害钩子推动').toBe(1);

    dealStackBoostStatuses(ctx, dealer);
    expect(dSt.stacks).toBe(2);
    hurtStackBoostStatuses(ctx, hittee);
    expect(hSt.stacks).toBe(2);
  });
});

// ── 整场战斗 ──────────────────────────────────────────────────────────────────

function unit(id: string, extra: Partial<General> = {}): General {
  return {
    id, name: id, rarity: '5星', cost: 3, faction: '汉', tags: [],
    mutualExclusionGroup: null, troopType: 'infantry', position: '大营',
    attack: 150, defense: 100, strategy: 80, speed: 60, attackRange: 5,
    maxTroops: 9000, mainSkillName: '', skillDesc: '', morale: 100,
    activeSkillIds: [], passiveSkillIds: [], commandSkillIds: [], pursuitSkillIds: [],
    ...extra,
  };
}

const detailOf = (e: BattleEvent) => String((e as { detail?: string }).detail ?? '');

describe('整场战斗 · 善战叠层真的会涨', () => {
  it('普攻持续造成伤害 → 层数逐级递增并封顶 7 层', () => {
    const cfg: BattleConfig = {
      myTeam: [unit('a', { treasure: { treasureId: 1001, level: 10, affix: { name: '善战', value: 2 } } })],
      enemyTeam: [unit('b', { faction: '魏', attack: 50, defense: 300, maxTroops: 90000 })],
      seed: 7,
      maxRounds: 8,
    };
    const layers = runBattle(cfg).events
      .filter((e) => e.type === 'status_changed' && detailOf(e).startsWith('造成的伤害提高至'))
      .map((e) => Number(/(\d+) 层/.exec(detailOf(e))?.[1] ?? 0));
    expect(layers.length).toBeGreaterThan(0);
    expect(Math.max(...layers)).toBe(7);
    // 逐级递增，不跳层、不越过上限
    for (let i = 1; i < layers.length; i++) expect(layers[i] - layers[i - 1]).toBeLessThanOrEqual(1);
  });
});

// ── 整场战斗 · 藏锋 ───────────────────────────────────────────────────────────

/**
 * 「某回合未普攻」的可控构造：注入一条 50% 发动率的主动战法，发动时**给自己**挂 `no_attack` 1 回合
 * （`canNormalAttackNow()` 因此返回 false → 该回合不普攻）。seed=4 下 R1 命中、R2 未命中，
 * 于是 R3 的首次普攻吃到藏锋。固定种子 + 固定战法表 → 断言的是确定行为，不是概率。
 */
const NO_ATK_SKILL = {
  id: 'tmp_no_atk', name: '测试封普攻', type: 'active', prepare: false, range: 5,
  triggerRate: 0.5, targetMode: 'random_single', targetSide: 'enemy', tags: [],
  output: [{ kind: 'inflict_status', target: 'self', status: { type: 'no_attack', duration: 1 } }],
} as unknown as Skill;

const cangfengConfig = (value: number | null): BattleConfig => ({
  myTeam: [
    unit('a', {
      activeSkillIds: ['tmp_no_atk'],
      ...(value == null ? {} : { treasure: { treasureId: 1001, level: 10, affix: { name: '藏锋', value } } }),
    }),
  ],
  enemyTeam: [unit('b', { faction: '魏', attack: 50, defense: 300, maxTroops: 90000 })],
  seed: 4,
  maxRounds: 3,
  skills: new Map([['tmp_no_atk', NO_ATK_SKILL]]),
});

describe('整场战斗 · 藏锋在「上回合未普攻」后的首次普攻生效', () => {
  it('该种子下恰好触发 1 次，且那次普攻伤害高于不带词条时', () => {
    const withCf = runBattle(cangfengConfig(30)).events;
    const plain = runBattle(cangfengConfig(null)).events;
    const cfIdx = withCf.findIndex((e) => e.type === 'status_changed' && /藏锋/.test(detailOf(e)));
    expect(cfIdx, '藏锋必须真的在整场战斗里触发一次（不触发说明条件字段没人写）').toBeGreaterThanOrEqual(0);

    // 藏锋事件在 dealAttack 内、attack_hit 之前 → 其后第一个 attack_hit 就是吃到减防的那次普攻
    const hitAIdx = withCf.findIndex((e, i) => i > cfIdx && e.type === 'attack_hit');
    expect(hitAIdx).toBeGreaterThan(cfIdx);
    const k = withCf.slice(0, hitAIdx).filter((e) => e.type === 'attack_hit').length;
    const hitA = withCf.filter((e) => e.type === 'attack_hit')[k];
    const hitB = plain.filter((e) => e.type === 'attack_hit')[k];
    expect(hitA.damage).toBeGreaterThan(hitB.damage);

    // 一次性：同一回合不会再触发第二次
    expect(withCf.filter((e) => e.type === 'status_changed' && /藏锋/.test(detailOf(e))).length).toBe(1);
  });
});

// ── 接线守卫（防止实现被搬走 / 条件字段改成没人写） ──────────────────────────
describe('接线守卫 · 藏锋', () => {
  it('普攻唯一结算点消费藏锋，且回写本回合普攻标记', () => {
    const hooks = readFileSync('src/engine/action/hooks.ts', 'utf8');
    const start = hooks.indexOf('function dealAttack(');
    expect(start).toBeGreaterThan(0);
    const body = hooks.slice(start, hooks.indexOf('/** 持续型急救受击触发', start));
    expect(body).toContain('consumeBasicIgnoreDef(ctx, unit)');
    expect(body).toContain('applyIgnoreDef(baseDef, cangfengIgnore)');
    expect(body).toContain('unit.basicAttackedThisRound = true');
  });

  it('回合开始清标记、回合末快照给下一回合', () => {
    const combat = readFileSync('src/engine/combat.ts', 'utf8');
    expect(combat).toContain('u.basicAttackedThisRound = false');
    expect(combat).toContain('u.basicAttackedLastRound = u.basicAttackedThisRound === true');
  });
});
