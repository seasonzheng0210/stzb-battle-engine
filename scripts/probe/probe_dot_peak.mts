/** 严谨量化：按事件时间线推算「同源 DoT 实例同时存在数」峰值 + 跳伤/施加比 */
import { runBattle } from '../../src/engine/combat';
import type { BattleConfig, General } from '../../src/engine/types';

function unit(id: string, extra: Partial<General> = {}): General {
  return {
    id, name: id, rarity: '5星', cost: 3, faction: '汉', tags: [],
    mutualExclusionGroup: null, troopType: 'infantry', position: '大营',
    attack: 300, defense: 100, strategy: 300, speed: 60, attackRange: 5,
    maxTroops: 90000, mainSkillName: '', skillDesc: '', morale: 100,
    activeSkillIds: [], passiveSkillIds: [], commandSkillIds: [], pursuitSkillIds: [],
    ...extra,
  };
}

const cases: Array<[string, string, 'active' | 'command' | 'passive']> = [
  ['奇术折冲 40%·2T', 'qishu_zhechong', 'active'],
  ['破凰 45%·3T(带引爆)', 'po_huang', 'active'],
  ['黄天当立 35%·2T', 'huangtian_dangli', 'active'],
  ['未笄难言 40%·2T', 'weiji_nanyan', 'active'],
  ['蓄盈待竭·急救(active)', 'xuying_daijie', 'active'],
];

for (const [label, sid, kind] of cases) {
  let peakAll = 0, peakSeed = 0, rSum = 0;
  const N = 60;
  let applySum = 0, tickSum = 0;
  for (let seed = 1; seed <= N; seed++) {
    const extra: any = kind === 'active' ? { activeSkillIds: [sid], mainSkillId: sid }
      : kind === 'command' ? { commandSkillIds: [sid], mainSkillId: sid }
        : { passiveSkillIds: [sid], mainSkillId: sid };
    const cfg = {
      myTeam: [unit('a', extra)],
      enemyTeam: [unit('b', { faction: '魏', attack: 300, defense: 100, maxTroops: 900000 })],
      seed, maxRounds: 8,
    } as BattleConfig;
    const ev = runBattle(cfg).events;
    // 时间线推算「目标身上同源实例数」峰值（status_inflicted 后 +1；status_expired 后 −1）
    const statusKey = label.includes('急救') ? 'first_aid' : 'sorcery';
    let cur = 0, peak = 0;
    for (const e of ev) {
      const t = e.type as string;
      if (t === 'status_inflicted' && (e as any).statusType === statusKey) { cur += 1; peak = Math.max(peak, cur); }
      if (t === 'status_expired' && (e as any).statusType === statusKey) cur = Math.max(0, cur - 1);
    }
    applySum += ev.filter((e) => e.type === 'status_inflicted' && (e as any).statusType === statusKey).length;
    tickSum += ev.filter((e) => e.type === 'dot_tick' || e.type === 'heal').length;
    if (peak > peakAll) { peakAll = peak; peakSeed = seed; }
    rSum += Number((ev.find((e) => e.type === 'battle_end') as any)?.rounds ?? 0);
  }
  console.log(`${label.padEnd(22)} ${N}场：施加合计 ${applySum}（${(applySum / N).toFixed(2)}/场） | 同源实例峰值最高 ${peakAll}（seed=${peakSeed}） | 回合均 ${(rSum / N).toFixed(1)}`);
}
