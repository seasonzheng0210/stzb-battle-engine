/**
 * 武将数据校验闸（L3）
 * ---------------------------------------------------------------------------
 * 把 2026-12-06 踩过的坑全部变成自动检查，红了就不该再生成总表/跑评分：
 *   A 卡库版本维度完整（officialHeroId/isRelease/season），且与官方源一致
 *   B 全库无悬空 hero id、无旧语义 id 残留（zhaoyun/sunquan/h42…）
 *   C 语料槽位：heroId 有效、不引用未上线卡、阵营/兵种与卡一致、二级兵种在该版本合法表内
 *   D 版本表与卡库互相一致
 *
 * 用法：node scripts/gate_hero_data.mjs   （exit 1 = 有 FAIL）
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, extname } from 'node:path';

const fails = [];
const warns = [];
const passes = [];
const fail = (code, msg) => fails.push(`[${code}] ${msg}`);
const warn = (code, msg) => warns.push(`[${code}] ${msg}`);
const pass = (msg) => passes.push(msg);

const LIB = JSON.parse(readFileSync('web/data/heroes.json', 'utf8'));
const VER = JSON.parse(readFileSync('web/data/hero_versions.json', 'utf8'));
const VT = JSON.parse(readFileSync('web/data/guides/verified_teams.json', 'utf8'));
let WG = { teams: [] };
try {
  WG = JSON.parse(readFileSync('web/data/guides/web_guide_teams.json', 'utf8'));
} catch {}

// 官方源（用于 A 的独立复核，不信任 hero_versions.json 自证）
const offRaw = JSON.parse(readFileSync('scripts/_official_hero.json', 'utf8'));
const OFF = (Array.isArray(offRaw) ? offRaw : Object.values(offRaw)).filter((h) => Number(h.hero_id) >= 100000);
// 官方源补丁（缺记录/缺面板，带 evidence）——与 build_hero_versions.mjs 同源
const PATCH = JSON.parse(readFileSync('scripts/guides/official_hero_patch.json', 'utf8'));
for (const r of PATCH.records ?? []) {
  if (!OFF.some((h) => String(h.hero_id) === String(r.hero_id))) OFF.push(r);
}
const offById = new Map(OFF.map((h) => [String(h.hero_id), h]));
const COUNTRY = { 1: '汉', 2: '魏', 3: '蜀', 4: '吴', 5: '群', 6: '晋' };
const HTYPE = { 1: 'archer', 2: 'infantry', 3: 'cavalry', 4: 'spearman' };

const libById = new Map(LIB.map((c) => [String(c.id), c]));
const aliases = new Set(LIB.flatMap((c) => (c.aliases ?? []).map(String)));
const ORPHAN_WHITELIST = new Set(); // 官方源缺卡已由 scripts/guides/official_hero_patch.json 补齐，白名单清空

// ── A 卡库版本维度 ──
let aBad = 0;
for (const c of LIB) {
  const id = String(c.id);
  if (ORPHAN_WHITELIST.has(id)) {
    if (c.officialHeroId) warn('A', `${id} ${c.name} 在白名单里却已有 officialHeroId=${c.officialHeroId}，请复核白名单`);
    continue;
  }
  if (!c.officialHeroId) {
    fail('A', `${id} ${c.name} 缺 officialHeroId`);
    aBad++;
    continue;
  }
  if (c.isRelease === undefined) fail('A', `${id} ${c.name} 缺 isRelease`);
  if (c.obtainable === undefined) fail('A', `${id} ${c.name} 缺 obtainable（绝版但可用标记）`);
  if (c.season === undefined) fail('A', `${id} ${c.name} 缺 season`);
  const o = offById.get(String(c.officialHeroId));
  if (!o) {
    fail('A', `${id} ${c.name} officialHeroId=${c.officialHeroId} 在官方源查不到`);
    aBad++;
    continue;
  }
  if (COUNTRY[o.country] && COUNTRY[o.country] !== c.faction) {
    fail('A', `${id} ${c.name} 阵营与官方不符：库 ${c.faction} / 官方 ${COUNTRY[o.country]}`);
    aBad++;
  }
  if (HTYPE[o.hero_type] && HTYPE[o.hero_type] !== c.troopType) {
    fail('A', `${id} ${c.name} 兵种与官方不符：库 ${c.troopType} / 官方 ${HTYPE[o.hero_type]}`);
    aBad++;
  }
  if (Math.abs(Number(o.cost) / 10 - Number(c.cost)) > 0.01) {
    fail('A', `${id} ${c.name} cost 与官方不符：库 ${c.cost} / 官方 ${Number(o.cost) / 10}`);
    aBad++;
  }
}
if (!aBad) pass(`A 卡库版本维度：${LIB.length} 张全部有 officialHeroId/season/isRelease，且阵营/兵种/cost 与官方源一致`);

// ── B 悬空 hero id / 旧语义 id 残留 ──
const exts = new Set(['.ts', '.mts', '.mjs', '.js', '.json', '.py']);
const excludes = ['node_modules', '.git', 'dist', '_out_cbg', '_out_agent', '.bak', 'package-lock', '_archive', '.workbuddy'];
const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    if (excludes.some((x) => name.includes(x))) continue;
    const full = join(dir, name);
    let st;
    try {
      st = statSync(full);
    } catch {
      continue;
    }
    if (st.isDirectory()) walk(full);
    else if (exts.has(extname(name))) files.push(relative('.', full).replace(/\\/g, '/'));
  }
};
walk('.');
const oldIds = [...aliases];
const dangling = [];
const danglingMissing = [];
const danglingUnreleased = [];
const danglingOther = [];
const danglingNpc = [];
const NPC_RE = /^(禁军|精兵|军士|侍卫|官兵|乡勇|民夫|武官|文官|弓兵|骑兵|步兵|枪兵|刀盾兵|长弓手)/;
const leftover = [];
const TOOLING = new Set([
  'scripts/gate_hero_data.mjs',
  'scripts/unify_hero_ids.mjs',
  'scripts/unify_hero_ids_pass2.mjs',
  'scripts/build_hero_versions.mjs',
  'scripts/audit_hero_versions.mjs',
]);
const SKIP_SCAN = new Set(['web/data/hero_versions.json']); // 权威版本表本身，不是引用
for (const f of files) {
  if (SKIP_SCAN.has(f)) continue;
  let src;
  try {
    src = readFileSync(f, 'utf8');
  } catch {
    continue;
  }
  const isLibFile = f === 'web/data/heroes.json';
  const isTooling = TOOLING.has(f) || f === 'web/data/hero_versions.json'; // 版本表是权威表本身，不算引用
  const isPortrait = f === 'web/data/portraits.json';
  const lines = src.split('\n');
  lines.forEach((ln, i) => {
    for (const m of ln.matchAll(/["'`](h\d+)["'`]/g)) {
      const id = m[1];
      if (libById.has(id) || aliases.has(id)) continue;
      const n = Number(id.slice(1));
      const oid = n >= 100000 ? String(n) : '1' + String(n).padStart(5, '0');
      const off = offById.get(oid);
      if (!off) danglingOther.push(`${f}:${i + 1} ${id}（官方源无此 id，疑 CDN 幽灵/其他来源）`);
      else if (String(off.is_release) !== '1') danglingUnreleased.push(`${f}:${i + 1} ${id} ${off.name}（官方未上线 is_release=0）`);
      else if (NPC_RE.test(String(off.name))) danglingNpc.push(`${f}:${i + 1} ${id} ${off.name}（官方 NPC 单位，非可玩武将）`);
      else danglingMissing.push(`${f}:${i + 1} ${id} ${off.name}（官方已上线但未入库）`);
    }
    for (const o of oldIds) {
      const re = new RegExp(`(?<![A-Za-z0-9_])${o.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9_])`);
      if (!re.test(ln)) continue;
      if (isLibFile || isTooling) continue; // aliases 字段 / 工具脚本注释合法
      if (/aliases/.test(ln)) continue; // 别名声明/断言里出现旧 id 是合法的（迁移痕迹）
      if (isPortrait && /portrait|avatar/.test(ln)) continue; // 头像文件名合法
      leftover.push(`${f}:${i + 1} ${o} | ${ln.trim().slice(0, 100)}`);
    }
  });
}
if (danglingMissing.length) for (const d of danglingMissing.slice(0, 30)) fail('B', `引用已上线但未入库的卡：${d}`);
else pass(`B 引用已上线但未入库的卡：0 处`);
if (danglingUnreleased.length) {
  for (const d of danglingUnreleased.slice(0, 12)) warn('B', `引用未上线卡：${d}`);
  if (danglingUnreleased.length > 12) warn('B', `…另有 ${danglingUnreleased.length - 12} 处引用未上线卡`);
} else pass('B 引用未上线卡：0 处');
if (danglingNpc.length) warn('B', `引用官方 NPC 单位 ${danglingNpc.length} 处（非可玩武将，多为版本表/羁绊表占位）`);
if (danglingOther.length) {
  for (const d of danglingOther.slice(0, 12)) warn('B', `官方源无此 id：${d}`);
  if (danglingOther.length > 12) warn('B', `…另有 ${danglingOther.length - 12} 处官方源无 id`);
} else pass('B 官方源无此 id：0 处');
if (leftover.length) for (const l of leftover.slice(0, 30)) fail('B', `旧 id 残留：${l}`);
else pass(`B 旧语义 id 残留：0 处（aliases / 头像文件名除外）`);

// ── C 语料槽位 ──
const secSrc = readFileSync('src/data/secondaryTroops.ts', 'utf8');
const SEC = new Map();
for (const m of secSrc.matchAll(/^\s*([A-Za-z_][\w]*):\s*\[([^\]]+)\]/gm)) {
  SEC.set(m[1], [...m[2].matchAll(/'([^']+)'/g)].map((x) => x[1]));
}
const TR = { cavalry: '骑', infantry: '步', archer: '弓', spearman: '枪' };
const unreleasedUse = [];
let cSlots = 0;
let cBad = 0;
const allTeams = [...(VT.teams ?? []), ...(WG.teams ?? [])];
for (const t of allTeams) {
  for (const s of t.slots ?? []) {
    cSlots++;
    const hid = String((s.heroIds ?? [])[0] ?? '');
    const c = libById.get(hid);
    if (!c) {
      fail('C', `${t.id} ${s.pos} ${s.heroName} heroId=${hid} 不在卡库`);
      cBad++;
      continue;
    }
    // 口径（用户 2026-12-06）：绝版卡「已拥有可用」⇒ 单点引用不算错；但**整队必须下架**
    // 注意：delisted 现在是多类下架（绝版武将 / 白嫖队 / 不可模拟…），只有「绝版」这一类能豁免本条，
    // 否则给任何队挂个白嫖标记就能绕过绝版卡检查。
    if (c.obtainable === false) {
      unreleasedUse.push(`${t.id} ${s.pos} ${s.heroName}(${hid})`);
      const deadCardDelisted = t.delisted && (t.delisted.kind ?? '绝版武将') === '绝版武将';
      if (!deadCardDelisted) fail('C', `${t.id} ${t.name} 引用了绝版卡 ${hid} ${s.heroName}，但该队未按「绝版武将」下架（加 delisted.kind='绝版武将' 或换将）`);
    }
    if (s.faction && s.faction !== c.faction) {
      fail('C', `${t.id} ${s.pos} ${s.heroName} 槽位阵营 ${s.faction} ≠ 卡 ${c.faction}`);
      cBad++;
    }
    if (s.troop && TR[c.troopType] && s.troop !== TR[c.troopType]) {
      fail('C', `${t.id} ${s.pos} ${s.heroName} 槽位兵种 ${s.troop} ≠ 卡 ${TR[c.troopType]}`);
      cBad++;
    }
    const sec = s.suggest?.secondaryTroop?.value;
    if (sec) {
      const legal = SEC.get(hid);
      if (!legal) {
        fail('C', `${t.id} ${s.pos} ${s.heroName} 建议二级兵种「${sec}」但 ${hid} 不在二级兵种表（可能不是五星/表未覆盖）`);
        cBad++;
      } else if (!legal.includes(sec)) {
        fail('C', `${t.id} ${s.pos} ${s.heroName} 建议二级兵种「${sec}」不在 ${hid} 合法表 [${legal.join('/')}]`);
        cBad++;
      }
    }
  }
}
if (unreleasedUse.length) {
  pass(`C 绝版卡引用 ${unreleasedUse.length} 槽，全部位于已下架队伍（口径：已拥有可用，但整队下架）`);
} else pass('C 语料未引用绝版卡');
if (!cBad) pass(`C 语料槽位：${allTeams.length} 支 / ${cSlots} 槽全部通过（heroId 有效 · 无未上线卡 · 阵营兵种一致 · 二级兵种合法）`);

// ── D 版本表 ↔ 卡库 ──
let dBad = 0;
for (const [libId, offId] of Object.entries(VER.byLibId ?? {})) {
  const c = libById.get(libId);
  if (!c) {
    fail('D', `版本表 byLibId 里的 ${libId} 已不在卡库（改名后未同步）`);
    dBad++;
    continue;
  }
  if (Number(c.officialHeroId) !== Number(offId)) {
    fail('D', `${libId} 卡库 officialHeroId=${c.officialHeroId} ≠ 版本表 ${offId}`);
    dBad++;
  }
}
for (const c of LIB) {
  if (ORPHAN_WHITELIST.has(String(c.id))) continue;
  if (!(VER.byLibId ?? {})[String(c.id)]) {
    fail('D', `${c.id} ${c.name} 未登记在版本表 byLibId`);
    dBad++;
  }
}
if (!dBad) pass(`D 版本表 ↔ 卡库：byLibId 与 officialHeroId 双向一致`);

// ── 汇总 ──
console.log('== PASS ==');
for (const p of passes) console.log(' ✅ ' + p);
if (warns.length) {
  console.log('\n== WARN ==');
  for (const w of warns) console.log(' ⚠ ' + w);
}
if (fails.length) {
  console.log(`\n== FAIL（${fails.length}）==`);
  for (const f of fails.slice(0, 60)) console.log(' ❌ ' + f);
  if (fails.length > 60) console.log(` …另有 ${fails.length - 60} 条`);
  process.exit(1);
}
console.log('\n全部通过');
