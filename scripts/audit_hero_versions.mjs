/**
 * 武将版本审计器（只读，不改任何数据）
 * ---------------------------------------------------------------------------
 * 目的：回答「为什么版本口径一直统一不了」——把三层数据摊开对账：
 *   L0 官方源  scripts/_official_hero.json（947 条，含 hero_id/base_hero_id/season/
 *            is_season_card/is_release/country/hero_type/skill_init）
 *   L1 卡库    web/data/heroes.json（395 条，id 体系不统一：h### / h13xx / 语义 id）
 *   L2 语料    web/data/guides/verified_teams.json（400 支 / 1200 槽）
 *
 * 产出 _out_cbg/hero_version_audit.json + .md
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const COUNTRY = { 1: '汉', 2: '魏', 3: '蜀', 4: '吴', 5: '群', 6: '晋' };
const HTYPE = { 1: 'archer', 2: 'infantry', 3: 'cavalry', 4: 'spearman' };

const off = JSON.parse(readFileSync('scripts/_official_hero.json', 'utf8'));
const OFF = Array.isArray(off) ? off : Object.values(off);
const heroesJson = JSON.parse(readFileSync('web/data/heroes.json', 'utf8'));
const LIB = heroesJson.heroes ?? heroesJson;
const vt = JSON.parse(readFileSync('web/data/guides/verified_teams.json', 'utf8'));

// ── L0 索引 ──
const offByHeroId = new Map(OFF.map((h) => [String(h.hero_id), h]));
const offReleasedByName = new Map();
for (const h of OFF) {
  if (String(h.is_release) !== '1') continue;
  if (!offReleasedByName.has(h.name)) offReleasedByName.set(h.name, []);
  offReleasedByName.get(h.name).push(h);
}
// 官方「基础卡谱系」：base_hero_id 为 0 的是基础卡，否则指向基础卡
const offBaseOf = (h) => (Number(h.base_hero_id) || Number(h.icon_hero_id) || Number(h.hero_id));

// ── L1 库卡 → 官方记录 机械映射 ──
// 规则：h### → 100###（基础卡，n<100000）；h13xxxx/h102xxx 等 n>=100000 → 官方 hero_id 本身；
//      语义 id（h21 / h102001 / h806…）无机械映射。
const libToOffId = (id) => {
  const s = String(id);
  const m = /^h(\d+)$/.exec(s);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 100000 ? String(n) : '1' + String(n).padStart(5, '0');
};
// 库名带 SP/XP 前缀，官方源 name 无前缀 → 比对前归一
const normName = (n) => String(n ?? '').replace(/^(SP|XP)/, '');

// ── A. 库卡自身校验（faction / troopType 是否与官方一致）──
const libAudit = [];
const libIndex = new Map();
for (const c of LIB) {
  const oid = libToOffId(c.id);
  const o = oid ? offByHeroId.get(oid) : null;
  const rec = {
    id: c.id,
    name: c.name,
    libFaction: c.faction,
    libTroop: c.troopType,
    libMain: c.mainSkillName ?? '',
    offHeroId: oid,
    mapped: !!o,
    offName: o?.name ?? null,
    offFaction: o ? (COUNTRY[o.country] ?? 'c' + o.country) : null,
    offTroop: o ? (HTYPE[o.hero_type] ?? 't' + o.hero_type) : null,
    offSeason: o?.season ?? null,
    offIsSeasonCard: o ? String(o.is_season_card) === '1' : null,
    offRelease: o ? String(o.is_release) === '1' : null,
    offBaseHeroId: o ? offBaseOf(o) : null,
    issues: [],
  };
  if (!oid) rec.issues.push('语义id·无机械映射');
  else if (!o) rec.issues.push('官方源无此 hero_id');
  else {
    if (normName(o.name) !== normName(c.name)) rec.issues.push(`名字不符(官方:${o.name})`);
    if (COUNTRY[o.country] && COUNTRY[o.country] !== c.faction) rec.issues.push(`阵营不符(官方:${COUNTRY[o.country]})`);
    if (HTYPE[o.hero_type] && HTYPE[o.hero_type] !== c.troopType) rec.issues.push(`兵种不符(官方:${HTYPE[o.hero_type]})`);
    if (String(o.is_release) !== '1') rec.issues.push('官方未上线(is_release=0)');
  }
  libAudit.push(rec);
  libIndex.set(String(c.id), rec);
}

// ── B. 库缺版本（官方已上线版本数 > 库版本数）──
const libByName = new Map();
for (const c of LIB) {
  if (!libByName.has(c.name)) libByName.set(c.name, []);
  libByName.get(c.name).push(c);
}
const missingVersions = [];
for (const [name, offs] of offReleasedByName) {
  const libCards = libByName.get(name) ?? [];
  if (offs.length > libCards.length) {
    missingVersions.push({
      name,
      officialReleased: offs.length,
      inLib: libCards.length,
      officialList: offs.map((h) => ({
        heroId: h.hero_id,
        faction: COUNTRY[h.country] ?? 'c' + h.country,
        troop: HTYPE[h.hero_type] ?? 't' + h.hero_type,
        season: h.season,
        isSeasonCard: String(h.is_season_card) === '1',
        skillInit: h.skill_init,
      })),
      libList: libCards.map((c) => ({ id: c.id, faction: c.faction, troop: c.troopType, main: c.mainSkillName ?? '' })),
    });
  }
}

// ── C. 语料槽位风险 ──
const slotAudit = [];
const useCount = new Map();
for (const t of vt.teams) {
  for (const s of t.slots ?? []) {
    const hid = String((s.heroIds ?? [])[0] ?? '');
    const lib = libIndex.get(hid);
    const risk = [];
    if (!lib) risk.push('heroId 不在卡库');
    else {
      for (const i of lib.issues) risk.push(i);
      if (lib.offIsSeasonCard === true) risk.push('赛季卡(SP)');
    }
    const offs = offReleasedByName.get(s.heroName) ?? [];
    const libCards = libByName.get(s.heroName) ?? [];
    if (offs.length > libCards.length) risk.push(`库缺版本(官方${offs.length}/库${libCards.length})`);
    if (offs.length > 1 && libCards.length === 1) risk.push('库里仅1版本·无法表达多版本');
    useCount.set(s.heroName, (useCount.get(s.heroName) ?? 0) + 1);
    slotAudit.push({
      team: t.id,
      teamName: t.name,
      pos: s.pos,
      heroName: s.heroName,
      heroId: hid,
      libFaction: lib?.libFaction ?? null,
      libTroop: lib?.libTroop ?? null,
      libMain: lib?.libMain ?? null,
      offSeason: lib?.offSeason ?? null,
      offRelease: lib?.offRelease ?? null,
      srcUrl: (t.sources ?? [])[0]?.url ?? '',
      srcHow: (t.sources ?? [])[0]?.how ?? '',
      risk,
    });
  }
}

// ── 汇总 ──
const risky = slotAudit.filter((x) => x.risk.length);
const riskKinds = new Map();
for (const x of risky) for (const r of x.risk) riskKinds.set(r, (riskKinds.get(r) ?? 0) + 1);
const missingSorted = missingVersions
  .map((m) => ({ ...m, used: useCount.get(m.name) ?? 0 }))
  .sort((a, b) => b.used - a.used);

const summary = {
  officialTotal: OFF.length,
  officialReleased: OFF.filter((h) => String(h.is_release) === '1').length,
  officialReleased5: OFF.filter((h) => String(h.is_release) === '1' && Number(h.quality) >= 5).length,
  libTotal: LIB.length,
  lib5: LIB.filter((c) => c.rarity === '5星').length,
  libUnmapped: libAudit.filter((r) => !r.mapped).length,
  libWithIssues: libAudit.filter((r) => r.issues.length).length,
  slots: slotAudit.length,
  riskySlots: risky.length,
  namesMissingVersions: missingVersions.length,
  slotsOnMissingNames: missingSorted.reduce((a, m) => a + m.used, 0),
  riskKinds: Object.fromEntries([...riskKinds.entries()].sort((a, b) => b[1] - a[1])),
};

mkdirSync('_out_cbg', { recursive: true });
writeFileSync(
  '_out_cbg/hero_version_audit.json',
  JSON.stringify({ summary, libAudit, missingVersions: missingSorted, slotAudit }, null, 1),
);

// ── MD 报告 ──
const L = [];
L.push('# 武将版本审计报告');
L.push('');
L.push(`生成时间：${new Date().toISOString()}`);
L.push('');
L.push('## 0. 三层规模');
L.push('| 层 | 规模 | 说明 |');
L.push('|---|---|---|');
L.push(`| L0 官方源 | ${summary.officialTotal} 条（已上线 ${summary.officialReleased}，其中五星 ${summary.officialReleased5}） | 带 hero_id / base_hero_id / season / is_season_card / is_release |`);
L.push(`| L1 卡库 heroes.json | ${summary.libTotal} 张（五星 ${summary.lib5}） | **无 season / is_release / 官方 hero_id**；id 体系 3 种 |`);
L.push(`| L2 语料 | ${vt.teams.length} 支 / ${summary.slots} 槽 | 槽位 faction/troop 是 heroId 的回显，非独立证据 |`);
L.push('');
L.push('## 1. 卡库自身问题');
L.push(`- 无法机械映射到官方 hero_id：${summary.libUnmapped} 张（语义 id）`);
L.push(`- 有问题的卡：${summary.libWithIssues} 张`);
const badLib = libAudit.filter((r) => r.issues.length);
for (const r of badLib.slice(0, 40)) {
  L.push(`  - \`${r.id}\` ${r.name}（库:${r.libFaction}/${r.libTroop}）→ ${r.issues.join('、')}${r.offHeroId ? ` [官方 ${r.offHeroId} ${r.offFaction}/${r.offTroop} season=${r.offSeason} release=${r.offRelease ? 1 : 0}]` : ''}`);
}
if (badLib.length > 40) L.push(`  - …另有 ${badLib.length - 40} 张，见 json`);
L.push('');
L.push('## 2. 库缺版本（官方已上线版本数 > 库版本数），按语料用量排序');
L.push('| 将名 | 官方已上线 | 库 | 语料槽数 | 官方版本明细 |');
L.push('|---|---|---|---|---|');
for (const m of missingSorted.slice(0, 45)) {
  L.push(
    `| ${m.name} | ${m.officialReleased} | ${m.inLib} | ${m.used} | ${m.officialList
      .map((o) => `${o.faction}${o.troop === 'archer' ? '弓' : o.troop === 'infantry' ? '步' : o.troop === 'cavalry' ? '骑' : o.troop}${o.season !== 'N' ? '·' + o.season : ''}`)
      .join(' / ')} |`,
  );
}
L.push(`- 共 ${missingVersions.length} 个将名缺版本，覆盖语料 ${summary.slotsOnMissingNames} 槽`);
L.push('');
L.push('## 3. 语料槽位风险分布');
L.push('| 风险类型 | 槽数 |');
L.push('|---|---|');
for (const [k, v] of [...riskKinds.entries()].sort((a, b) => b[1] - a[1])) L.push(`| ${k} | ${v} |`);
L.push(`- 有风险槽位：${summary.riskySlots} / ${summary.slots}`);
L.push('');
L.push('## 4. 高危槽位明细（未上线卡 / 语义 id / 映射异常）');
for (const x of risky.filter((r) => r.risk.some((k) => /未上线|语义id|不符|不在卡库/.test(k))).slice(0, 60)) {
  L.push(`- ${x.team} ${x.teamName} · ${x.pos} ${x.heroName} \`${x.heroId}\` → ${x.risk.join('、')} | 原文: ${x.srcUrl || '—'}`);
}
writeFileSync('_out_cbg/hero_version_audit.md', L.join('\n') + '\n');

console.log('== 汇总 ==');
console.log(JSON.stringify(summary, null, 1));
console.log('\n库问题卡（前 20）:');
for (const r of badLib.slice(0, 20)) console.log(' ', r.id, r.name, '→', r.issues.join('、'));
console.log('\n缺版本将名 Top15（按语料用量）:');
for (const m of missingSorted.slice(0, 15)) console.log(` ${m.name}: 官方${m.officialReleased} / 库${m.inLib} / 语料用${m.used}`);
