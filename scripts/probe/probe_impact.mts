/** 影响面量化：同批配装跑固定种子，「修复前/后」对比 dot_tick 次数与总伤害 */
import { runBattle } from '../../src/engine/combat';
import type { BattleConfig, General } from '../../src/engine/types';

function unit(id: string, extra: Partial<General> = {}): General {
  return { id, name: id, rarity: '5星', cost: 3, faction: '汉', tags: [], mutualExclusionGroup: null,
    troopType: 'infantry', position: '大营', attack: 300, defense: 100, strategy: 300, speed: 60,
    attackRange: 5, maxTroops: 90000, mainSkillName: '', skillDesc: '', morale: 100,
    activeSkillIds: [], passiveSkillIds: [], commandSkillIds: [], pursuitSkillIds: [], ...extra };
}

const cases: Array<[string, string, 'active' | 'command' | 'passive']> = [
  ['奇术折冲 40%·2T', 'qishu_zhechong', 'active'],
  ['破凰 45%·3T', 'po_huang', 'active'],
  ['黄天当立 35%·2T', 'huangtian_dangli', 'active'],
  ['未笄难言 40%·2T', 'weiji_nanyan', 'active'],
  ['匠心不竭 指挥·3段DoT', 'jiangxin_bujie', 'command'],
];

for (const [label, sid, kind] of cases) {
  let tick = 0, dmg = 0, inflic = 0;
  const N = 60;
  for (let seed = 1; seed <= N; seed++) {
    const extra: any = kind === 'active' ? { activeSkillIds: [sid], mainSkillId: sid }
      : kind === 'command' ? { commandSkillIds: [sid], mainSkillId: sid }
        : { passiveSkillIds: [sid], mainSkillId: sid };
    const ev = runBattle({ myTeam: [unit('a', extra)], enemyTeam: [unit('b', { faction: '魏', attack: 300, defense: 100, maxTroops: 900000 })], seed, maxRounds: 8 } as BattleConfig).events;
    tick += ev.filter((e) => e.type === 'dot_tick').length;
    dmg += ev.filter((e) => e.type === 'dot_tick').reduce((a, e) => a + Number((e as any).damage ?? 0), 0);
    inflic += ev.filter((e) => e.type === 'status_inflicted' && ['sorcery', 'burning', 'panic', 'unrest', 'curse'].includes((e as any).statusType)).length;
  }
  console.log(`${label.padEnd(24)} 施加 ${String(inflic).padStart(4)} | 跳伤 ${String(tick).padStart(4)} | 总伤 ${String(dmg).padStart(8)}`);
}
