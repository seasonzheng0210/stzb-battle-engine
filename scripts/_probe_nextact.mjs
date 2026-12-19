/**
 * 查引擎的「延迟到目标下次行动时触发」机制（酩酊不休需要）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const types = fs.readFileSync(path.join(root, 'src/engine/types.ts'), 'utf8');

console.log('=== 延迟 / 待触发 相关字段 ===');
for (const kw of ['delayedOutput', 'afterEnemyAct', 'pendingHit', 'nextAct', 'deferred',
  'onEnemyAct', 'triggerOn', 'whenAct', 'actTrigger', 'nextAction']) {
  const n = (types.match(new RegExp(kw, 'g')) || []).length;
  if (n) console.log('  ' + kw + ': ' + n + ' 次');
}

console.log('');
console.log('=== afterEnemyAct 定义（敌将行动后触发）===');
const m = types.match(/afterEnemyAct[\s\S]{0,1400}/);
if (m) console.log(m[0].split('\n').slice(0, 30).map((l) => '  ' + l).join('\n'));

console.log('');
console.log('=== 既有「下次行动时」类战法 ===');
const src = fs.readFileSync(path.join(root, 'src/data/skills.ts'), 'utf8')
  .split(String.fromCharCode(13)).join('');
const mm = src.match(/export const SKILL_REGISTRY[^=]*=\s*\{/);
const body = src.slice(mm.index + mm[0].length, src.indexOf('\n};', mm.index + mm[0].length));
const re = /^\s{2}([A-Za-z_0-9]+):\s*\{\n([\s\S]*?)\n {2}\},/gm;
let m2;
let shown = 0;
while ((m2 = re.exec(body)) !== null && shown < 4) {
  const b = m2[2];
  if (b.includes('afterEnemyAct') || b.includes('delayedOutput')) {
    const nm = b.match(/name:\s*'([^']+)'/);
    console.log('--- ' + m2[1] + ' (' + (nm ? nm[1] : '?') + ')');
    console.log(b.split('\n')
      .filter((l) => /afterEnemyAct|delayedOutput|atRound|triggered|output/.test(l))
      .slice(0, 8).map((l) => '  ' + l.trim()).join('\n'));
    shown++;
  }
}
