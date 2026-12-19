/**
 * 看 prepare: true 战法与 hesitation 状态的用法参考。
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
let n = 0;
console.log('=== prepare: true 的战法 ===');
while ((mm = re.exec(body)) !== null && n < 2) {
  if (mm[2].includes('prepare: true')) {
    const nm = mm[2].match(/name:\s*'([^']+)'/);
    console.log('--- ' + mm[1] + ' (' + (nm ? nm[1] : '?') + ')');
    console.log(mm[2].split('\n').slice(0, 16).map((l) => '  ' + l).join('\n'));
    n++;
  }
}

console.log('');
console.log('=== hesitation 的用法 ===');
n = 0;
while ((mm = re.exec(body)) !== null && n < 2) {
  if (mm[2].includes("'hesitation'")) {
    const nm = mm[2].match(/name:\s*'([^']+)'/);
    console.log('--- ' + mm[1] + ' (' + (nm ? nm[1] : '?') + ')');
    console.log(mm[2].split('\n')
      .filter((l) => /hesitation|output|kind|targetMode|targetSide/.test(l))
      .slice(0, 8).map((l) => '  ' + l.trim()).join('\n'));
    n++;
  }
}
