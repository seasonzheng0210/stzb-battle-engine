/**
 * 看既有的「易伤」（damage_boost direction:'taken'）实现写法。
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
while ((mm = re.exec(body)) !== null && n < 4) {
  const b = mm[2];
  if (b.includes('damage_reduce') && b.includes('skillTypes')) {
    const nm = b.match(/name:\s*'([^']+)'/);
    console.log('--- ' + mm[1] + ' (' + (nm ? nm[1] : '?') + ')');
    console.log(b.split('\n')
      .filter((l) => /damage_reduce|skillTypes|rate:|duration|defenseScaled|attackScaled/.test(l))
      .slice(0, 9).map((l) => '  ' + l.trim()).join('\n'));
    n++;
  }
}
