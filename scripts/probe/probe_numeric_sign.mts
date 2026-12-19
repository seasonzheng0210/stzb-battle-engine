/**
 * 探针：其它「数值档」状态在**同号负值**下的比较方向（排查属性四维同类 bug 是否扩散）。
 *
 * 背景：属性四维旧实现用裸值比大小，降属性（负 amount）方向整体反了 —— 更弱的减益把更强的顶掉。
 * 同一段 `incomingVal > curVal` 逻辑还服务于 damage_boost / damage_reduce / heal_boost / morale_boost…
 * 本探针逐一验证这些类型在**负值（反向效果）**下是否也反了。
 *
 * 只读，不写数据文件。
 */
import { inflictStatus } from '../../src/engine/action';
import type { CombatContext } from '../../src/engine/action';
import type { CreateStatus, UnitState } from '../../src/engine/types';
import { Rng } from '../../src/engine/rng';

function u(id: string, side: 'my' | 'enemy' = 'my'): UnitState {
  return {
    general: {
      id, name: id, rarity: '5星', cost: 3, faction: '吴', tags: [], mutualExclusionGroup: null,
      troopType: 'archer', position: '前锋', attack: 100, defense: 100, strategy: 100, speed: 50,
      attackRange: 3, maxTroops: 10000, mainSkillName: '', skillId: 'm', mainSkillId: 'm',
      skillDesc: '', activeSkillIds: [], passiveSkillIds: [], commandSkillIds: [], pursuitSkillIds: [],
      morale: 100,
    },
    side, troops: 10000, alive: true, wounded: 0, totalDead: 0, statuses: [], preparations: [],
  } as unknown as UnitState;
}
const mk = (): CombatContext => ({
  rng: new Rng(1), myTeam: [], enemyTeam: [], events: [], skills: new Map(),
  lockedCommands: [], stackBuffs: [], currentRound: 1,
} as unknown as CombatContext);

function test(label: string, a: CreateStatus, b: CreateStatus, key: string, field: string, expectStronger: number) {
  const ctx = mk();
  const c = u('c');
  const t = u('t', 'enemy');
  ctx.myTeam = [c]; ctx.enemyTeam = [t];
  inflictStatus(ctx, t, a, 'command', 'skill_A', 'c');
  inflictStatus(ctx, t, b, 'command', 'skill_B', 'c');
  const list = t.statuses.filter((s) => s.type === key);
  const vals = list.map((s) => (s as unknown as Record<string, number>)[field]);
  const got = vals[0];
  const ok = vals.length === 1 && got === expectStronger;
  console.log(
    `${ok ? '✓' : '✗'} ${label.padEnd(44)} 实例 ${list.length} ${field}=${JSON.stringify(vals)}` +
    `  期望保留 ${expectStronger}（更强）src=${list.map((s) => s.sourceSkillId).join(',')}`
  );
}

console.log('== 同大类·同号负值：「效果更强」（对施加者更有利）= 绝对值更大 ==');
test('damage_boost(taken) −30% → −20%  弱者不得覆盖强者',
  { type: 'damage_boost', rate: -0.30, direction: 'taken', duration: 3 } as CreateStatus,
  { type: 'damage_boost', rate: -0.20, direction: 'taken', duration: 3 } as CreateStatus,
  'damage_boost', 'rate', -0.30);
test('damage_boost(taken) −20% → −30%  强者应替换',
  { type: 'damage_boost', rate: -0.20, direction: 'taken', duration: 3 } as CreateStatus,
  { type: 'damage_boost', rate: -0.30, direction: 'taken', duration: 3 } as CreateStatus,
  'damage_boost', 'rate', -0.30);
test('damage_reduce 0.30 → 0.20（正值减伤，越大越强）',
  { type: 'damage_reduce', rate: 0.30, duration: 3 } as CreateStatus,
  { type: 'damage_reduce', rate: 0.20, duration: 3 } as CreateStatus,
  'damage_reduce', 'rate', 0.30);
test('heal_boost −0.30 → −0.20（受到恢复降低，越负越强）',
  { type: 'heal_boost', rate: -0.30, duration: 3 } as CreateStatus,
  { type: 'heal_boost', rate: -0.20, duration: 3 } as CreateStatus,
  'heal_boost', 'rate', -0.30);
// 士气按设计**不参与冲突**：登记 `independent`，由 effectiveMorale 逐实例相加（故 2 条是正确的，非 bug）
{
  const ctx = mk(); const c = u('c'); const t = u('t', 'enemy');
  ctx.myTeam = [c]; ctx.enemyTeam = [t];
  inflictStatus(ctx, t, { type: 'morale_boost', amount: -30, duration: 3 } as CreateStatus, 'command', 'skill_A', 'c');
  inflictStatus(ctx, t, { type: 'morale_boost', amount: -20, duration: 3 } as CreateStatus, 'command', 'skill_B', 'c');
  const list = t.statuses.filter((x) => x.type === 'morale_boost');
  console.log(`${list.length === 2 ? '✓' : '✗'} morale_boost −30 → −20（按设计不冲突、逐实例相加）实例 ${list.length}，期望 2`);
}
test('ignore_def 0.30 → 0.20',
  { type: 'ignore_def', rate: 0.30, duration: 3 } as CreateStatus,
  { type: 'ignore_def', rate: 0.20, duration: 3 } as CreateStatus,
  'ignore_def', 'rate', 0.30);

console.log('\n== 对照：属性四维（已修）==');
test('attack_buff −30 → −20',
  { type: 'attack_buff', amount: -30, percent: true, duration: 3 } as CreateStatus,
  { type: 'attack_buff', amount: -20, percent: true, duration: 3 } as CreateStatus,
  'attack_buff', 'amount', -30);
