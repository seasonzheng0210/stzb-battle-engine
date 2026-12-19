/**
 * 探针：「缚父临危」的消耗制无视规避标记，到底在哪类伤害上被消耗？
 *
 * 事件顺序（dealAttack）：status_expired(ignore_evasion) → treasure_proc(奋武) → attack_hit
 * 所以对每条 status_expired(ignore_evasion) 往后扫，若在下一个 attack_hit 之前出现奋武 proc，
 * 就是「这一次普攻本来就要无视规避，标记仍被用掉」。修复前该数字必然为 0（旁路跳过整段）。
 * 只读，不写数据文件。
 */
import { runBattle } from '../../src/engine/combat';
import type { BattleConfig, BattleEvent, General } from '../../src/engine/types';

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

const N = 200;
let inflicted = 0, consumed = 0, fenwuProcs = 0, onFenwu = 0, onPlain = 0, leftover = 0;
for (let seed = 1; seed <= N; seed++) {
  const cfg = {
    myTeam: [
      // a = 吕布：只带增伤被动 + 奋武宝物，唯一伤害来源是普攻
      unit('a', {
        name: '吕布',
        mainSkillId: 'xuejian_huangsha',
        passiveSkillIds: ['xuejian_huangsha', 'huoshou_chongfeng', 'ji_ang'],
        treasure: { treasureId: 1135, level: 10 },
      }),
      // b = 缚父临危持有者：只负责把「下次伤害无视规避」贴到 a 身上
      unit('b', { attack: 10, mainSkillId: 'fufu_linwei', activeSkillIds: ['fufu_linwei'] }),
    ],
    enemyTeam: [
      unit('c', { faction: '魏', attack: 5, defense: 300, maxTroops: 900000, commandSkillIds: ['panzhen_shanshou'] }),
    ],
    seed,
    maxRounds: 8,
  } as BattleConfig;
  const ev: BattleEvent[] = runBattle(cfg).events;
  const inf = ev.filter((e) => e.type === 'status_inflicted' && (e as any).statusType === 'ignore_evasion').length;
  const exp = ev.filter((e) => e.type === 'status_expired' && (e as any).statusType === 'ignore_evasion').length;
  inflicted += inf; consumed += exp; leftover += inf - exp;
  fenwuProcs += ev.filter((e) => e.type === 'treasure_proc' && /奋武/.test(det(e))).length;

  for (let i = 0; i < ev.length; i++) {
    const e = ev[i];
    if (e.type !== 'status_expired' || (e as any).statusType !== 'ignore_evasion') continue;
    let fenwuNear = false;
    // 修复后「消耗标记」与「奋武 proc」是**紧邻两步**（同一分支内），窗口收紧到 2 条事件
    for (let j = i + 1; j <= Math.min(ev.length - 1, i + 2); j++) {
      const n = ev[j];
      if (n.type === 'treasure_proc' && /奋武/.test(det(n))) fenwuNear = true;
      if (n.type === 'attack_hit') break;
      if (n.type === 'status_expired') break;
    }
    if (fenwuNear) onFenwu += 1; else onPlain += 1;
  }
}
console.log(`奋武触发的普攻 ${fenwuProcs} 次`);
console.log(`无视规避标记：施加 ${inflicted} / 消耗 ${consumed}（战后白留 ${leftover}）`);
console.log(`  · 在「本次已因奋武无视规避」的普攻上被消耗：${onFenwu} 次`);
console.log(`  · 在普通伤害上被消耗：${onPlain} 次`);
