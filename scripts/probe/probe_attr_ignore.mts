/**
 * 探针：属性四维（官方规则二：数值替换，效果更高的会保留）与
 *       无视规避（官方规则三：同类战法不叠加，先施加者生效）的现状行为。
 *
 * 官方原文（stzb.163.com《活用战法冲突规则助你出奇制胜》）：
 *   规则二 同类战法的增减属性效果，冲突规则是数值替换。
 *   规则三 同类战法的相同增益、减益和控制效果，冲突规则为不可叠加（后释放直接失效）。
 *   「同类战法」均指同为四大类战法（被动/指挥/主动/追击）中的一类。
 *
 * 机制码（src/data/mechanisms.ts 静态解析）：攻击提高 101 / 降低 201 ... 全部 conflictType 0（属性替换）；
 *   无视规避 515 = conflictType 3（不叠加·先施加者生效）。
 *
 * 只读，不写数据文件。
 */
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
const makeCtx = (round = 1): CombatContext => ({
  rng: new Rng(1), myTeam: [], enemyTeam: [], events: [], skills: new Map(),
  lockedCommands: [], stackBuffs: [], currentRound: round,
} as unknown as CombatContext);

/** 把 (战法类型, 战法 id, 状态) 依次施加到同一目标，返回目标身上的该类型实例 */
function applySeq(seq: Array<{ st: CreateStatus; stype: 'active' | 'command' | 'passive' | 'pursuit'; sid: string }>, key: StatusType) {
  const ctx = makeCtx();
  const c = makeUnit('c');
  const t = makeUnit('t', 'enemy');
  ctx.myTeam = [c]; ctx.enemyTeam = [t];
  for (const { st, stype, sid } of seq) inflictStatus(ctx, t, st, stype, sid, 'c');
  const inst = t.statuses.filter((s) => s.type === key);
  const evs = ctx.events.filter((e) => (e as any).statusType === key);
  return { inst, evs };
}

function show(label: string, seq: Parameters<typeof applySeq>[0], key: StatusType) {
  const { inst, evs } = applySeq(seq, key);
  const desc = inst
    .map((s) => {
      // percent 只存在于部分增减益变体上（morale_boost 等没有），必须 in 收窄再读
      const amt = 'amount' in s ? `amount=${s.amount}${'percent' in s && s.percent ? '%' : ''}` : '';
      const rem = 'remaining' in s ? `remaining=${s.remaining}` : '';
      return [amt, rem, `src=${s.sourceSkillId}`].filter(Boolean).join(' ');
    })
    .join(' | ');
  const conflicts = evs.filter((e) => e.type === 'status_conflict').map((e) => String((e as any).detail ?? ''));
  console.log(`${label}\n    实例 ${inst.length} 条：${desc || '(无)'}${conflicts.length ? `\n    冲突：${conflicts.join(' / ')}` : ''}`);
}

console.log('════ 一、属性四维（官方规则二：数值替换，效果更高的会保留）════');
console.log('\n-- 同大类·同为降低（数值为负，效果更强的 = 降幅更大）--');
show('A 指挥降攻 -20(3回合)  →  B 指挥降攻 -30(3回合)   【期望保留 -30】', [
  { st: { type: 'attack_buff', amount: -20, percent: true, duration: 3 } as CreateStatus, stype: 'command', sid: 'skill_A' },
  { st: { type: 'attack_buff', amount: -30, percent: true, duration: 3 } as CreateStatus, stype: 'command', sid: 'skill_B' },
], 'attack_buff');
show('A 指挥降攻 -30(3回合)  →  B 指挥降攻 -20(3回合)   【期望保留 -30，且不被刷新】', [
  { st: { type: 'attack_buff', amount: -30, percent: true, duration: 3 } as CreateStatus, stype: 'command', sid: 'skill_A' },
  { st: { type: 'attack_buff', amount: -20, percent: true, duration: 3 } as CreateStatus, stype: 'command', sid: 'skill_B' },
], 'attack_buff');

