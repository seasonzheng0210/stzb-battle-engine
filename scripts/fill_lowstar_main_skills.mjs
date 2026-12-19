/**
 * 回填低星武将的 `mainSkillId` —— 主战法名能对上**已实现战法**的自动补。
 *
 * 与 `scripts/build_skill_dismantling.mjs` 同源思路：
 *   主战法名 → SKILL_REGISTRY / 百家战法 的 id
 *
 * 两种情况要区别对待（2026-10-24 的关键设计）：
 *   ① 主战法是**通用可学习战法**（溃堤/落石/伏兵/浴血/狼烟/谨言…）
 *      → **保持留空**。因为它挂在武将身上只是「借用」，
 *        一旦写进 mainSkillId，`MAIN_SKILL_IDS` 会把它从战法背包里删掉，
 *        玩家就再也学不到这个通用战法了。
 *   ② 主战法是**专属主战法** → 回填。
 *
 * 跑法：
 *   node scripts/fill_lowstar_main_skills.mjs            # 只报告
 *   node scripts/fill_lowstar_main_skills.mjs --apply    # 落盘
 *
 * ⚠️ **执行顺序**：必须先跑 `scripts/build_skill_dismantling.mjs`（重建判据表），
 *    再跑本脚本。反了会把「刚实现的新战法」当成专属（表里还没有它），
 *    而通用战法会被误填进 mainSkillId → 从战法背包消失。
 *    正确顺序：
 *      node scripts/gen_skill_data.mjs            # 战法描述/品级
 *      node scripts/build_skill_dismantling.mjs    # 判据表
 *      node scripts/fill_lowstar_main_skills.mjs --apply   # 回填
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const apply = process.argv.includes('--apply');

const HEROES = join(root, 'web/data/heroes.json');

// ── 1. 战法 id ↔ 中文名 ──────────────────────────────────────
const src = readFileSync(join(root, 'src/data/skills.ts'), 'utf8')
  .split(String.fromCharCode(13)).join('');   // Windows CRLF 会让 \n 正则失效
/** 中文名 → id */
const nameToId = new Map();
{
  const m = src.match(/export const SKILL_REGISTRY[^=]*=\s*\{/);
  if (!m) { console.error('! 找不到 SKILL_REGISTRY'); process.exit(1); }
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
// 百家战法（src/data/baijia.ts → scripts/baijia_skill_extra.json）
{
  const bj = JSON.parse(readFileSync(join(root, 'scripts/baijia_skill_extra.json'), 'utf8'));
  for (const [id, e] of Object.entries(bj)) if (e?.name) nameToId.set(e.name, id);
}

// ── 2. 通用可学习战法（dismantling 判据）──────────────────────
const dis = JSON.parse(readFileSync(join(root, 'web/data/skill_dismantling.json'), 'utf8'));
const GENERIC = new Set(dis.generic);
GENERIC.add('bagang');   // 官方库查不到的手工兜底

// ── 3. 回填 ──────────────────────────────────────────────────
const heroes = JSON.parse(readFileSync(HEROES, 'utf8'));
const filled = [];
const skippedGeneric = [];
const stillMissing = [];
/** 需要撤销的误填：主战法其实是**通用可学习战法**（写进 mainSkillId 会让它从战法背包消失） */
const revoked = [];

for (const h of heroes) {
  const nm = h.mainSkillName;
  if (h.mainSkillId) {
    // 已填的：复核是不是通用战法（是则撤销）
    if (nm && GENERIC.has(h.mainSkillId) && !revoked.some((r) => r.h.id === h.id)) {
      revoked.push({ h, nm, id: h.mainSkillId });
    }
    continue;
  }
  if (!nm) { stillMissing.push({ h, why: '无主战法名' }); continue; }
  const id = nameToId.get(nm);
  if (!id) { stillMissing.push({ h, why: '战法未实现' }); continue; }
  if (GENERIC.has(id)) {
    // 通用战法被低星借用 —— 不能写进 mainSkillId（会把战法从背包里删掉）
    skippedGeneric.push({ h, nm, id });
    continue;
  }
  h.mainSkillId = id;
  filled.push({ h, nm, id });
}

console.log('=== 回填结果 ===');
console.log('  回填（专属主战法）: %d', filled.length);
console.log('  保持留空（通用战法借用）: %d', skippedGeneric.length);
console.log('  仍留空（战法未实现）: %d', stillMissing.length);
console.log('  撤销误填（通用战法）: %d', revoked.length);
console.log('');

if (revoked.length) {
  console.log('=== 撤销误填（主战法其实是通用战法，会从战法背包消失）===');
  for (const { h, nm, id } of revoked) {
    console.log('  %s %s（%s）%s → 留空', h.id, h.name, h.rarity, nm);
  }
  console.log('');
}

if (filled.length) {
  console.log('=== 回填明细 ===');
  for (const { h, nm, id } of filled) {
    console.log('  ' + h.id + ' ' + h.name + ' ' + h.rarity + '  ' + nm + ' → ' + id);
  }
  console.log('');
}

if (skippedGeneric.length) {
  console.log('=== 保持留空（通用战法，借用不能写死）===');
  const bySkill = new Map();
  for (const { h, nm, id } of skippedGeneric) {
    if (!bySkill.has(id)) bySkill.set(id, []);
    bySkill.get(id).push(h.name);
  }
  for (const [id, list] of bySkill) {
    console.log('  ' + id + ' (' + list.length + ' 将): ' + list.join('、'));
  }
  console.log('');
}

if (stillMissing.length) {
  const bySkill = new Map();
  for (const { h, why } of stillMissing) {
    const key = h.mainSkillName || '(无)';
    if (!bySkill.has(key)) bySkill.set(key, []);
    bySkill.get(key).push(h.name + (why === '战法未实现' ? '' : ' [' + why + ']'));
  }
  console.log('=== 仍需实现战法的（按战法名分组）共 ' + bySkill.size + ' 个 ===');
  const sorted = [...bySkill].sort((a, b) => b[1].length - a[1].length);
  for (const [nm, list] of sorted.slice(0, 20)) {
    console.log('  ' + nm + ' → ' + list.length + ' 将');
  }
  if (sorted.length > 20) console.log('  ... 共 ' + sorted.length + ' 个不同战法名');
  console.log('');
}

if (apply && (filled.length || revoked.length)) {
  // 撤销：通用战法不应写进 mainSkillId（会让它从战法背包消失）
  for (const { h } of revoked) h.mainSkillId = '';
  writeFileSync(HEROES, JSON.stringify(heroes, null, 2) + '\n', 'utf8');
  if (filled.length) {
    console.log('[APPLY] 已回填 ' + filled.length + ' 条 mainSkillId → ' + HEROES);
  }
  if (revoked.length) {
    console.log('[APPLY] 已撤销 ' + revoked.length + ' 条通用战法误填 → ' + HEROES);
  }
} else if (filled.length || revoked.length) {
  console.log('[DRY-RUN] 未落盘。加 --apply 生效。');
}
