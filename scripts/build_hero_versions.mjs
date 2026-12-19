/**
 * 建权威版本表 + 卡库对账修正
 * ---------------------------------------------------------------------------
 * ⚠️ 关键发现（2026-12-06）：库 id **不可机械映射**官方 hero_id。
 *   · h804 实际是官方 100804（曹操-汉-骑·举义诛暴），但 id 写成 h804 → 机械映射会当成 100042（献刀七星）
 *   · h100042 才是官方 100042；另有 11 张语义 id（h21/h30…）根本无机械映射
 *   ⇒ 本脚本改为**按属性反查**（名字+阵营+兵种+主战法名），id 只作候选提示，冲突全部报告。
 *
 * 数据源：
 *   scripts/_official_hero.json  946 条（剔 1 条 hero_id=3「默认头像」脏行）
 *   scripts/hero_extra.json      394 条（官方面板 + uniqueName + 主战法名）
 *   scripts/skill_extra.json     647 条（战法 id → name/desc）
 *   web/data/heroes.json         395 张（现卡库）
 *
 * 产出：
 *   web/data/hero_versions.json  全量版本表（641 已上线）+ byLibId 权威映射 + 冲突清单
 *   web/data/heroes.json         注入版本维度 + **修正被证伪的字段**（阵营/兵种/cost/星级/攻击距离/主战法名）
 *
 * 用法：node scripts/build_hero_versions.mjs [--dry] [--fix]
 */
import { readFileSync, writeFileSync } from 'node:fs';

const DRY = process.argv.includes('--dry');
const FIX = process.argv.includes('--fix');
const COUNTRY = { 1: '汉', 2: '魏', 3: '蜀', 4: '吴', 5: '群', 6: '晋' };
const HTYPE = { 1: 'archer', 2: 'infantry', 3: 'cavalry', 4: 'spearman' };
const HTYPE_CN = { 弓: 'archer', 步: 'infantry', 骑: 'cavalry', 枪: 'spearman' };
const RARITY = { 5: '5星', 4: '4星', 3: '3星', 2: '2星', 1: '1星' };
const normName = (n) => String(n ?? '').replace(/^(SP|XP)/, '');

const offRaw = JSON.parse(readFileSync('scripts/_official_hero.json', 'utf8'));
const OFF_ALL = Array.isArray(offRaw) ? offRaw : Object.values(offRaw);
const OFF = OFF_ALL.filter((h) => Number(h.hero_id) >= 100000);
const OFF_EXCLUDED = OFF_ALL.filter((h) => Number(h.hero_id) < 100000).map((h) => ({
  hero_id: h.hero_id,
  name: h.name,
  why: 'hero_id < 100000，官方包占位/脏行，不参与建表',
}));
// 官方源补丁：_official_hero.json 缺记录/缺面板的卡（每条带 evidence）
const PATCH = JSON.parse(readFileSync('scripts/guides/official_hero_patch.json', 'utf8'));
const PATCH_RECORDS = PATCH.records ?? [];
const PATCH_PANELS = new Map((PATCH.panels ?? []).map((x) => [String(x.hero_id), x]));
// 绝版覆盖（官方公告：移出卡包，已拥有可用）——is_release 强制置 0
const RELEASE_OVERRIDES = new Map((PATCH.releaseOverrides ?? []).map((x) => [String(x.hero_id), x]));
for (const [id, ov] of RELEASE_OVERRIDES) {
  const rec = OFF.find((h) => String(h.hero_id) === id);
  if (rec) rec.is_release = ov.is_release ?? 0;
}
for (const r of PATCH_RECORDS) {
  if (!OFF.some((h) => String(h.hero_id) === String(r.hero_id))) OFF.push({ ...r });
}
const heRaw = JSON.parse(readFileSync('scripts/hero_extra.json', 'utf8'));
const HE = Array.isArray(heRaw) ? heRaw : Object.values(heRaw);
const seRaw = JSON.parse(readFileSync('scripts/skill_extra.json', 'utf8'));
const SE = Array.isArray(seRaw) ? seRaw : Object.values(seRaw);
const LIB = JSON.parse(readFileSync('web/data/heroes.json', 'utf8'));

