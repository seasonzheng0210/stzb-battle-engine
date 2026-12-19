/**
 * 查清 G 缺口：低星 mainSkillId 留空的 164 条，各自缺什么？
 *
 * 分三类：
 *   ① 主战法名能对上「已实现战法」→ 只是 id 映射没做 → **可自动补**
 *   ② 主战法名对不上任何已实现战法 → 战法本身没实现 → 需开发
 *   ③ 主战法名为空 → 源数据里就没有
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const heroes = JSON.parse(fs.readFileSync(path.join(root, 'web/data/heroes.json'), 'utf8'));
const src = fs.readFileSync(path.join(root, 'src/data/skills.ts'), 'utf8')
  .split(String.fromCharCode(13)).join('');

/** 已实现战法：中文名 → id */
const nameToId = new Map();
{
  const m = src.match(/export const SKILL_REGISTRY[^=]*=\s*\{/);
  const start = m.index + m[0].length;
  const end = src.indexOf('\n};', start);
  const body = src.slice(start, end > 0 ? end : undefined);
  const re = /^\s{2}([A-Za-z_0-9]+):\s*\{\n([\s\S]*?)\n {2}\},/gm;
  let mm;
  while ((mm = re.exec(body)) !== null) {
    const nm = mm[2].match(/name:\s*'([^']+)'/);
    if (nm) nameToId.set(nm[1], mm[1]);
  }
}
// 百家战法
{
  const bj = JSON.parse(fs.readFileSync(path.join(root, 'scripts/baijia_skill_extra.json'), 'utf8'));
  for (const [id, e] of Object.entries(bj)) if (e?.name) nameToId.set(e.name, id);
}

console.log('已实现战法（按中文名）: %d 条', nameToId.size);
console.log('');

const empty = heroes.filter((h) => !h.mainSkillId);
console.log('mainSkillId 为空: %d / %d', empty.length, heroes.length);
console.log('');

// heroes.json 里主战法名存在哪个字段？
const sample = empty.slice(0, 3);
console.log('=== 空 mainSkillId 的样本字段 ===');
for (const h of sample) {
  console.log('  %s (%s) →', h.id, h.name);
  for (const k of Object.keys(h)) {
    if (/skill|main/i.test(k)) console.log('      %s = %j', k, h[k]);
  }
}
console.log('');

// 按主战法名能否对上已实现战法分类
let canMap = 0, cannotMap = 0, noName = 0;
const cannotList = [];
const canList = [];
const nameFieldKeys = ['mainSkillName', 'mainSkill', 'skillName', 'main_skill_name'];
for (const h of empty) {
  let nm = null;
  for (const k of nameFieldKeys) {
    if (h[k]) { nm = h[k]; break; }
  }
  if (!nm) {
    // 从 mainSkillDesc 反查名称
    noName++;
    continue;
  }
  if (nameToId.has(nm)) {
    canMap++;
    canList.push({ h, nm, id: nameToId.get(nm) });
  } else {
    cannotMap++;
    cannotList.push({ h, nm });
  }
}
console.log('=== 分类 ===');
console.log('  主战法名能对上已实现战法（可自动补 id）: %d', canMap);
console.log('  主战法名对不上（战法未实现，需开发）:   %d', cannotMap);
console.log('  找不到主战法名字段:                     %d', noName);
console.log('');

if (canList.length) {
  console.log('=== 可自动补的（前 25）===');
  for (const { h, nm, id } of canList.slice(0, 25)) {
    console.log('  ' + h.name + ' ' + h.rarity + ' ' + nm + ' → ' + id);
  }
  console.log('  ... 共 ' + canList.length);
  console.log('');
}

console.log('=== 对不上的战法名（需开发，按出现频次）===');
const freq = new Map();
for (const { nm } of cannotList) freq.set(nm, (freq.get(nm) || 0) + 1);
const sorted = [...freq].sort((a, b) => b[1] - a[1]);
for (const [nm, c] of sorted.slice(0, 30)) {
  console.log('  ' + nm + '  ' + c + ' 将');
}
console.log('  ... 共 ' + sorted.length + ' 个不同战法名');
console.log('');
console.log('=== 只需实现 1 个战法就能解锁 N 个武将的 TOP 10 ===');
for (const [nm, c] of sorted.slice(0, 10)) {
  const who = cannotList.filter((x) => x.nm === nm).map((x) => x.h.name).slice(0, 6);
  console.log('  ' + nm + ' → ' + c + ' 将: ' + who.join('、'));
}
