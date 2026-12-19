/**
 * 把官方武将表里「本仓库尚未收录」的武将补进数据层（四星 / 三星为主）。
 *
 * 运行：
 *   node scripts/import_cdn_heroes.mjs --source ../stzb_schema/herodata [--copy-portraits]
 *
 * 数据源：
 *   <source>/cdn_only.csv              官方 CDN 里「本仓库没有」的武将清单（含画像路径）
 *   <source>/portraits_nowm/*.jpg      无水印立绘（文件名 = 官方 id）
 *   scripts/hero_extra.json            官方全量武将表 394 条（含八维 / 成长 / 星级 / 性别 / 主战法描述）
 *
 *   注：CDN 的 100840（许褚-魏-步）已确证为幽灵条目，列在 SKIP_OFFICIAL_IDS 里显式跳过。
 *
 * 口径：
 *   - id 派生：官方 id ≥ 102000 → `h<官方id>`；否则 `h<官方id − 100000>`。
 *     与既有 170 将同规则（h2 ← 100002、h102004 ← 102004）。
 *   - 派生 id 已在库 → **跳过**（同 id 不同卡的情况按「先到先得」保留既有条目，见报告）。
 *   - rarity：官方 quality `4-SR` → 5星 / `3-R` → 4星 / `2-UC` → 3星。
 *   - mainSkillId 一律留空字符串：这些武将的主战法多数尚未实现；即便已实现，
 *     写进去会让 `MAIN_SKILL_IDS` 把它们当「武将主战法」从战法背包里排除
 *     （如 溃堤 / 落石 同时是通用战法），属回归。留空 = 纯数据入库，不进配将池。
 *   - skillDesc 取官方 methodDesc，写完跑 `node scripts/clean_hero_descs.mjs` 去重拼接瑕疵。
 *
 * 幂等：重复运行只会新增缺失项，不会改动已有条目。
 */
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const getArg = (name, fallback = null) => {
  const i = args.indexOf(name);
  return i === -1 ? fallback : args[i + 1];
};
const SRC = getArg('--source');
const COPY_PORTRAITS = args.includes('--copy-portraits');
if (!SRC) {
  console.error('用法：node scripts/import_cdn_heroes.mjs --source <stzb_schema/herodata 路径> [--copy-portraits]');
  process.exit(1);
}

const ROOT = path.resolve(import.meta.dirname, '..');
const rd = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const wr = (p, obj, indent) => fs.writeFileSync(path.join(ROOT, p), JSON.stringify(obj, null, indent) + '\n');

/** 官方 CDN-only 清单（极简 CSV：无引号、无逗号字段） */
function readCsv(file) {
  const lines = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean);
  const head = lines[0].split(',');
  return lines.slice(1).map((l) => {
    const cells = l.split(',');
    return Object.fromEntries(head.map((k, i) => [k, (cells[i] ?? '').trim()]));
  });
}

const TROOP = { 弓: 'archer', 步: 'infantry', 骑: 'cavalry' };
const RARITY = { '4-SR': '5星', '3-R': '4星', '2-UC': '3星' };

/**
 * id 派生撞车的例外：官方 id → 本仓库 id。
 * 规则「`h{官方id − 100000}`」在撞车时退化为完整官方 id `h{官方id}`。
 */
const ID_OVERRIDES = new Map([
  // 100042 汉·骑四星曹操：短形式 h804 已被五星曹操（heroId 100804）占用
  ['100042', 'h100042'],
]);

const heroIdOf = (officialId) => {
  const oid = String(officialId);
  return (
    ID_OVERRIDES.get(oid) ??
    (Number(oid) >= 102000 ? `h${Number(oid)}` : `h${Number(oid) - 100000}`)
  );
};

/**
 * 不导入的官方 id（CDN 幽灵条目）。
 *
 * `100840`：2026-10-23 二次核查确证 —— `scripts/_official_hero.json`（947 条官方武将表）
 * 里根本没有这个 id；它的身份字段（name / uniqueName / share_desc / desc）是许褚（官方
 * `100473`），而 methodName / methodDesc / type_availible / policyDesc 整块抄自孟获
 * `100815`。`cdn_only.csv` 里仍留着这一行，这里显式跳过，否则重跑会把 `h840` 导回来。
 * 详见 `docs/许褚id解耦-2026-10-23.md` §七。
 */
const SKIP_OFFICIAL_IDS = new Set(['100840']);

const csv = readCsv(path.join(SRC, 'cdn_only.csv'));
const official = rd('scripts/hero_extra.json');
const officialList = Array.isArray(official) ? official : Object.values(official);
const byId = new Map(officialList.map((e) => [String(e.id), e]));

const heroes = rd('web/data/heroes.json');
const portraits = rd('web/data/portraits.json');
const heroMeta = rd('web/data/hero_meta.json');
const existing = new Set(heroes.map((h) => h.id));

