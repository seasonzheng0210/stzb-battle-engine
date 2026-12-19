/** 全量探针：68 种状态类型，同战法连施 3 次后实例数（>1 = 同源重复未合并） */
import { inflictStatus } from '../../src/engine/action';
import type { CombatContext } from '../../src/engine/action';
import type { CreateStatus, StatusType, UnitState } from '../../src/engine/types';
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
const makeCtx = (round = 1, seed = 1): CombatContext => ({
  rng: new Rng(seed), myTeam: [], enemyTeam: [], events: [], skills: new Map(),
  lockedCommands: [], stackBuffs: [], currentRound: round,
} as unknown as CombatContext);

// 每种状态的「最小可用 CreateStatus」：必须带该类型必需字段
const CREATES: Record<string, CreateStatus> = {
  confusion: { type: 'confusion', duration: 2 },
  rampage: { type: 'rampage', duration: 2 },
  cowardice: { type: 'cowardice', duration: 2 },
  hesitation: { type: 'hesitation', duration: 2 },
  evasion: { type: 'evasion', stacks: 1, duration: 2 } as any,
  evade_chance: { type: 'evade_chance', rate: 0.5, charges: 2, duration: 2 } as any,
  hurt_control: { type: 'hurt_control', rate: 0.5, controls: ['confusion'], charges: 2, duration: 2 } as any,
  combo: { type: 'combo', duration: 2 },
  attack_buff: { type: 'attack_buff', amount: 20, duration: 2 },
  defense_buff: { type: 'defense_buff', amount: 20, duration: 2 },
  strategy_buff: { type: 'strategy_buff', amount: 20, duration: 2 },
  speed_buff: { type: 'speed_buff', amount: 20, duration: 2 },
  damage_reduce: { type: 'damage_reduce', rate: 0.2, duration: 2 },
  damage_boost: { type: 'damage_boost', rate: 0.2, direction: 'caused', duration: 2 },
  avoid_charge: { type: 'avoid_charge', stacks: 2, perStackRate: 0.1, duration: 2 } as any,
  strategy_flux: { type: 'strategy_flux', low: 80, high: 150, mid: 115, convergeRounds: 3, duration: 2 } as any,
  damage_share: { type: 'damage_share', rate: 0.3, duration: 2 } as any,
  heal_boost: { type: 'heal_boost', rate: 0.2, duration: 2 },
  trigger_boost: { type: 'trigger_boost', rate: 0.1, duration: 2 },
  insight: { type: 'insight', duration: 2 },
  control_extend: { type: 'control_extend', charges: 2, duration: 2 } as any,
  control_immune: { type: 'control_immune', types: ['confusion'], duration: 2 } as any,
  no_retaliate: { type: 'no_retaliate', duration: 2 },
  hurt_stack: { type: 'hurt_stack', mode: 'reduce', perStack: 0.05, maxStacks: 5, duration: 2 } as any,
  hurt_evade_once: { type: 'hurt_evade_once', duration: 2 },
  treasure_basic_count: { type: 'treasure_basic_count', every: 2, perStack: 0.05, maxStacks: 5, duration: 2 } as any,
  treasure_basic_next: { type: 'treasure_basic_next', rate: 0.3, duration: 2 },
  treasure_basic_purge: { type: 'treasure_basic_purge', duration: 2 },
  heal_out_boost: { type: 'heal_out_boost', rate: 0.2, duration: 2 },
  heal_trigger_reduce: { type: 'heal_trigger_reduce', rate: 0.1, duration: 2 },
  treasure_after_main: { type: 'treasure_after_main', perStack: 0.05, maxStacks: 3, duration: 2 } as any,
  treasure_ally_active_heal: { type: 'treasure_ally_active_heal', every: 2, rate: 0.3, duration: 2 } as any,
  treasure_control_amplify: { type: 'treasure_control_amplify', rate: 0.2, duration: 2 },
  dot_tick_heal: { type: 'dot_tick_heal', rate: 0.2, duration: 2 },
  treasure_prepare_skip: { type: 'treasure_prepare_skip', atCast: 2, duration: 2 } as any,
  no_attack: { type: 'no_attack', duration: 2 },
  heal_low_troops: { type: 'heal_low_troops', perStep: 0.1, duration: 2 },
  treasure_extra_pursuit_target: { type: 'treasure_extra_pursuit_target', duration: 2 },
  treasure_basic_sweep: { type: 'treasure_basic_sweep', duration: 2 },
  treasure_main_boost_trigger: { type: 'treasure_main_boost_trigger', perCount: 0.01, layerSize: 0.3, duration: 2 } as any,
  treasure_attack_hit_charge: { type: 'treasure_attack_hit_charge', every: 4, rate: 0.2, range: 3, duration: 2 } as any,
  ignore_evasion_basic_boost: { type: 'ignore_evasion_basic_boost', threshold: 2.5, duration: 2 } as any,
  cowardice_immune: { type: 'cowardice_immune', duration: 2 },
  siege: { type: 'siege', duration: 2 },
  no_recover: { type: 'no_recover', duration: 2 },
  sorcery: { type: 'sorcery', duration: 2, rate: 100, growthRate: 1 },
  burning: { type: 'burning', duration: 2, rate: 100, growthRate: 1 },
  panic: { type: 'panic', duration: 2, rate: 100, growthRate: 1 },
  unrest: { type: 'unrest', duration: 2, rate: 100, sourceAttack: 100 },
  curse: { type: 'curse', duration: 2, rate: 100, growthRate: 1 },
  ignite: { type: 'ignite', duration: 2 } as any,
  split: { type: 'split', rate: 0.4, duration: 2 } as any,
  jump_prep: { type: 'jump_prep', duration: 2, rate: 0.5 },
  taunt: { type: 'taunt', duration: 2, targetId: '' } as any,
  counter: { type: 'counter', rate: 0.5, duration: 2 } as any,
  cover: { type: 'cover', duration: 2 },
  first_aid: { type: 'first_aid', healRate: 0.5, healGrowthRate: 0, triggerUpEvery: 0, triggerUpIncrement: 0, duration: 2 },
  rest: { type: 'rest', healRate: 0.5, duration: 2 } as any,
  morale_boost: { type: 'morale_boost', amount: 10, duration: 2 } as any,
  ignore_def: { type: 'ignore_def', rate: 0.3, duration: 2 } as any,
  range_buff: { type: 'range_buff', amount: 1, duration: 2 } as any,
  skill_range_buff: { type: 'skill_range_buff', amount: 1, duration: 2 } as any,
  priority: { type: 'priority', duration: 2 },
  repeat_strategy: { type: 'repeat_strategy', duration: 2 },
  retaliate: { type: 'retaliate', duration: 2, rate: 120, maxTriggers: 2 },
  pending_stacks: { type: 'pending_stacks', duration: 2 } as any,
  ignore_evasion: { type: 'ignore_evasion', duration: 2 },
  control_spread: { type: 'control_spread', duration: 2 },
};

const rows: Array<[string, number]> = [];
for (const [t, cs] of Object.entries(CREATES)) {
  const ctx = makeCtx();
  const c = makeUnit('c'); const tgt = makeUnit('t', 'enemy');
  ctx.myTeam = [c]; ctx.enemyTeam = [tgt];
  for (let i = 0; i < 3; i++) {
    try { inflictStatus(ctx, tgt, cs, 'active', 'same_skill', 'c'); } catch { break; }
  }
  rows.push([t, tgt.statuses.filter((s) => s.type === t).length]);
}
const multi = rows.filter(([, n]) => n > 1);
console.log(`共测 ${rows.length} 种状态；同战法连施 3 次后实例数 >1 的有 ${multi.length} 种：\n`);
for (const [t, n] of multi) console.log(`  ${t.padEnd(30)} ${n}`);
console.log('\n实例数 =1（正确合并/刷新）的：');
console.log('  ' + rows.filter(([, n]) => n === 1).map(([t]) => t).join(', '));
