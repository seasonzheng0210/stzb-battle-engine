/**
 * 看 `counter`（反击）status 的既有用法（遗志要用）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'src/data/skills.ts'), 'utf8')
  .split(String.fromCharCode(13)).join('');

const m = src.match(/export const SKILL_REGISTRY[^=]*=\s*\{/);
const body = src.slice(m.index + m[0].length, src.indexOf('\n};', m.index + m[0].length));
const re = /^\s{2}([A-Za-z_0-9]+):\s*\{\n([\s\S]*?)\n {2}\},/gm;
let mm;
let shown = 0;
while ((mm = re.exec(body)) !== null && shown < 3) {
  const b = mm[2];
  if (b.includes("'counter'")) {
    const nm = b.match(/name:\s*'([^']+)'/);
    console.log('--- ' + mm[1] + ' (' + (nm ? nm[1] : '?') + ')');
    console.log(b.split('\n').filter((l) => /counter|damage_reduce|onHurt|output|rate/.test(l))
      .slice(0, 10).map((l) => '  ' + l.trim()).join('\n'));
    shown++;
  }
}

console.log('');
console.log('=== 反击的结算逻辑（action.ts）===');
const act = fs.readFileSync(path.join(root, 'src/engine/action.ts'), 'utf8');
const idx = act.indexOf("'counter'");
if (idx > 0) {
  console.log(act.slice(Math.max(0, idx - 400), idx + 900)
    .split('\n').slice(0, 34).map((l) => '  ' + l).join('\n'));
}