const heById = new Map(HE.map((h) => [String(h.id), h]));
const seById = new Map(SE.map((s) => [String(s.id), s]));
const offById = new Map(OFF.map((h) => [String(h.hero_id), h]));

const unifiedId = (officialHeroId) => {
  const s = String(officialHeroId);
  return s.startsWith('100') ? 'h' + String(Number(s.slice(3))) : 'h' + s;
};
const mainNameOf = (o) =>
  heById.get(String(o.hero_id))?.methodName ??
  seById.get(String(o.skill_init))?.name ??
  PATCH_RECORDS.find((r) => String(r.hero_id) === String(o.hero_id))?.mainSkillName ??
  PATCH_PANELS.get(String(o.hero_id))?.mainSkillName ??
  '';

// 面板吻合度：库卡 vs 官方 hero_extra（用于属性完全相同的赛季卡对做最终裁决）
const panelMatch = (o, c) => {
  const he = heById.get(String(o.hero_id));
  if (!he) return 0;
  const pairs = [
    ['baseAttack', he.attack],
    ['baseDefense', he.def],
    ['baseStrategy', he.ruse],
    ['baseSpeed', he.speed],
    ['growthAttack', he.attGrow],
    ['growthDefense', he.defGrow],
    ['growthStrategy', he.ruseGrow],
    ['growthSpeed', he.speedGrow],
  ];
  let n = 0;
  for (const [f, ov] of pairs) {
    if (ov == null || ov === '') continue;
    if (Math.abs(Number(ov) - Number(c[f])) < 0.005) n++;
  }
  return n;
};

// ── 版本表（全量官方卡）──
const cards = OFF.map((h) => {
  const he = heById.get(String(h.hero_id));
  const patch = PATCH_PANELS.get(String(h.hero_id));
  const patchRec = PATCH_RECORDS.find((r) => String(r.hero_id) === String(h.hero_id));
  return {
    officialHeroId: Number(h.hero_id),
    baseHeroId: Number(h.base_hero_id) || Number(h.icon_hero_id) || Number(h.hero_id),
    name: h.name,
    faction: COUNTRY[h.country] ?? 'c' + h.country,
    troopType: HTYPE[h.hero_type] ?? 't' + h.hero_type,
    cost: Number(h.cost) / 10,
    rarity: RARITY[h.quality] ?? h.quality + '星',
    attackRange: Number(h.hit_range),
    season: h.season,
    isSeasonCard: String(h.is_season_card) === '1',
    isSpCard: String(h.is_sp_card) === '1',
    isRelease: String(h.is_release) === '1',
    mainSkillOfficialId: Number(h.skill_init),
    mainSkillName: patch?.mainSkillName || patchRec?.mainSkillName || mainNameOf(h),
    uniqueName:
      he?.uniqueName ??
      (patchRec
        ? `${patchRec.name}-${COUNTRY[h.country] ?? ''}-${HTYPE[h.hero_type] === 'cavalry' ? '骑' : HTYPE[h.hero_type] === 'infantry' ? '步' : HTYPE[h.hero_type] === 'archer' ? '弓' : '枪'}`
        : ''),
    hasPanel: !!he || !!patch || !!patchRec?.base,
    panelSource: he ? 'hero_extra' : patch || patchRec?.base ? 'official_hero_patch' : '',
    evidence: patch?.evidence || patchRec?.evidence || '',
    obtainable: String(h.is_release) === '1',
    releaseNote: RELEASE_OVERRIDES.get(String(h.hero_id))?.reason ?? '',
    releaseEvidence: RELEASE_OVERRIDES.get(String(h.hero_id))?.evidence ?? '',
    mainSkillImplemented: undefined,
    secondTroops: he?.type_availible ?? '',
    unifiedId: unifiedId(h.hero_id),
  };
});
const cardByOffId = new Map(cards.map((c) => [String(c.officialHeroId), c]));
// ⚠ 派生 id 会撞车：官方 100042 派生成 h42，但库里 h42 位已被五星曹操(100804)占用，
//   库实际用 h100042。故 unifiedId 以「库内实际 id」为准，派生值只留作参考。
for (const c of cards) c.derivedUnifiedId = c.unifiedId;

