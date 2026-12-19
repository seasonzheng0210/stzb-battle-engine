/**
 * 探针：援护 / 先手 的「同战法类型、不同战法」冲突现状（机制表 conflictType 3 = 先施加者生效）。
 * 只读，不写数据文件。
 */
import { inflictStatus } from '../../src/engine/action';
import type { CombatContext } from '../../src/engine/action';
import type { CreateStatus, UnitState } from '../../src/engine/types';
import { Rng } from '../../src/engine/rng';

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
const makeCtx = (): CombatContext => ({
  rng: new Rng(1), myTeam: [], enemyTeam: [], events: [], skills: new Map(),
  lockedCommands: [], stackBuffs: [], currentRound: 1,
} as unknown as CombatContext);

function caseOf(label: string, first: CreateStatus, second: CreateStatus, key: 'cover' | 'priority') {
  const ctx = makeCtx();
  const c = makeUnit('c'); const t = makeUnit('t', 'enemy');
  ctx.myTeam = [c]; ctx.enemyTeam = [t];
  inflictStatus(ctx, t, first, 'active', 'skill_A', 'c');
  inflictStatus(ctx, t, second, 'active', 'skill_B', 'c');
  const inst = t.statuses.filter((s) => s.type === key);
  const evs = ctx.events.filter((e) => (e as any).statusType === key);
  console.log(`${label}：实例数 ${inst.length}` +
    (key === 'cover' ? `，protectId=${inst.map((s) => (s as any).protectId ?? '(全体)').join(' / ')}` : '') +
    `，remaining=${inst.map((s) => ('remaining' in s ? s.remaining : '-')).join(' / ')}`);
  for (const e of evs) console.log('    ·', e.type, '|', String((e as any).detail ?? '').slice(0, 100));
}

console.log('== 援护（机制 504 · conflictType 3 先施加者生效）==');
caseOf('A(protectId=张三,3回合) → B(protectId=李四,3回合)',
  { type: 'cover', duration: 3, protectId: 'zhangsan' } as CreateStatus,
  { type: 'cover', duration: 3, protectId: 'lisi' } as CreateStatus, 'cover');

console.log('\n== 先手（机制 561 · conflictType 3 先施加者生效）==');
caseOf('A(2回合) → B(999回合)',
  { type: 'priority', duration: 2 } as CreateStatus,
  { type: 'priority', duration: 999 } as CreateStatus, 'priority');

console.log('\n== 对照：混乱（已知状态类，应被拒）==');
{
  const ctx = makeCtx();
  const c = makeUnit('c'); const t = makeUnit('t', 'enemy');
  ctx.myTeam = [c]; ctx.enemyTeam = [t];
  inflictStatus(ctx, t, { type: 'confusion', duration: 2 } as CreateStatus, 'active', 'skill_A', 'c');
  inflictStatus(ctx, t, { type: 'confusion', duration: 999 } as CreateStatus, 'active', 'skill_B', 'c');
  const inst = t.statuses.filter((s) => s.type === 'confusion');
  console.log(`混乱：实例数 ${inst.length}，remaining=${inst.map((s) => ('remaining' in s ? s.remaining : '-')).join('/')}`);
}
