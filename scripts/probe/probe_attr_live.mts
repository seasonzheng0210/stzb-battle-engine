/**
 * 探针：属性四维「数值替换」口径在**整场战斗**里的影响（修复前 / 修复后对比）。
 *
 * 布阵思路：让同一目标同时吃到「同大类（指挥）、同向」的两条属性效果 —— 官方规则二说这是
 * 「同类战法的增减属性效果，数值替换，效果更高的会保留」。
 *
 * 只读，不写数据文件。
 */
import { runBattle } from '../../src/engine/combat';
import type { BattleConfig, BattleEvent, General } from '../../src/engine/types';

function unit(id: string, extra: Partial<General> = {}): General {
  return {
    id, name: id, rarity: '5星', cost: 3, faction: '汉', tags: [],
    mutualExclusionGroup: null, troopType: 'infantry', position: '大营',
    attack: 200, defense: 200, strategy: 200, speed: 80, attackRange: 5,
    maxTroops: 30000, mainSkillName: '', skillDesc: '', morale: 100,
    activeSkillIds: [], passiveSkillIds: [], commandSkillIds: [], pursuitSkillIds: [],
    ...extra,
  };
}
const det = (e: BattleEvent) => String((e as { detail?: string }).detail ?? '');

/** 从事件流里抽出某属性类型的全部冲突记录（去重后按出现计数） */
function attrConflicts(ev: BattleEvent[], st: string) {
  const rows = ev
    .filter((e) => e.type === 'status_conflict' && (e as { statusType?: string }).statusType === st)
    .map(det);
  const tally = new Map<string, number>();
  for (const r of rows) tally.set(r, (tally.get(r) ?? 0) + 1);
  return tally;
}

const cases: Array<{
  label: string;
  expect: string;
  my: Partial<General>[];
  enemy: Partial<General>[];
  stat: string;
}> = [
  {
    label: '指挥降攻：俭仪蹈和(−100%) + 魏武之世(−15%)  同时作用于我军',
    expect: '最终应保留 −100（降幅更大者），不能被 −15 顶掉',
    // 敌军：两个指挥降属性战法，都打我军的攻击
    enemy: [
      { name: '荀彧', mainSkillId: 'jianyi_daohe', commandSkillIds: ['jianyi_daohe'] },
      { name: '曹操', mainSkillId: 'weiwu_zhishi', commandSkillIds: ['weiwu_zhishi'] },
    ],
    my: [{ name: '甲' }],
    stat: 'attack_buff',
  },
  {
    label: '指挥降谋略：持玺兴兵(−30%) + 魏武之世(−15%)',
    expect: '最终应保留 −30',
    enemy: [
      { name: '荀彧', mainSkillId: 'chixi_xingbing', commandSkillIds: ['chixi_xingbing'] },
      { name: '曹操', mainSkillId: 'weiwu_zhishi', commandSkillIds: ['weiwu_zhishi'] },
    ],
    my: [{ name: '甲' }],
    stat: 'strategy_buff',
  },
  {
    label: '指挥提谋略：远攻秘策(+20%) + 衡轭(+50%)',
    expect: '最终应保留 +50',
    my: [
      { name: '乙', mainSkillId: 'yuangong_mice', commandSkillIds: ['yuangong_mice'] },
      { name: '丙', mainSkillId: 'henge', commandSkillIds: ['henge'] },
    ],
    enemy: [{ name: '甲' }],
    stat: 'strategy_buff',
  },
];

const N = 20;
for (const c of cases) {
  console.log(`\n===== ${c.label}`);
  console.log(`      期望：${c.expect}`);
  const tally = new Map<string, number>();
  for (let seed = 1; seed <= N; seed++) {
    const cfg = {
      myTeam: [unit('m1', c.my[0]), ...(c.my[1] ? [unit('m2', c.my[1])] : [])],
      enemyTeam: [unit('e1', { faction: '魏', ...c.enemy[0] }), ...(c.enemy[1] ? [unit('e2', { faction: '魏', ...c.enemy[1] })] : [])],
      seed, maxRounds: 8,
    } as BattleConfig;
    const ev = runBattle(cfg).events;
    for (const [k, v] of attrConflicts(ev, c.stat)) tally.set(k, (tally.get(k) ?? 0) + v);
  }
  if (tally.size === 0) console.log(`      （${N} 场无同类属性冲突记录）`);
  for (const [k, v] of [...tally.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)) {
    console.log(`      ×${String(v).padStart(4)}  ${k.slice(0, 110)}`);
  }
}
