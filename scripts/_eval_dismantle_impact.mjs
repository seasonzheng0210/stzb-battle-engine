/**
 * 落地前影响评估：如果把 GENERIC_SKILL_IDS 换成 dismantling 判据，
 * 会有哪些战法从「专属主战法」变成「通用可学习」？影响面多大？
 *
 * 重点检查：
 *   ① MAIN_SKILL_IDS 变化（战法背包里会多出/少掉哪些战法）
 *   ② LEARNABLE_SKILL_IDS 变化（可学槽里的战法）
 *   ③ 这些战法当前挂在谁身上（挂着的武将是不是低星借用的通用战法）
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const extra = JSON.parse(fs.readFileSync(path.join(root, 'scripts/skill_extra.json'), 'utf8'));
const disman = new Map();
for (const x of extra) if (x.name) disman.set(x.name, String(x.dismantling ?? '').trim());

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

const heroes = JSON.parse(fs.readFileSync(path.join(root, 'web/data/heroes.json'), 'utf8'));
const key = (n) => n.replace(/^(?:SP|XP)/, '');
const holders = new Map();
const holderHeroes = new Map();
for (const h of heroes) {
  if (!h.mainSkillId) continue;
  if (!holders.has(h.mainSkillId)) holders.set(h.mainSkillId, new Set());
  holders.get(h.mainSkillId).add(key(h.name));
  if (!holderHeroes.has(h.mainSkillId)) holderHeroes.set(h.mainSkillId, []);
  holderHeroes.get(h.mainSkillId).push(`${h.name}(${h.rarity || '?'}★)`);
}
const shared = new Set([...holders].filter(([, s]) => s.size > 1).map(([id]) => id));
const MANUAL = ['kuidi', 'luoshi', 'fubing', 'yuxue', 'langyan', 'jinyan', 'bagang'];
const current = new Set([...MANUAL, ...shared]);

const byDis = new Set();
for (const [id, name] of idToName) {
  const d = disman.get(name);
  if (d) byDis.add(id);
}

const curMain = new Set([...holders.keys()].filter((id) => !current.has(id)));
const newMain = new Set([...holders.keys()].filter((id) => !byDis.has(id)));

console.log('=== MAIN_SKILL_IDS 变化（战法背包「专属主战法」集合）===');
console.log('  现网: %d 条 → 新判据: %d 条', curMain.size, newMain.size);
const nowGeneric = [...curMain].filter((id) => byDis.has(id));
const nowMain = [...newMain].filter((id) => !curMain.has(id));
console.log('');
console.log('  ▸ 从「专属主战法」变成「通用可学习」: %d 条', nowGeneric.length);
for (const id of nowGeneric) {
  console.log('    ' + id + '(' + idToName.get(id) + ')  挂在: ' +
    (holderHeroes.get(id) || []).join(', '));
}
console.log('');
console.log('  ▸ 从「通用」变成「专属主战法」: %d 条（回归风险）', nowMain.length);
for (const id of nowMain) console.log('    ' + id + '(' + idToName.get(id) + ')');

console.log('');
console.log('=== 这些变化的战法当前挂在哪些武将身上（低星借用通用战法 = 背包消失的坑）===');
const affected = new Map();
for (const id of nowGeneric) {
  for (const h of heroes) {
    if (h.mainSkillId !== id) continue;
    const k = h.rarity || '?';
    if (!affected.has(k)) affected.set(k, []);
    affected.get(k).push(`${h.name}→${idToName.get(id)}`);
  }
}
for (const [rar, list] of [...affected].sort()) {
  console.log('  ' + rar + '★: ' + list.length + ' 个  ' + list.slice(0, 6).join(', ') +
    (list.length > 6 ? ' …' : ''));
}

console.log('');
console.log('=== LEARNABLE_SKILL_IDS 影响面 ===');
const learnFile = path.join(root, 'web/data/learnable_skills.json');
if (fs.existsSync(learnFile)) {
  const l = JSON.parse(fs.readFileSync(learnFile, 'utf8'));
  const ids = Array.isArray(l) ? l : (l.ids || l.skills || []);
  const set = new Set(ids);
  console.log('  当前可学战法: %d 条', set.size);
  const add = [...byDis].filter((id) => !set.has(id));
  console.log('  换判据后会新增到可学列表: %d 条' % add.length);
  console.log('    ' + add.slice(0, 20).map((i) => i + '(' + idToName.get(i) + ')').join(', '));
} else {
  console.log('  (无 learnable_skills.json，另找来源)');
}
