/**
 * 探查中郎尽瘁（SP卢植）所需原语：
 *   ① 自身进行攻击造成的伤害大幅降低 → damage_boost direction:'caused'（极大值）
 *   ② 受到主动、追击战法的伤害降低 46%（受防御属性影响）→ damage_reduce + defenseScaled + skillTypes
 *   ③ 援护友军全体 → cover status
 *   ④ 自身处于士气高昂时进入休整状态，恢复 152%（受防御）持续 2 回合
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const types = fs.readFileSync(path.join(root, 'src/engine/types.ts'), 'utf8');
const act = fs.readFileSync(path.join(root, 'src/engine/action.ts'), 'utf8');

console.log('=== ① damage_reduce 支持的缩放维度 ===');
const m = types.match(/type: 'damage_reduce';[^\n]*/);
if (m) {
  const line = m[0];
  for (const k of ['strategyScaled', 'defenseScaled', 'attackScaled', 'speedScaled',
    'skillTypes', 'damageSource', 'skillIds', 'growthRate']) {
    console.log('  ' + (line.includes(k) ? '✅' : '❌') + ' ' + k);
  }
}

console.log('');
console.log('=== ② cover（援护）status ===');
const cov = types.match(/\| \{ type: 'cover'[^\n]*/);
console.log('  ' + (cov ? cov[0].trim() : '未找到'));

console.log('');
console.log('=== ③ 休整（rest）状态 ===');
console.log('  rest 在 types.ts:', /'rest'/.test(types));
console.log('  tickRests 存在:', /tickRests/.test(act));
const rest = types.match(/\| \{ type: 'rest'[^\n]*/);
if (rest) console.log('  ' + rest[0].trim());
const rest2 = act.match(/function tickRests[\s\S]{0,700}/);
if (rest2) {
  console.log('');
  console.log('  tickRests 签名与要点:');
  console.log(rest2[0].split('\n').slice(0, 22).map((l) => '    ' + l).join('\n'));
}

console.log('');
console.log('=== ④ 士气相关 ===');
console.log('  morale_boost:', /'morale_boost'/.test(types));
console.log('  requireSelfStatus 支持:', /requireSelfStatus/.test(types));
console.log('  「士气高昂」判定: effectiveMorale');
const em = act.match(/export function effectiveMorale[\s\S]{0,500}/);
if (em) {
  console.log(em[0].split('\n').slice(0, 14).map((l) => '    ' + l).join('\n'));
}

console.log('');
console.log('=== ⑤ 既有「士气条件」战法（悬权而动）===');
const src = fs.readFileSync(path.join(root, 'src/data/skills.ts'), 'utf8')
  .split(String.fromCharCode(13)).join('');
const mm2 = src.match(/export const SKILL_REGISTRY[^=]*=\s*\{/);
const body = src.slice(mm2.index + mm2[0].length, src.indexOf('\n};', mm2.index + mm2[0].length));
const re = /^\s{2}([A-Za-z_0-9]+):\s*\{\n([\s\S]*?)\n {2}\},/gm;
let m3;
let shown = 0;
while ((m3 = re.exec(body)) !== null && shown < 2) {
  const b = m3[2];
  if (b.includes('highest_morale_ally') || (b.includes('morale') && b.includes('requireSelfStatus'))) {
    const nm = b.match(/name:\s*'([^']+)'/);
    console.log('--- ' + m3[1] + ' (' + (nm ? nm[1] : '?') + ')');
    console.log(b.split('\n').filter((l) => /morale|requireSelfStatus|targetPick|damage_boost|output/.test(l))
      .slice(0, 8).map((l) => '  ' + l.trim()).join('\n'));
    shown++;
  }
}