console.log('\n-- 同大类·同为提高（数值为正，效果更强的 = 数值更大）--');
show('A 指挥提攻 +20(2回合)  →  B 指挥提攻 +30(3回合)   【期望保留 +30、时长取新】', [
  { st: { type: 'attack_buff', amount: 20, percent: true, duration: 2 } as CreateStatus, stype: 'command', sid: 'skill_A' },
  { st: { type: 'attack_buff', amount: 30, percent: true, duration: 3 } as CreateStatus, stype: 'command', sid: 'skill_B' },
], 'attack_buff');
show('A 指挥提攻 +30(1回合)  →  B 指挥提攻 +20(9回合)   【期望保留 +30，时长仍 1（更弱者不得刷新）】', [
  { st: { type: 'attack_buff', amount: 30, percent: true, duration: 1 } as CreateStatus, stype: 'command', sid: 'skill_A' },
  { st: { type: 'attack_buff', amount: 20, percent: true, duration: 9 } as CreateStatus, stype: 'command', sid: 'skill_B' },
], 'attack_buff');
show('A 指挥提攻 +30(1回合)  →  B 指挥提攻 +30(9回合)   【同等：官方「更高的才保留」→ 不刷新】', [
  { st: { type: 'attack_buff', amount: 30, percent: true, duration: 1 } as CreateStatus, stype: 'command', sid: 'skill_A' },
  { st: { type: 'attack_buff', amount: 30, percent: true, duration: 9 } as CreateStatus, stype: 'command', sid: 'skill_B' },
], 'attack_buff');

console.log('\n-- 跨大类 + 异号（应共存，不受影响）--');
show('A 指挥提攻 +20  →  B 主动提攻 +30               【期望共存 2 条（不同大类）】', [
  { st: { type: 'attack_buff', amount: 20, percent: true, duration: 2 } as CreateStatus, stype: 'command', sid: 'skill_A' },
  { st: { type: 'attack_buff', amount: 30, percent: true, duration: 2 } as CreateStatus, stype: 'active', sid: 'skill_B' },
], 'attack_buff');
show('A 指挥降攻 -15  →  B 指挥提攻 +20（一减一增）    【期望共存 2 条（不同机制码 201 vs 101）】', [
  { st: { type: 'attack_buff', amount: -15 as number, percent: true, duration: 3 } as CreateStatus, stype: 'command', sid: 'skill_A' },
  { st: { type: 'attack_buff', amount: 20 as number, percent: true, duration: 2 } as CreateStatus, stype: 'command', sid: 'skill_B' },
], 'attack_buff');

console.log('\n════ 二、无视规避（官方规则三：同类战法不叠加，先施加者生效）════');
console.log('\n-- 引擎内四类真实来源：势无虚动(被动) / 缚父临危(主动) / 举抑臧否(主动) / 计险远近(指挥·窗口) --');
show('被动 势无虚动 → 主动 缚父临危                    【不同大类 → 期望共存】', [
  { st: { type: 'ignore_evasion', duration: 999 } as CreateStatus, stype: 'passive', sid: 'shiwu_xudong' },
  { st: { type: 'ignore_evasion', duration: 999 } as CreateStatus, stype: 'active', sid: 'fufu_linwei' },
], 'ignore_evasion');
show('主动 缚父临危 → 主动 举抑臧否（同大类）          【期望：先施加者生效，后者失效】', [
  { st: { type: 'ignore_evasion', duration: 999 } as CreateStatus, stype: 'active', sid: 'fufu_linwei' },
  { st: { type: 'ignore_evasion', duration: 999 } as CreateStatus, stype: 'active', sid: 'juyizangfou' },
], 'ignore_evasion');
show('指挥 计险远近(窗口999) → 指挥 另一指挥来源      【期望：先施加者生效】', [
  { st: { type: 'ignore_evasion', duration: 999, throughRound: 999 } as CreateStatus, stype: 'command', sid: 'jixian_yuanjin' },
  { st: { type: 'ignore_evasion', duration: 999 } as CreateStatus, stype: 'command', sid: 'other_command' },
], 'ignore_evasion');
