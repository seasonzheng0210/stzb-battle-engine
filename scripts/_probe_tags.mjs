/**
 * 统计已实现战法的 tag 体系（给配将 Agent 的意图匹配用）。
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

const count = new Map();
let mm;
while ((mm = re.exec(body)) !== null) {
  const t = mm[2].match(/tags:\s*\[([^\]]*)\]/);
  if (!t) continue;
  for (const x of t[1].split(',').map((v) => v.trim().replace(/^'|'$/g, '')).filter(Boolean)) {
    count.set(x, (count.get(x) || 0) + 1);
  }
}
const entries = [...count.entries()].sort((a, b) => b[1] - a[1]);
console.log('tag 种类:', entries.length);
console.log(entries.map(([k, v]) => `${k}(${v})`).join(' '));
