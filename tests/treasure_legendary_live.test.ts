import { describe, expect, it } from 'vitest';
import { runBattle } from '../src/engine/combat';
import type { BattleConfig, BattleEvent, General } from '../src/engine/types';

/**
 * 11/4 甘肃博物馆联动四件（天问 / 山君 / 镂影 / 奋髯）三阶特技的**整场战斗**验证。
 *
 * `treasure_mechanics.test.ts` 验的是原语本身（构造 CombatContext 直接调），本文件验的是
 * 它们接进 `runBattle` 之后在真实对局里是否真的按官方口径发挥作用 —— 两者不是重复：
 * 单测能过、接线接错位置仍然会在整场战斗里失效（虎啸曾漏在 `inflictStatus` 出口之外）。
 *
 * 用**固定种子**而非随机：断言的是「这套引擎 + 这组官方数据在该种子下的确定行为」，
 * 换实现就会红，但不会因为随机数抖动而 flaky。
 */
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

/** 敌方靶子：低攻击、厚血、无控制免疫 —— 保证 8 回合打满，不被提前打死 */
const dummyFoe = (extra: Partial<General> = {}) =>
  unit('b', { faction: '魏', attack: 50, defense: 300, maxTroops: 90000, ...extra });

const detailOf = (e: BattleEvent) => String((e as { detail?: string }).detail ?? '');
const events = (cfg: BattleConfig) => runBattle(cfg).events;

/** 取某类宝物触发的 detail 文本；`re` 用于筛具体特技（奋武 / 时长延长 …） */
const procs = (cfg: BattleConfig, re: RegExp) =>
  events(cfg)
    .filter((e) => e.type === 'treasure_proc')
    .map(detailOf)
    .filter((d) => re.test(d));

// ── 奋武（奋髯 1135）：普攻增伤 > 250% 时无视规避 ────────────────────────────

/**
 * 攒到 250% 以上的官方配装：血溅黄砂（攻击|无 +120%）+ 火兽冲锋（全域|普通 +80%）
 * + 激昂（全域|无，30% 几率 +60%）+ 火兽冲锋自身每回合 50% 的 +160%。
 * 对面带磐阵善守（前 4 回合每回合给我军单体规避 1 层），单武将队伍 → 必然给自己。
 */
const fenwuConfig = (seed: number): BattleConfig => ({
  myTeam: [
    unit('a', {
      mainSkillId: 'xuejian_huangsha',
      passiveSkillIds: ['xuejian_huangsha', 'huoshou_chongfeng', 'ji_ang'],
      treasure: { treasureId: 1135, level: 10 },
    }),
  ],
  enemyTeam: [
    dummyFoe({
      attack: 55, defense: 400, maxTroops: 90000,
      commandSkillIds: ['panzhen_shanshou'],
      mainSkillId: 'panzhen_shanshou',
    }),
  ],
  seed,
  maxRounds: 8,
});

describe('整场战斗 · 奋武（奋髯）无视规避', () => {
  it('增伤过阈值的那几次普攻既不进规避判定、也不消耗敌方规避层', () => {
    const cfg = fenwuConfig(11);
    const ev = events(cfg);
    const fenwu = ev.filter((e) => e.type === 'treasure_proc' && /奋武/.test(detailOf(e)));
    const blocked = ev.filter((e) => e.type === 'evasion_blocked');

    // 对面确实在规避（否则「无视规避」无从谈起）
    expect(blocked.length).toBeGreaterThan(0);
    expect(fenwu.length).toBeGreaterThan(0);

    // 关键：我方 8 回合各 1 次普攻，每次要么被规避（4 次）要么打出伤害（4 次奋武），
    // 两类事件**互斥不重叠** —— 这正说明奋武走的是「跳过判定」而非「先消耗再命中」。
    expect(fenwu.length + blocked.length).toBe(8);

    // 阈值判定方向：每一次触发都必须真的超过 250%（官方「大于」）
    for (const e of fenwu) {
      const pct = Number((detailOf(e).match(/增伤 (\d+)%/) ?? [])[1]);
      expect(pct).toBeGreaterThan(250);
    }
  });

  it('同种配装在增伤未过阈值时照常被规避（阈值不是恒生效）', () => {
    // 只留血溅黄砂 120%（火兽冲锋自带每回合 50% 的 +160%，留着就会撞线）→ 永远够不到 250%
    const cfg = fenwuConfig(11);
    cfg.myTeam[0].passiveSkillIds = ['xuejian_huangsha'];
    const ev = events(cfg);
    expect(ev.filter((e) => e.type === 'treasure_proc' && /奋武/.test(detailOf(e)))).toHaveLength(0);
    // 但磐阵给的规避确实吃掉了普攻
    expect(ev.filter((e) => e.type === 'evasion_blocked').length).toBeGreaterThan(0);
  });
});

// ── 观星（天问 1129）：首次主战法施加的犹豫 40% 几率 +1 回合 ─────────────────

const guanxingConfig = (seed: number, extra: Partial<General> = {}): BattleConfig => ({
  myTeam: [unit('a', { treasure: { treasureId: 1129, level: 10 }, ...extra })],
  enemyTeam: [dummyFoe()],
  seed,
  maxRounds: 8,
});

describe('整场战斗 · 观星（天问）概率延长控制', () => {
  it('主战法施加的犹豫被延长时，时长从 1 变 2 且战报可追溯', () => {
    const cfg = guanxingConfig(7, {
      mainSkillId: 'zhongke_menglie', activeSkillIds: ['zhongke_menglie'],
    });
    const ext = procs(cfg, /时长延长/);
    expect(ext).toHaveLength(1); // charges = 1，一场只给首次机会
    expect(ext[0]).toContain('1 → 2 回合');
    expect(ext[0]).toContain('犹豫');
  });

  it('主战法施加的是混乱时不延长（官方只写「犹豫」）', () => {
    const cfg = guanxingConfig(7, {
      mainSkillId: 'shangjiang_panfeng', activeSkillIds: ['shangjiang_panfeng'],
    });
    expect(procs(cfg, /时长延长/)).toHaveLength(0);
  });

  it('犹豫来自学习战法（非主战法）时不延长', () => {
    const cfg = guanxingConfig(7, {
      mainSkillId: 'ji_ang', passiveSkillIds: ['ji_ang'], activeSkillIds: ['zhongke_menglie'],
    });
    expect(procs(cfg, /时长延长/)).toHaveLength(0);
  });

  it('大量对局里的触发比例落在官方 40% 附近，且每场至多一次', () => {
    let applied = 0;
    let extended = 0;
    let maxPerBattle = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const cfg = guanxingConfig(seed, {
        mainSkillId: 'zhongke_menglie', activeSkillIds: ['zhongke_menglie'],
      });
      const ev = events(cfg);
      const hits = ev.filter((e) => e.type === 'status_inflicted' && /犹豫/.test(detailOf(e)));
      const ext = ev.filter((e) => e.type === 'treasure_proc' && /时长延长/.test(detailOf(e)));
      if (hits.length) applied++;
      if (ext.length) extended++;
      maxPerBattle = Math.max(maxPerBattle, ext.length);
    }
    expect(applied).toBeGreaterThan(50); // 主战法 50% 发动率，60 场几乎场场能施加
    expect(maxPerBattle).toBe(1); // charges = 1 → 不会一场延长多次
    const rate = extended / applied;
    expect(rate).toBeGreaterThan(0.15);
    expect(rate).toBeLessThan(0.65);
  });
});
