/**
 * 探查「目标下次行动时」这类时机的引擎钩子（酩酊不休需要）。
 *
 * 官方文案：使敌军单体受到的伤害提升30.0%（受谋略属性影响），持续2回合，
 *   同时该目标**下次行动时**，受到一次猛烈的策略攻击（伤害率240.0%）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const types = fs.readFileSync(path.join(root, 'src/engine/types.ts'), 'utf8');
const act = fs.readFileSync(path.join(root, 'src/engine/action.ts'), 'utf8');

console.log('=== types.ts 里的「行动时机」钩子 ===');
for (const kw of ['afterEnemyAct', 'afterAllyCast', 'on_act', 'before_active',
  'ally_act', 'after_first_active', 'onAct', 'onHurt', 'nextAction', 'markTaken']) {
  const n = (types.match(new RegExp(kw, 'g')) || []).length;
  if (n) console.log('  ' + kw + ': ' + n);
}

console.log('');
console.log('=== action.ts 里「单位行动开始」的入口 ===');
const idx = act.indexOf("type: 'unit_act_start'");
console.log(act.slice(Math.max(0, idx - 900), idx + 200)
  .split('\n').filter((l) => /function |unit_act_start|export function/.test(l))
  .map((l) => '  ' + l.trim()).join('\n'));

console.log('');
console.log('=== 既有「下一次」类机制的写法（找 markTakenBoost 用例）===');
const src = fs.readFileSync(path.join(root, 'src/data/skills.ts'), 'utf8')
  .split(String.fromCharCode(13)).join('');
const m = src.match(/export const SKILL_REGISTRY[^=]*=\s*\{/);
const body = src.slice(m.index + m[0].length, src.indexOf('\n};', m.index + m[0].length));
const re = /^\s{2}([A-Za-z_0-9]+):\s*\{\n([\s\S]*?)\n {2}\},/gm;
let mm;
let shown = 0;
while ((mm = re.exec(body)) !== null && shown < 3) {
  const b = mm[2];
  if (b.includes('markTakenBoost')) {
    const nm = b.match(/name:\s*'([^']+)'/);
    console.log('--- ' + mm[1] + ' (' + (nm ? nm[1] : '?') + ')');
    console.log(b.split('\n').filter((l) => /markTakenBoost|damage_boost|targetPick|chance|output|trigger/.test(l))
      .slice(0, 9).map((l) => '  ' + l.trim()).join('\n'));
    shown++;
  }
}

console.log('');
console.log('=== markTakenBoost 在 action.ts 的结算位置 ===');
const i2 = act.indexOf('markTakenBoost');
if (i2 > 0) {
  console.log(act.slice(Math.max(0, i2 - 700), i2 + 800)
    .split('\n').slice(0, 34).map((l) => '  ' + l).join('\n'));
}
