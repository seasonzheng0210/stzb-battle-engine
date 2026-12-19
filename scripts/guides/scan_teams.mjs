/**
 * 全量扫描语料 → 抽取成队配置候选（三将 + 每格战法）
 *
 * 用法：node scripts/guides/scan_teams.mjs
 * 输出：web/data/guides/team_candidates.json（未被配方库覆盖的三将候选，按 docs 排序）
 *
 * 抽取策略（只抄原文，不编）：
 *  - 行级模式 A：`武将名：战法+战法~兵种【特性】加点`（逐字行）
 *  - 行级模式 B：`(大营|中军|前锋)[:：]\s*武将名`，战法在同段邻行
 *  - 行级模式 C：同一行出现 ≥2 个不同武将名（如「前锋董卓 中军刘备 大营庞统」）
 *  - 组队窗口：连续 ~6 行内收集到 3 个不同武将的格子即合成一队；
 *    每格要求 ≥1 个战法名命中，否则该格标 null（登记时人工回原文）
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DIR = path.join(ROOT, 'web/data/guides');

const heroes = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/data/heroes.json'), 'utf8'));
const heroList = Array.isArray(heroes) ? heroes : (heroes.heroes ?? []);
// 4 星及以下不进池（口径：不编/不收低星）；名字按长度倒序防「SP赵云」被「赵云」截胡
const HERO_NAMES = [...new Set(heroList.map((h) => h.name))].sort((a, b) => b.length - a.length);

const sk = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/data/skill_desc.json'), 'utf8'));
const skillArr = Array.isArray(sk) ? sk : Object.values(sk);
const SKILL_NAMES = skillArr.map((s) => s.name).sort((a, b) => b.length - a.length);

function buildRe(names) {
  const esc = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp('(' + esc.join('|') + ')', 'g');
}
const HERO_RE = buildRe(HERO_NAMES);
const SKILL_RE = buildRe(SKILL_NAMES);

// ── 读全部语料 ──
const articles = [];
for (const f of ['articles.json', 'ds_articles.json']) {
  try {
    const j = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
    const a = Array.isArray(j.articles) ? j.articles : Object.values(j.articles ?? j);
    articles.push(...a);
  } catch { /* 缺文件跳过 */ }
}

const POS_RE = /(大营|中军|前锋|主将|副将)/;
const TROOP_RE = /(禁卫|重步|轻骑|重骑|弓兵|弩兵|长枪|藤甲兵|象兵|游骑|西凉铁骑|白毦兵|虎豹骑|飞熊军|丹阳兵|无当飞军|解烦兵|青州兵|大戟士|先登死士|白马义从|黑山军|铁壁卫|虎卫军|连弩兵|妖兵|羽林军)/;
const POINT_RE = /(全防|全谋|全攻|追速|攻防|防谋|半攻半谋|全速|攻速|谋速)/;
const SKILL_SET = new Set(SKILL_NAMES);
const TRAIT_RE = /【([^】]{2,8})】/g;

/** 一行里命中的武将（含位置前缀）与战法。战法按「本武将名 → 下一武将名」分段严格归属 */
function parseLine(line) {
  const t = line.replace(/<[^>]+>/g, '');
  if (t.length > 160) return null; // 长段（战报分析等）不算配置行
  const heroHits = [];
  for (const m of t.matchAll(HERO_RE)) {
    const idx = m.index;
    const before = t.slice(Math.max(0, idx - 8), idx);
    const pos = (before.match(/大营|中军|前锋/) ?? [null])[0];
    heroHits.push({ name: m[1], pos, idx });
  }
  if (!heroHits.length) return null;
  const troop = (t.match(TROOP_RE) ?? [null])[0];
  const points = (t.match(POINT_RE) ?? [null])[0];
  const traits = [...t.matchAll(TRAIT_RE)].map((m) => m[1])
    .filter((x) => !SKILL_SET.has(x) && !TROOP_RE.test(x) && !POINT_RE.test(x))
    .slice(0, 2);
  // 每个武将的战法段：从其名字末尾到下一武将名（或行尾）
  for (let i = 0; i < heroHits.length; i++) {
    const start = heroHits[i].idx + heroHits[i].name.length;
    const end = i + 1 < heroHits.length ? heroHits[i + 1].idx : t.length;
    const seg = t.slice(start, Math.min(end, start + 80));
    heroHits[i].skills = [...new Set([...seg.matchAll(SKILL_RE)].map((m) => m[1]))];
  }
  const skills = [...new Set(heroHits.flatMap((h) => h.skills))];
  return { line: t.trim(), heroes: heroHits, skills, troop, points, traits, hasPos: POS_RE.test(t) };
}

// ── 主循环：滑窗组队 ──
const teams = new Map(); // key: 三将排序 → { heroes, docs: Map(docId → slots) }

