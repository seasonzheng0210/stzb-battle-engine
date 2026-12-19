/**
 * 探查绮阁飘香（西施）所需原语：
 *   ① 每回合以损失自身一定兵力为代价（自损兵力）
 *   ② 敌军当前兵力最高的单体，攻击/谋略/防御属性下降 6%（受谋略，可叠加，持续至战斗结束）
 *   ③ 当该武将谋略属性低于自身时，令其下一次造成的攻击或策略伤害大幅度降低
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const types = fs.readFileSync(path.join(root, 'src/engine/types.ts'), 'utf8');
const act = fs.readFileSync(path.join(root, 'src/engine/action.ts'), 'utf8');

console.log('=== ① 自损兵力（自身损失 troops）===');
for (const kw of ['self_damage', 'loseTroops', 'selfLoss', 'troopCost', 'costTroops',
  'consumeTroops', 'self_hp_cost']) {
  const n = (types.match(new RegExp(kw, 'g')) || []).length;
  if (n) console.log('  ' + kw + ': ' + n);
}
// 通用：有没有「对自身造成伤害」这种输出
console.log('  输出 kind 全集里与自损相关的:');
const kinds = [...new Set((types.match(/kind: '[a-z_]+'/g) || []))].sort();
console.log('   ', kinds.join(' '));

console.log('');
console.log('=== ② 属性加成可叠加（stack: true）===');
const st = types.match(/type: 'attack_buff';[^\n]*/);
if (st) console.log('  attack_buff 支持 stack:', st[0].includes('stack'));

console.log('');
console.log('=== ③ 「下一次伤害大幅降低」的现成机制 ===');
for (const kw of ['markCausedReduce', 'markTakenBoost', 'requireTargetStrategyBelowSelf',
  'damage_boost']) {
  console.log('  ' + kw + ': ' + (types.match(new RegExp(kw, 'g')) || []).length);
}
console.log('');
console.log('=== markCausedReduce 定义（下次造成伤害大幅降低）===');
const mc = types.match(/markCausedReduce\?:[\s\S]{0,700}/);
if (mc) console.log(mc[0].split('\n').slice(0, 18).map((l) => '  ' + l).join('\n'));

console.log('');
console.log('=== ④ 「每回合」重复的自损：roundStartRepeat 能否对自身输出 ===');
const rs = types.match(/export interface RoundStartRepeat[\s\S]{0,900}/);
if (rs) console.log(rs[0].split('\n').slice(0, 20).map((l) => '  ' + l).join('\n'));

console.log('');
console.log('=== ⑤ highest_troops_enemy（敌军当前兵力最高单体）===');
console.log('  types.ts 里有:', /highest_troops_enemy/.test(types));
const ht = act.match(/case 'highest_troops_enemy'[\s\S]{0,400}/);
if (ht) console.log(ht[0].split('\n').slice(0, 8).map((l) => '  ' + l).join('\n'));
