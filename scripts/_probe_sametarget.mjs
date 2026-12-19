/**
 * 找「恢复 + 同目标减伤」类战法的既有处理方式（评估引擎是否支持同目标多段）。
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
const hits = [];
while ((mm = re.exec(body)) !== null) {
  const b = mm[2];
  const nm = b.match(/name:\s*'([^']+)'/);
  if (b.includes("'heal'") && b.includes('damage_reduce') && b.includes('targetPick')) {
    hits.push([mm[1], nm ? nm[1] : '?', b]);
  }
}
console.log('「恢复 + 同目标减伤」既有案例:', hits.length, '个');
for (const [id, name, b] of hits.slice(0, 4)) {
  console.log('--- ' + id + ' (' + name + ')');
  console.log(b.split('\n')
    .filter((l) => /heal|damage_reduce|targetPick|targetMode|targetSide/.test(l))
    .slice(0, 8).map((l) => '  ' + l.trim()).join('\n'));
}

console.log('');
console.log('=== 引擎里「一次选中，多段同目标」的原语搜索 ===');
const types = fs.readFileSync(path.join(root, 'src/engine/types.ts'), 'utf8');
for (const kw of ['applyAll', 'lastDamageTargetIds', 'sameTargetsAsLastDamage', 'targetPick']) {
  const n = (types.match(new RegExp(kw, 'g')) || []).length;
  console.log('  ' + kw + ': 出现 ' + n + ' 次');
}
console.log('');
console.log('=== heal 的 targetPick 支持哪些 ===');
const healBlk = types.match(/kind: 'heal';[\s\S]{0,2200}?\n {2}\|/);
if (healBlk) {
  const picks = healBlk[0].match(/'([a-z_]+)'/g) || [];
  console.log('  ' + [...new Set(picks)].join(' '));
}
