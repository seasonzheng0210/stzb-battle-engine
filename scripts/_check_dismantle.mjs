/**
 * 落地前验证：把 `skill_extra.json` 的 `dismantling` 判据
 * 与现网 `GENERIC_SKILL_IDS`（数据推导 + 手工名单）做全量对比。
 *
 * 目标：回答三个问题
 *   ① dismantling 判出来的通用战法，与现网判据**一致**的有哪些？
 *   ② **不一致**的有哪些？分别是什么、会不会引发回归？
 *   ③ 现网靠手工名单兜底的 3 个（狼烟/谨言/八纲）能否被 dismantling 命中？
 *
 * 跑法：node _bs_patch/compare_dismantle.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

// ---- 1. 官方源：dismantling ----
const extra = JSON.parse(fs.readFileSync(path.join(root, 'scripts/skill_extra.json'), 'utf8'));
/** 战法名 → dismantling 文案 */
const disman = new Map();
for (const x of extra) {
  if (!x.name) continue;
  disman.set(x.name, String(x.dismantling ?? '').trim());
}

// ---- 2. 库内战法 id → 中文名 ----
const skillsSrc = fs.readFileSync(path.join(root, 'src/data/skills.ts'), 'utf8')
  .split(String.fromCharCode(13)).join('');
const idToName = new Map();
{
  const re = /^\s{2}([A-Za-z_0-9]+):\s*\{\n([\s\S]*?)\n {2}\},/gm;
  let m;
  while ((m = re.exec(skillsSrc)) !== null) {
    const nm = m[2].match(/name:\s*'([^']+)'/);
    if (nm) idToName.set(m[1], nm[1]);
  }
}

// ---- 3. 现网判据（照抄 web/heroes.ts 的逻辑，保证对比公平）----
const heroes = JSON.parse(fs.readFileSync(path.join(root, 'web/data/heroes.json'), 'utf8'));
const key = (n) => n.replace(/^(?:SP|XP)/, '');
const holders = new Map();
for (const h of heroes) {
  if (!h.mainSkillId) continue;
  if (!holders.has(h.mainSkillId)) holders.set(h.mainSkillId, new Set());
  holders.get(h.mainSkillId).add(key(h.name));
}
const shared = new Set([...holders].filter(([, s]) => s.size > 1).map(([id]) => id));
/** 旧手工名单（2026-10-24 落地 dismantling 判据后已缩到只剩 bagang，这里保留全量供对比） */
const MANUAL = ['kuidi', 'luoshi', 'fubing', 'yuxue', 'langyan', 'jinyan', 'bagang'];
/** 旧的数据推导判据（已被 dismantling 取代，保留供对比与回归检查） */
const legacy = new Set([...MANUAL, ...shared]);
/** 现网判据（= dismantling 判据 + bagang 兜底 + shared 冗余保险） */
const current = new Set([
  ...JSON.parse(fs.readFileSync(path.join(root, 'web/data/skill_dismantling.json'), 'utf8')).generic,
  'bagang',
  ...shared,
]);

// ---- 4. 新判据：dismantling 非空 → 通用 ----
const byDismantle = new Set();
const noDismantle = new Set();
for (const [id, name] of idToName) {
  const d = disman.get(name);
  if (d === undefined) continue;          // 官方库查不到这个战法
  (d ? byDismantle : noDismantle).add(id);
}
const notInOfficial = [...idToName.keys()].filter((id) => !disman.has(idToName.get(id)));

// ---- 5. 对比 ----
/** 现网判据里有、但 dismantling 判据没有的（应当只剩手工兜底 bagang） */
const onlyCurrent = [...current].filter((id) => !byDismantle.has(id));
/** dismantling 判据有、但**旧数据推导判据**没有的 —— 即旧判据漏掉的通用战法 */
const onlyNew = [...byDismantle].filter((id) => !legacy.has(id));
const both = [...current].filter((id) => byDismantle.has(id));

const show = (id) => `${id}(${idToName.get(id) || '?'})`;

console.log('库内战法 %d 条（官方库可查 %d / 查不到 %d）',
  idToName.size, idToName.size - notInOfficial.length, notInOfficial.length);
console.log('');
console.log('=== 判据对比 ===');
console.log('  现网通用（GENERIC_SKILL_IDS）: %d', current.size);
console.log('  dismantling 判据通用:         %d', byDismantle.size);
console.log('  旧数据推导判据通用（已废弃）:  %d', legacy.size);
console.log('  现网 ∩ dismantling:            %d', both.length);
console.log('');
console.log('=== 现网有但 dismantling 没有（%d 条）→ 应只剩手工兜底 ===', onlyCurrent.length);
for (const id of onlyCurrent) {
  const nm = idToName.get(id);
  const d = disman.get(nm);
  console.log('  ' + show(id) + '  dismantling=' + JSON.stringify(d === undefined ? '★官方库无' : d));
}
console.log('');
console.log('=== dismantling 有但旧数据推导没有（%d 条）→ 旧判据漏掉的通用战法 ===', onlyNew.length);
let nobody = 0;
for (const id of onlyNew) {
  const hs = [...(holders.get(id) || [])];
  if (!hs.length) nobody++;
  console.log('  ' + show(id) + '  持有武将=' + (hs.join('/') || '无（库里没人挂）'));
}
console.log('  → 其中「库里没人挂」的 ' + nobody + ' 条：现网数据推导完全判不出来');
console.log('');
console.log('=== 手工名单 3 项能否被 dismantling 命中 ===');
for (const id of MANUAL) {
  const nm = idToName.get(id);
  const d = disman.get(nm);
  console.log('  ' + id + ' ' + (nm || '?') + '  dismantling=' +
    JSON.stringify(d === undefined ? '★官方库查不到' : d) + ' → ' +
    (d === undefined ? '仍需手工' : (d ? '✓ 自动命中' : '✗ 官方说专属（要复核！）')));
}
console.log('');
console.log('=== 旧手工名单逐项：能否被 dismantling 命中（命中即可从名单移除）===');
for (const id of MANUAL) {
  const nm = idToName.get(id);
  const d = disman.get(nm);
  const inCurrent = current.has(id);
  console.log('  ' + id + ' ' + (nm || '?') + '  dismantling=' +
    JSON.stringify(d === undefined ? '★官方库查不到' : d) + ' → ' +
    (d === undefined ? '仍需手工兜底' : (d ? '✓ 自动命中' : '✗ 官方说专属（要复核！）')) +
    '  现网已含=' + inCurrent);
}
console.log('');
console.log('=== 官方库查不到的战法（%d 条）→ 必须保留手工兜底 ===', notInOfficial.length);
for (const id of notInOfficial) console.log('  ' + show(id));