// ── 按属性反查 + 机械 id 双证据判定：库卡 → 官方卡 ──
// 判定规则：
//   ① 机械 id 候选存在且「名字/兵种/主战法名」全对 → 采信该 id；阵营/cost/星级/距离不符 = **库字段错**（--fix 修正）
//   ② 机械 id 候选属性对不上（主战法名或兵种不符）→ **id 错**，改用属性反查
//   ③ 语义 id（无机械候选）→ 纯属性反查
//   收敛顺序：已上线优先 → 前缀/赛季优先（SP→赛季卡，XP→season=XP，其余→基础卡）→ cost/星级/攻击距离
const mapping = [];
for (const c of LIB) {
  const name = normName(c.name);
  const main = c.mainSkillName ?? '';
  const prefix = /^(SP|XP)/.exec(String(c.name))?.[1] ?? '';
  const m = /^h(\d+)$/.exec(String(c.id));
  const mechId = m ? (Number(m[1]) >= 100000 ? String(Number(m[1])) : '1' + String(Number(m[1])).padStart(5, '0')) : null;
  const mech = mechId ? offById.get(mechId) : null;

  const attrOk = (o, { needFaction = true } = {}) =>
    normName(o.name) === name &&
    HTYPE[o.hero_type] === c.troopType &&
    (mainNameOf(o) === main || !main) &&
    (!needFaction || COUNTRY[o.country] === c.faction);

  const prefer = (list) => {
    let l = list;
    const rel = l.filter((o) => String(o.is_release) === '1');
    if (rel.length) l = rel;
    if (prefix === 'SP') {
      const sp = l.filter((o) => String(o.is_season_card) === '1' || String(o.is_sp_card) === '1' || o.season === 'SP');
      if (sp.length) l = sp;
    } else if (prefix === 'XP') {
      const xp = l.filter((o) => o.season === 'XP');
      if (xp.length) l = xp;
    } else {
      const base = l.filter((o) => String(o.is_season_card) !== '1' && String(o.is_sp_card) !== '1' && o.season === 'N');
      if (base.length) l = base;
    }
    const narrow = l.filter(
      (o) =>
        Math.abs(Number(o.cost) / 10 - Number(c.cost)) < 0.01 &&
        (RARITY[o.quality] ?? '') === c.rarity &&
        Number(o.hit_range) === Number(c.attackRange),
    );
    if (narrow.length) l = narrow;
    // 最终裁决：面板数值吻合度（102001 vs 132001 这类属性完全相同的赛季卡对）
    if (l.length > 1) {
      const scored = l.map((o) => ({ o, s: panelMatch(o, c) })).sort((a, b) => b.s - a.s);
      if (scored[0].s > 0 && (scored.length === 1 || scored[0].s > scored[1].s)) return [scored[0].o];
    }
    return l;
  };

  let pick = null;
  let how = '';
  const conflicts = [];

  if (mech && attrOk(mech, { needFaction: false })) {
    // ① 机械 id 属性对得上（阵营可能错）
    pick = mech;
    how = '机械id属性吻合';
    if (COUNTRY[mech.country] !== c.faction) conflicts.push(`库阵营错: 库${c.faction} → 官方${COUNTRY[mech.country]}`);
  } else {
    // ②③ 属性反查
    const strict = OFF.filter((o) => attrOk(o));
    const noFaction = OFF.filter((o) => attrOk(o, { needFaction: false }));
    const pool = strict.length ? strict : noFaction;
    if (pool.length === 1) {
      pick = pool[0];
      how = strict.length ? '属性精确唯一' : '属性唯一(库阵营错)';
    } else if (pool.length > 1) {
      const narrowed = prefer(pool);
      if (narrowed.length === 1) {
        pick = narrowed[0];
        how = `属性+三级收敛(原候选 ${pool.map((o) => o.hero_id).join('/')})`;
      } else {
        how = `多候选未收敛(${pool.map((o) => `${o.hero_id}/${o.season}`).join('/')})`;
      }
    } else {
      how = '无候选';
    }
    if (pick && mechId && String(pick.hero_id) !== mechId) {
      conflicts.push(`id 错: 机械 ${mechId}(${mech ? mainNameOf(mech) || mech.name : '无此卡'}) → 应为 ${pick.hero_id}`);
    }
    if (!pick) {
      const byName = OFF.filter((o) => normName(o.name) === name);
      if (byName.length)
        conflicts.push(
          `同名官方卡存在但属性对不上：${byName.map((o) => `${o.hero_id}(${COUNTRY[o.country]}${HTYPE[o.hero_type]}/${mainNameOf(o) || '?'}/rel${o.is_release})`).join('/')}`,
        );
    }
  }
  mapping.push({
    libId: String(c.id),
    name: c.name,
    officialHeroId: pick ? Number(pick.hero_id) : null,
    how,
    mechId,
    conflicts,
    strictCount: OFF.filter((o) => attrOk(o)).length,
    looseCount: OFF.filter((o) => attrOk(o, { needFaction: false })).length,
  });
}
const mapByLibId = new Map(mapping.map((m) => [m.libId, m]));
// 库内实际 id 覆盖 unifiedId
for (const m of mapping) {
  if (!m.officialHeroId) continue;
  const card = cardByOffId.get(String(m.officialHeroId));
  if (card) card.unifiedId = m.libId;
}