for (const a of articles) {
  const raw = String(a.text ?? a.content ?? '');
  const lines = raw.replace(/<[^>]+>/g, '\n').split(/\n+/).filter((l) => l.trim());
  const docId = a.id ?? a.url ?? a.title;
  const src = { id: docId, title: a.title ?? '', url: a.url ?? '', date: a.date ?? '' };

  // 收集带武将的行：优先「同行严格归属」（hero：战法+战法），窗口合并仅作 0 战法格的兜底
  const parsed = [];
  for (let i = 0; i < lines.length; i++) {
    const p = parseLine(lines[i]);
    if (p) parsed.push({ ...p, i });
  }

  // 滑窗：从每个配置行出发，向后 6 行内凑 3 个不同武将
  for (let k = 0; k < parsed.length; k++) {
    const slotsByHero = new Map();
    for (let j = k; j < parsed.length && parsed[j].i - parsed[k].i <= 6; j++) {
      const p = parsed[j];
      for (const h of p.heroes) {
        if (!slotsByHero.has(h.name)) {
          slotsByHero.set(h.name, { skills: [], pos: h.pos, line: p.line, troop: p.troop, points: p.points, traits: p.traits, ownLine: false });
        }
        const rec = slotsByHero.get(h.name);
        // 同行严格：战法取该武将自己的分段（h.skills），窗口合并仅作 0 战法格兜底
        if (h.skills?.length) {
          rec.skills.push(...h.skills);
          if (p.heroes.length <= 2) rec.ownLine = true;
          if (!rec.troop && p.troop) rec.troop = p.troop;
          if (!rec.points && p.points) rec.points = p.points;
          if (!rec.traits?.length && p.traits?.length) rec.traits = p.traits;
        } else if (!rec.skills.length && p.skills.length && p.heroes.length === 1) {
          rec.skills.push(...p.skills);
        }
        if (!rec.pos && h.pos) rec.pos = h.pos;
      }
      if (slotsByHero.size >= 3) break;
    }
    if (slotsByHero.size < 3) continue;

    // 每格去重战法（去掉同名武将主战法误伤：保留即可，人工核对）
    const heroNames = [...slotsByHero.keys()].slice(0, 3);
    const key = [...heroNames].sort().join('+');
    const slots = heroNames.map((n) => {
      const r = slotsByHero.get(n);
      const uniq = [...new Set(r.skills)].slice(0, 4);
      return { hero: n, pos: r.pos, skills: uniq, troop: r.troop, points: r.points, traits: r.traits, ownLine: r.ownLine };
    });
    const validSlots = slots.filter((s) => s.skills.length > 0).length;
    if (validSlots < 2) continue; // 至少 2 格有战法证据

    if (!teams.has(key)) teams.set(key, { heroes: [...heroNames].sort(), slotsByDoc: new Map() });
    const t = teams.get(key);
    // 该文档内取最完整的一版
    const prev = t.slotsByDoc.get(docId);
    if (!prev || validSlots > prev.slots.filter((s) => s.skills.length > 0).length) {
      t.slotsByDoc.set(docId, { slots, src });
    }
  }
}

// ── 与配方库对账 ──
const recipes = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/data/teams/recipes.json'), 'utf8'));
const rArr = Array.isArray(recipes) ? recipes : (recipes.recipes ?? []);
const hName = new Map(heroList.map((h) => [h.id, h.name]));
const covered = new Set();
for (const r of rArr) {
  // ★ 语料层（r_cs_*）本身就是由本脚本的候选生成的：不能算「已覆盖」，
  //   否则重跑扫描 → 候选被过滤 → gen_lineups_corpus 从零重写 → 之前的登记全被洗掉
  if (String(r.id).startsWith('r_cs_')) continue;
  const names = new Set();
  for (const s of r.slots ?? []) for (const id of s.hero?.ids ?? []) names.add(hName.get(id) ?? id);
  if (names.size) covered.add([...names].sort().join('+'));
}

// ── 输出 ──
const out = [];
for (const [key, t] of teams) {
  if (covered.has(key)) continue;
  const docs = [...t.slotsByDoc.values()];
  out.push({
    key,
    heroes: t.heroes,
    docs: docs.length,
    candidates: docs.slice(0, 3).map((d) => ({ slots: d.slots, ...d.src })),
  });
}
out.sort((a, b) => b.docs - a.docs);

const result = {
  generatedAt: new Date().toISOString(),
  note: '全语料成队配置扫描：三将组合未被配方库覆盖的候选；slots.skills 为原文行内命中的战法（可能有邻行误并，登记前须回原文逐格核对）',
  articleTotal: articles.length,
  trioTotal: teams.size,
  coveredByRecipes: covered.size,
  candidates: out,
};
fs.writeFileSync(path.join(DIR, 'team_candidates.json'), JSON.stringify(result, null, 1), 'utf8');
console.log(`语料 ${articles.length} 篇 → 三将组合 ${teams.size} 组，其中配方库已覆盖 ${covered.size} 组`);
console.log(`新增候选 ${out.length} 组；docs>=2 的 ${out.filter((x) => x.docs >= 2).length} 组`);
console.log('\nTop 40（按命中篇数）：');
for (const c of out.slice(0, 40)) console.log(`  ${c.docs}篇  ${c.key}`);
