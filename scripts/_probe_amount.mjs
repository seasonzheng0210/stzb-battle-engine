/**
 * 找「非百分比属性加成」类战法的现成写法（对齐 amount 与官方文案的换算）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'src/data/skills.ts'), 'utf8')
  .split(String.fromCharCode(13)).join('');

const m = src.match(/export const SKILL_REGISTRY[^=]*=\s*\{/);
const start = m.index + m[0].length;
const end = src.indexOf('\n};', start);
const body = src.slice(start, end);
const re = /^\s{2}([A-Za-z_0-9]+):\s*\{\n([\s\S]*?)\n {2}\},/gm;
let mm;
let shown = 0;
const want = new Set(['beijiangbaima', 'luoli_zhonggong', 'fayue_zhonggong']);
console.log('=== 非百分比 attack_buff 的写法（用于对齐换算口径）===');
while ((mm = re.exec(body)) !== null) {
  const b = mm[2];
  const nm = b.match(/name:\s*'([^']+)'/);
  if (b.includes('attack_buff') && !b.includes('percent: true') && b.includes('command') && shown < 5) {
    console.log('--- ' + mm[1] + ' (' + (nm ? nm[1] : '?') + ') ---');
    console.log(b.split('\n').slice(0, 18).map((l) => '  ' + l).join('\n'));
    shown++;
  }
}
console.log('');
console.log('=== 有 targetSide/targetMode 限定的写法 ===');
shown = 0;
while ((mm = re.exec(body)) !== null) {
  const b = mm[2];
  if (b.includes('troopTypes') && b.includes('speed_buff') && shown < 3) {
    const nm = b.match(/name:\s*'([^']+)'/);
    console.log('--- ' + mm[1] + ' (' + (nm ? nm[1] : '?') + ') ---');
    console.log(b.split('\n').slice(0, 20).map((l) => '  ' + l).join('\n'));
    shown++;
  }
}