// ── 字段对账（库 vs 官方）──
const fieldDiffs = [];
for (const c of LIB) {
  const mp = mapByLibId.get(String(c.id));
  if (!mp?.officialHeroId) continue;
  const v = cardByOffId.get(String(mp.officialHeroId));
  if (!v) continue;
  const diffs = [];
  if (v.faction !== c.faction) diffs.push({ f: 'faction', lib: c.faction, off: v.faction });
  if (v.troopType !== c.troopType) diffs.push({ f: 'troopType', lib: c.troopType, off: v.troopType });
  if (Math.abs(v.cost - Number(c.cost)) > 0.01) diffs.push({ f: 'cost', lib: c.cost, off: v.cost });
  if (v.rarity !== c.rarity) diffs.push({ f: 'rarity', lib: c.rarity, off: v.rarity });
  if (v.attackRange !== Number(c.attackRange)) diffs.push({ f: 'attackRange', lib: c.attackRange, off: v.attackRange });
  if (v.mainSkillName && c.mainSkillName && v.mainSkillName !== c.mainSkillName)
    diffs.push({ f: 'mainSkillName', lib: c.mainSkillName, off: v.mainSkillName });
  if (!v.isRelease) diffs.push({ f: 'isRelease', lib: '库里在用', off: '官方未上线' });
  // 面板核对（hero_extra 有面板时）
  const he = heById.get(String(v.officialHeroId));
  if (he) {
    const pairs = [
      ['baseAttack', he.attack],
      ['baseDefense', he.def],
      ['baseStrategy', he.ruse],
      ['baseSpeed', he.speed],
      ['growthAttack', he.attGrow],
      ['growthDefense', he.defGrow],
      ['growthStrategy', he.ruseGrow],
      ['growthSpeed', he.speedGrow],
    ];
    for (const [f, ov] of pairs) {
      if (ov == null || ov === '') continue;
      if (Math.abs(Number(ov) - Number(c[f])) > 0.005) diffs.push({ f, lib: c[f], off: Number(ov) });
    }
  }
  if (diffs.length) fieldDiffs.push({ libId: String(c.id), name: c.name, officialHeroId: v.officialHeroId, uniqueName: v.uniqueName, diffs });
}

// ── 库缺卡 ──
const libOfficialIds = new Set(mapping.map((m) => m.officialHeroId).filter(Boolean));
const released = cards.filter((c) => c.isRelease);
const missing = released.filter((c) => !libOfficialIds.has(c.officialHeroId));

// ── 报告 ──
console.log('== 映射统计 ==');
const okMap = mapping.filter((m) => m.officialHeroId);
console.log(`库 ${LIB.length} 张 | 成功反查 ${okMap.length} | 失败 ${LIB.length - okMap.length}`);
const idConflict = mapping.filter((m) => m.conflicts.some((x) => x.startsWith('id 错')));
console.log(`\n⚠ 库 id 错（机械映射 ≠ 属性反查）：${idConflict.length} 张（这些 id 会误导一切按 id 查官方数据的逻辑）`);
for (const m of idConflict.slice(0, 20)) console.log(`  ${m.libId} ${m.name} → 官方 ${m.officialHeroId}（${m.how}）| ${m.conflicts.join('；')}`);
const unmapped = mapping.filter((m) => !m.officialHeroId);
console.log(`\n❌ 反查失败：${unmapped.length} 张`);
for (const m of unmapped) console.log(`  ${m.libId} ${m.name} | ${m.how} | ${m.conflicts.join('；')}`);