const added = [];
const skipped = [];
const phantom = [];
const missing = [];

for (const row of csv) {
  const oid = String(row.id);
  const hid = heroIdOf(oid);
  if (SKIP_OFFICIAL_IDS.has(oid)) {
    phantom.push({ oid, hid, name: row.name });
    continue;
  }
  if (existing.has(hid)) {
    skipped.push({ oid, hid, name: row.name, quality: row.quality, methodName: row.methodName });
    continue;
  }
  const o = byId.get(oid);
  if (!o) {
    missing.push({ oid, hid, name: row.name });
    continue;
  }
  heroes.push({
    id: hid,
    name: o.name,
    rarity: RARITY[o.quality] ?? '5星',
    cost: Number(o.cost),
    faction: o.country,
    tags: /^(SP|XP)/.test(o.name) ? ['sp'] : [],
    mutualExclusionGroup: null,
    troopType: TROOP[o.type] ?? 'infantry',
    attackRange: Number(o.distance),
    baseAttack: Math.round(Number(o.attack)),
    baseDefense: Math.round(Number(o.def)),
    baseStrategy: Math.round(Number(o.ruse)),
    baseSpeed: Math.round(Number(o.speed)),
    growthAttack: Number(o.attGrow),
    growthDefense: Number(o.defGrow),
    growthStrategy: Number(o.ruseGrow),
    growthSpeed: Number(o.speedGrow),
    mainSkillId: '',
    mainSkillName: o.methodName ?? '',
    skillDesc: o.methodDesc ?? '',
  });
  existing.add(hid);
  heroMeta[hid] = o.sex === '女' ? '女' : '男';
  portraits[hid] = {
    heroId: Number(oid),
    officialName: o.name,
    note: `q${(RARITY[o.quality] ?? '5星')[0]} ${o.country}-${o.type}`,
    portrait: `/portraits/${hid}.jpg`,
    avatar: `/portraits/${hid}_s.jpg`,
  };
  added.push({ oid, hid, name: o.name, quality: o.quality, methodName: o.methodName });
}

wr('web/data/heroes.json', heroes, 2);
wr('web/data/portraits.json', portraits, 2);

/** 性别兜底：既有条目录入时漏了 sex 的，先按 portraits 的官方 id、再按同名回填 */
const byName = new Map(officialList.map((e) => [e.name, e]));
let backfilled = 0;
for (const h of heroes) {
  if (heroMeta[h.id]) continue;
  const o =
    byId.get(String(portraits[h.id]?.heroId ?? '')) ?? byName.get(h.name) ?? null;
  if (!o || !o.sex) continue;
  heroMeta[h.id] = o.sex === '女' ? '女' : '男';
  backfilled += 1;
}

wr('web/data/hero_meta.json', heroMeta, 1);

let copied = 0;
let lacked = 0;
if (COPY_PORTRAITS) {
  const dst = path.join(ROOT, 'public/portraits');
  fs.mkdirSync(dst, { recursive: true });
  // 按「目标文件缺失」补，而非只补本次新增 —— 重跑脚本时同样有效
  for (const [hid, meta] of Object.entries(portraits)) {
    for (const suffix of ['', '_s']) {
      const from = path.join(SRC, 'portraits_nowm', `${meta.heroId}${suffix}.jpg`);
      const to = path.join(dst, `${hid}${suffix}.jpg`);
      if (fs.existsSync(to)) continue;
      if (!fs.existsSync(from)) {
        lacked += 1;
        continue;
      }
      fs.copyFileSync(from, to);
      copied += 1;
    }
  }
}

const byQuality = added.reduce((m, a) => ((m[a.quality] = (m[a.quality] ?? 0) + 1), m), {});
console.log(
  `新增 ${added.length} 个武将 | 跳过（id 已在库）${skipped.length} | 幽灵条目排除 ${phantom.length} | 官方表缺行 ${missing.length}`,
);
console.log('  新增按官方质量：', byQuality);
console.log(`  heroes.json ${heroes.length} 条 | portraits ${Object.keys(portraits).length} 条 | hero_meta ${Object.keys(heroMeta).length} 条`);
if (COPY_PORTRAITS) console.log(`  复制画像 ${copied} 个文件（源缺 ${lacked} 张）`);
for (const p of phantom) console.log(`  排除幽灵条目 ${p.hid} ${p.name}（官方 ${p.oid}）— 见 SKIP_OFFICIAL_IDS`);
for (const s of skipped) console.log(`  跳过 ${s.hid} ${s.name}（${s.quality} / 主战法 ${s.methodName || '—'}）— 同 id 已在库`);
for (const m of missing) console.log(`  官方表缺行 ${m.hid} ${m.name}`);
