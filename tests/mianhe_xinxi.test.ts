/**
 * 面和心阋（A 一类指挥·征服赛季市井）—— 2026-12-01 补录（面和豹纹刀前置）。
 *
 * 官方：scripts/skill_extra.json id 200881；文案《面和豹纹刀，脱胎换骨的体验！》（ds 69c1a838）。
 * 机制三件套：
 *  ① 阵营条件「我军 3 名武将阵营**不完全相同**」—— 第三种阵营谓词（≠合纵的两两不同、
 *     ≠桃园结义追加的全部相同）：faction 去重 ≥2 即满足；不满足 → 整次不生效（无 cast 事件）。
 *  ② 前 3 回合 自身及敌军群体（2 目标）围困（无法恢复兵力，`siege`）。
 *  ③ 前 3 回合 敌军**全体** 攻/防/谋 -25%（负值 *_buff，percent:true，满级）。
 */
import { describe, it, expect } from 'vitest';
import { triggerCommandSkills, type CombatContext } from '../src/engine/action';
import type { General, Position, Skill, UnitState } from '../src/engine/types';
import { SKILL_REGISTRY } from '../src/data/skills';
import { Rng } from '../src/engine/rng';

function general(id: string, position: Position, faction: string, patch: Partial<General> = {}): General {
  return {
    id,
    name: id,
    rarity: '5星',
    cost: 3,
    faction,
    tags: [],
    mutualExclusionGroup: null,
    troopType: 'cavalry',
    position,
    attack: 90,
    defense: 80,
    strategy: 95,
    speed: 90,
    attackRange: 5,
    maxTroops: 10000,
    mainSkillName: '',
    skillDesc: '',
    activeSkillIds: [],
    passiveSkillIds: [],
    commandSkillIds: [],
    pursuitSkillIds: [],
    morale: 100,
    ...patch,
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
  };
}

function makeCtx(my: UnitState[], enemy: UnitState[], seed = 11): CombatContext {
  return {
    rng: new Rng(seed),
    myTeam: my,
    enemyTeam: enemy,
    events: [],
    skills: new Map<string, Skill>(Object.entries(SKILL_REGISTRY)),
    lockedCommands: [],
    stackBuffs: [],
    currentRound: 1,
  };
}

const mianhe = () => SKILL_REGISTRY['mianhe_xinxi'] as Skill;

/** 我方三将：曹纯(魏) 张辽(魏) 文鸯(吴) —— 阵营不完全相同 → 满足 */
function fieldWeiWeiWu(): { ctx: CombatContext; caster: UnitState; enemies: UnitState[] } {
  const c1 = unit(general('caochun', '前锋', '魏', { commandSkillIds: ['mianhe_xinxi'] }), 'my');
  const c2 = unit(general('zhangliao', '中军', '魏'), 'my');
  const c3 = unit(general('wenyang', '大营', '吴'), 'my');
  const ctx = makeCtx([c1, c2, c3], [
    unit(general('e1', '前锋', '蜀'), 'enemy'),
    unit(general('e2', '中军', '蜀'), 'enemy'),
    unit(general('e3', '大营', '蜀'), 'enemy'),
  ]);
  return { ctx, caster: c1, enemies: ctx.enemyTeam };
}

/** 断言用视图：Status 联合太宽，这里只读断言关心的字段（remaining/amount/percent） */
type StatusView = { type: string; remaining: number; amount?: number; percent?: boolean };
const statusesOf = (u: UnitState, type: string): StatusView[] =>
  u.statuses.filter((s) => s.type === type) as unknown as StatusView[];
const casts = (ctx: CombatContext) => ctx.events.filter((e) => e.type === 'skill_cast' && (e as { skillId?: string }).skillId === 'mianhe_xinxi');

describe('面和心阋（赛季战法补录）', () => {
  it('三将阵营不完全相同（魏魏吴）→ 生效：自身围困 + 敌军群体 2 目标围困 + 敌军全体三属性 -25%', () => {
    const { ctx, caster, enemies } = fieldWeiWeiWu();
    triggerCommandSkills(ctx, caster);

    // cast 事件存在
    expect(casts(ctx).length).toBe(1);

    // ① 自身围困（无法恢复兵力）3 回合
    expect(statusesOf(caster, 'siege').length).toBe(1);
    expect(statusesOf(caster, 'siege')[0]!.remaining).toBe(3);

    // ② 敌军群体恰好 2 个目标围困 3 回合
    const sieged = enemies.filter((e) => statusesOf(e, 'siege').length > 0);
    expect(sieged.length).toBe(2);
    for (const e of sieged) expect(statusesOf(e, 'siege')[0]!.remaining).toBe(3);

    // ③ 敌军全体 攻/防/谋 -25%（percent 负值，3 回合）
    for (const e of enemies) {
      const atk = statusesOf(e, 'attack_buff');
      const def = statusesOf(e, 'defense_buff');
      const strat = statusesOf(e, 'strategy_buff');
      expect(atk.some((s) => s.amount === -25 && (s as { percent?: boolean }).percent === true && s.remaining === 3)).toBe(true);
      expect(def.some((s) => s.amount === -25 && (s as { percent?: boolean }).percent === true && s.remaining === 3)).toBe(true);
      expect(strat.some((s) => s.amount === -25 && (s as { percent?: boolean }).percent === true && s.remaining === 3)).toBe(true);
    }
  });

  it('三将阵营全部相同（魏魏魏）→ 整次不生效（无 cast、无围困、无属性降低）', () => {
    const ctx = makeCtx(
      [
        unit(general('w1', '前锋', '魏', { commandSkillIds: ['mianhe_xinxi'] }), 'my'),
        unit(general('w2', '中军', '魏'), 'my'),
        unit(general('w3', '大营', '魏'), 'my'),
      ],
      [
        unit(general('e1', '前锋', '蜀'), 'enemy'),
        unit(general('e2', '中军', '蜀'), 'enemy'),
        unit(general('e3', '大营', '蜀'), 'enemy'),
      ],
    );
    const caster = ctx.myTeam[0]!;
    triggerCommandSkills(ctx, caster);

    expect(casts(ctx).length).toBe(0);
    expect(statusesOf(caster, 'siege').length).toBe(0);
    for (const e of ctx.enemyTeam) {
      expect(statusesOf(e, 'siege').length).toBe(0);
      expect(statusesOf(e, 'attack_buff').length).toBe(0);
      expect(statusesOf(e, 'defense_buff').length).toBe(0);
      expect(statusesOf(e, 'strategy_buff').length).toBe(0);
    }
  });

  it('两名不同阵营即满足（魏魏汉，官方「不完全相同」≠「两两不同」）', () => {
    const ctx = makeCtx(
      [
        unit(general('w1', '前锋', '魏', { commandSkillIds: ['mianhe_xinxi'] }), 'my'),
        unit(general('w2', '中军', '魏'), 'my'),
        unit(general('h1', '大营', '汉'), 'my'),
      ],
      [
        unit(general('e1', '前锋', '蜀'), 'enemy'),
        unit(general('e2', '中军', '蜀'), 'enemy'),
        unit(general('e3', '大营', '蜀'), 'enemy'),
      ],
    );
    triggerCommandSkills(ctx, ctx.myTeam[0]!);
    expect(casts(ctx).length).toBe(1);
    expect(ctx.enemyTeam.filter((e) => statusesOf(e, 'siege').length > 0).length).toBe(2);
  });
});