console.log(`\n== 字段对账差异：${fieldDiffs.length} 张卡 ==`);
for (const d of fieldDiffs.slice(0, 30)) {
  console.log(`  ${d.libId} ${d.name}${d.uniqueName ? '(' + d.uniqueName + ')' : ''} → ${d.diffs.map((x) => `${x.f}: 库${x.lib}→官方${x.off}`).join('；')}`);
}
if (fieldDiffs.length > 30) console.log(`  …另有 ${fieldDiffs.length - 30} 张，见 json`);

console.log(`\n== 库缺已上线卡：${missing.length} 张（有面板 ${missing.filter((c) => c.hasPanel).length} / 无面板 ${missing.filter((c) => !c.hasPanel).length}）==`);
console.log('有面板可立即补:', missing.filter((c) => c.hasPanel).map((c) => `${c.uniqueName || c.name}(${c.unifiedId})`).join(' '));

if (DRY) {
  console.log('\n[dry] 未写盘');
  process.exit(0);
}

// ── 写版本表 ──
writeFileSync(
  'web/data/hero_versions.json',
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      note: '权威武将版本表。⚠ 库 id 不可机械映射官方 hero_id（h804 实为 100804）——必须用 byLibId 权威映射。',
      counts: {
        officialTotal: cards.length,
        released: released.length,
        inLib: LIB.length,
        releasedMissingInLib: missing.length,
        missingWithPanel: missing.filter((c) => c.hasPanel).length,
        missingWithoutPanel: missing.filter((c) => !c.hasPanel).length,
        idConflicts: idConflict.length,
        unmapped: unmapped.length,
        fieldDiffs: fieldDiffs.length,
      },
      excludedOfficialRows: OFF_EXCLUDED,
      byLibId: Object.fromEntries(okMap.map((m) => [m.libId, m.officialHeroId])),
      aliasToUnifiedId: Object.fromEntries(
        okMap.filter((m) => !/^h\d+$/.test(m.libId)).map((m) => [m.libId, unifiedId(m.officialHeroId)]),
      ),
      mapping,
      fieldDiffs,
      cards,
    },
    null,
    1,
  ),
);

// ── 注入版本维度（+ --fix 时修正被证伪字段）──
let fixed = 0;
for (const c of LIB) {
  const mp = mapByLibId.get(String(c.id));
  if (!mp?.officialHeroId) continue;
  const v = cardByOffId.get(String(mp.officialHeroId));
  if (!v) continue;
  c.officialHeroId = v.officialHeroId;
  c.baseHeroId = v.baseHeroId;
  c.season = v.season;
  c.isSeasonCard = v.isSeasonCard;
  c.isSpCard = v.isSpCard;
  c.isRelease = v.isRelease;
  c.obtainable = v.obtainable; // is_release=1 才可再获取；false = 绝版，已拥有仍可用
  if (v.releaseNote) c.releaseNote = v.releaseNote;
  if (v.releaseEvidence) c.releaseEvidence = v.releaseEvidence;
  if (v.uniqueName) c.uniqueName = v.uniqueName;
  if (v.secondTroops) c.secondTroopsOfficial = v.secondTroops;
  if (!/^h\d+$/.test(String(c.id))) c.aliases = [String(c.id)];
  if (FIX) {
    const d = fieldDiffs.find((x) => x.libId === String(c.id));
    if (d) {
      for (const x of d.diffs) {
        if (x.f === 'isRelease') continue; // 只标记不改行为
        c[x.f] = x.off;
        fixed++;
      }
    }
  }
}
writeFileSync('web/data/heroes.json', JSON.stringify(LIB, null, 1));
console.log(`\n已写 web/data/hero_versions.json；注入 heroes.json 版本维度${FIX ? `，修正字段 ${fixed} 处` : '（未开 --fix，字段差异只报告）'}`);
