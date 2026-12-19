/**
 * 评估 E 剩余 4 个五星战法的实现成本（对照引擎现有能力）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const types = fs.readFileSync(path.join(root, 'src/engine/types.ts'), 'utf8');
const src = fs.readFileSync(path.join(root, 'src/data/skills.ts'), 'utf8')
  .split(String.fromCharCode(13)).join('');

/** 引擎能表达的原语（用于判断机制是否被支持） */
const PRIMS = {
  '属性加成': /type: 'attack_buff'|type: 'defense_buff'|type: 'strategy_buff'|type: 'speed_buff'/,
  '百分比增减伤': /type: 'damage_boost'|type: 'damage_reduce'/,
  '普攻/战法过滤': /damageSource\?:/,
  '按回合延迟': /delayedOutput\?:/,
  '每回合重复判定': /roundRepeat\?:/,
  '目标行动后触发': /afterEnemyAct\?:/,
  '恢复': /kind: 'heal'/,
  '恢复时挂状态': /attachStatus\?:/,
  '状态叠层': /maxStacks\?:/,
  '移除有害/有益': /kind: 'remove_debuffs'|kind: 'remove_buffs'/,
  '援护': /cover/,
  '士气': /morale/,
  '反击': /retaliate|counter/i,
  '条件触发（自身带某状态）': /requireSelfStatus/,
  '连击': /type: 'combo'/,
  '先手': /type: 'priority'/,
  '分兵': /split/,
  '追击': /type: 'pursuit'/,
  '附加输出（一次性）': /repeatBonus|outputs\?:/,
  '对指定目标的选择器': /targetPick\?:/,
};

console.log('=== 引擎原语清单 ===');
for (const [k, re] of Object.entries(PRIMS)) {
  console.log('  ' + (re.test(types) ? '✅' : '❌') + ' ' + k);
}

console.log('');
console.log('=== 4 个待实现的五星战法逐个对照 ===');

const CASES = [
  {
    name: '酩酊不休',
    desc: '敌军单体易伤30%（2回合）+ 该目标下次行动时受策略攻击240%',
    need: ['百分比增减伤', '目标行动后触发（带伤害）', '一次性附加输出'],
  },
  {
    name: '遗志',
    desc: '第3回合前锋步弓恢复极大量 + 受普攻可反击85% + 无法恢复兵力（至战斗结束）',
    need: ['按回合延迟', '恢复（群体/位置限定）', '反击', '状态：无法恢复兵力'],
  },
  {
    name: '中郎尽瘁',
    desc: '自身输出大降 + 受主动/追击伤害降低46%（受防御）+ 援护友军全体 + 士气高昂时休整',
    need: ['百分比增减伤（受防御缩放）', '援护', '状态：士气条件', '休整（恢复状态）'],
  },
  {
    name: '绮阁飘香',
    desc: '每回合自损兵力 + 敌军最高兵单体三维降6%（可叠加）+ 其下次伤害大幅降低（条件）',
    need: ['每回合重复判定', '自损兵力', '属性加成（可叠加）', '条件触发（他人属性比较）'],
  },
];

for (const c of CASES) {
  console.log('  【' + c.name + '】' + c.desc);
  for (const need of c.need) {
    const re = PRIMS[need];
    console.log('      ' + (re && re.test(types) ? '✅' : '❌') + ' ' + need);
  }
  console.log('');
}
