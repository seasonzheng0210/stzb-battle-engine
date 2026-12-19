/**
 * 武将攻略画像：给每个有攻略的武将生成「带什么 / 跟谁搭 / 什么队」的数据卡
 * ---------------------------------------------------------------------------
 * 用户 2026-07-27 深夜：「武将攻略也做下攻略」。
 *
 * 数据来源全部是**已有产物的再统计**（不碰原文逻辑）：
 *   · 常带战法 —— lineup_candidates.json 里该将作为 slot 出现时配的战法（频次）
 *   · 常搭队友 —— 候选组合里与该将同队的其他武将（频次）
 *   · 代表队伍 —— shortlist 里含该将的条目
 *   · 原文金句 —— 语料里「含该将名且含战法名」的句子（前 3 条）
 *
 * 跑法：node scripts/guides/hero_guides.mjs
 * 产出：web/data/guides/hero_guides.json + docs/武将攻略.md
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const DIR = path.join(ROOT, 'web/data/guides');

const heroes = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/data/heroes.json'), 'utf8'));
/**
 * **未上线卡（NPC 专用）必须先剔掉**（2026-10-28 用户纠正）。
 *
 * `scripts/_official_hero.json` 的 `is_release` 字段：395 张卡对得上官方配置 369 条，
 * 其中 368 条 `is_release=1`，**唯一一条 `is_release=0` 就是 h10**
 * （hero_id 100010，群·骑·4C·天下无双）—— 用户说的「神吕布，只有 NPC 能用，玩家拿不到」。
 *
 * 不过滤的两个后果（都实测过）：
 *   ① `HERO_BY_NAME` 是 `new Map(list.map(...))`，**同名后者覆盖前者** →
 *      「吕布」的主体被 h10 抢走，卡里 `mainSkill` 写成「天下无双」，
 *      而玩家能用的鬼吕（h479）主战法是「辕门射戟」。
 *   ② `heroIds` 会把 h10 一起列进去，问答时又把它当成可用武将。
 *
 * ⚠️ 映射规则用 `hero_id - 100000`（h3↔100003 / h479↔100479 实测吻合）；
 *    对不上的 id 一律**放行**，不因为映射失败把正常卡剔掉。
 */
const OFFICIAL = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/_official_hero.json'), 'utf8'));
const NPC_ONLY = new Set(
  OFFICIAL.filter((o) => Number(o.is_release) === 0).map((o) => `h${Number(o.hero_id) - 100000}`),
);
const heroList = (Array.isArray(heroes) ? heroes : (heroes.heroes ?? [])).filter((h) => !NPC_ONLY.has(h.id));
/** 同名多版本（吕布 h3/h479、荀彧 h794/h24）：**取第一个**，别让后者覆盖前者 */
const HERO_BY_NAME = new Map();
for (const h of heroList) if (!HERO_BY_NAME.has(h.name)) HERO_BY_NAME.set(h.name, h);
/** 同名 5 星的全部版本（阵营/兵种/统率/主战法各不相同，卡里要写清楚，否则模型会混） */
const TROOP_CN = { cavalry: '骑', archer: '弓', infantry: '步' };
const VARIANTS = new Map();
for (const h of heroList) {
  if (h.rarity !== '5星') continue;
  const arr = VARIANTS.get(h.name) ?? [];
  arr.push({
    id: h.id,
    faction: h.faction,
    troop: TROOP_CN[h.troopType] ?? h.troopType,
    cost: h.cost,
    mainSkill: h.mainSkillName,
  });
  VARIANTS.set(h.name, arr);
}
const HERO_NAMES = [...new Set(heroList.map((h) => h.name))].sort((a, b) => b.length - a.length);
const isFive = (n) => HERO_BY_NAME.get(n)?.rarity === '5星';

const candidates = JSON.parse(fs.readFileSync(path.join(DIR, 'lineup_candidates.json'), 'utf8')).teams;
const shortlist = JSON.parse(fs.readFileSync(path.join(DIR, 'lineup_shortlist.json'), 'utf8')).teams;

// ── 语料（金句用）──
const corpus = [];
const gw = JSON.parse(fs.readFileSync(path.join(DIR, 'articles.json'), 'utf8')).articles;
for (const [url, a] of Object.entries(gw)) if (a.status === 'ok') corpus.push({ src: '官网', url, title: a.title, text: a.text });
const ds = JSON.parse(fs.readFileSync(path.join(DIR, 'ds_articles.json'), 'utf8')).articles;
for (const [id, a] of Object.entries(ds)) if (a.status === 'ok') corpus.push({ src: '大神', url: a.url ?? `https://m.ds.163.com/article/${id}`, title: a.title, text: a.text });

// 预分句（一次，所有武将共用）
const sentences = [];
for (const d of corpus) {
  for (const seg of d.text.split(/[\n。！？]/)) {
    const s = seg.trim();
    if (s.length >= 12 && s.length <= 120) sentences.push({ d, s });
  }
}

// ── 统计 ──
/** 从候选里攒：name → 战法频次 / 队友频次 / 队伍 */
const skillStat = new Map();
const mateStat = new Map();
const heroTeams = new Map();
for (const t of candidates) {
  if (t.best?.skills) {
    t.best.heroes.forEach((name, i) => {
      if (!isFive(name)) return;
      for (const sk of t.best.skills[i] ?? []) {
        const m = skillStat.get(name) ?? new Map();
        m.set(sk, (m.get(sk) ?? 0) + 1);
        skillStat.set(name, m);
      }
    });
  }
  const uniq = [...new Set(t.heroes)];
  if (uniq.length < 2) continue;
  for (const name of uniq) {
    if (!isFive(name)) continue;
    for (const other of uniq) {
      if (other === name) continue;
      const m = mateStat.get(name) ?? new Map();
      m.set(other, (m.get(other) ?? 0) + 1);
      mateStat.set(name, m);
    }
    const tm = heroTeams.get(name) ?? [];
    tm.push(t);
    heroTeams.set(name, tm);
  }
}

const fiveNames = [...new Set(heroList.filter((h) => h.rarity === '5星').map((h) => h.name))];

// ── 语料战法统计（2026-10-27 加）──
// slot 统计只覆盖进过候选阵容的 48 将；语料里大量「XP关羽（中军）：【始计】+【全军突击】」
// 这种句式没人吃。这里按「同句出现 + 【】内是已知战法名」补一路，权重取 slot 的一半。
const SKILL_WHITELIST = new Set();
for (const t of candidates) for (const g of t.best?.skills ?? []) for (const sk of g) SKILL_WHITELIST.add(sk);
const corpusSkillStat = new Map();
for (const { d, s } of sentences) {
  const heroesIn = fiveNames.filter((n) => s.includes(n));
  if (!heroesIn.length) continue;
  const skillsIn = [...s.matchAll(/【([^】]{2,8})】/g)].map((m) => m[1]).filter((x) => SKILL_WHITELIST.has(x));
  if (!skillsIn.length) continue;
  for (const n of heroesIn) {
    const m = corpusSkillStat.get(n) ?? new Map();
    for (const sk of skillsIn) m.set(sk, (m.get(sk) ?? 0) + 1);
    corpusSkillStat.set(n, m);
  }
}

// ── 语料提及统计（2026-10-27 加：原来只认 candidate 里有 slot 统计的 72 将，
//    导致「关羽带什么战法」这类问题查无此卡 —— 关羽在语料里被提了 N 次却没进过候选阵容。
//    现在：只要在语料里被正经提过（≥3 句），哪怕没进过阵容也给卡。）──
const mentionDocs = new Map(); // name → Set(url)
const mentionCount = new Map();
for (const { d, s } of sentences) {
  for (const name of fiveNames) {
    if (!s.includes(name)) continue;
    let set = mentionDocs.get(name);
    if (!set) mentionDocs.set(name, (set = new Set()));
    set.add(d.url);
    mentionCount.set(name, (mentionCount.get(name) ?? 0) + 1);
  }
}

// ── 出卡 ──
const out = [];
for (const name of fiveNames) {
  const merged = new Map();
  for (const [n, c] of skillStat.get(name)?.entries() ?? []) merged.set(n, c * 2); // slot：明确挂在该将身上
  for (const [n, c] of corpusSkillStat.get(name)?.entries() ?? []) merged.set(n, (merged.get(n) ?? 0) + c);
  const skills = [...merged.entries()].map(([n, c]) => ({ name: n, n: c })).sort((a, b) => b.n - a.n);
  const mates = [...(mateStat.get(name)?.entries() ?? [])].map(([n, c]) => ({ name: n, n: c })).sort((a, b) => b.n - a.n).slice(0, 8);
  const teams = (heroTeams.get(name) ?? []).slice(0, 5);
  const mention = mentionCount.get(name) ?? 0;
  if (!skills.length && !mates.length && mention < 3) continue; // 三种信号都没有才跳过

  const hero = HERO_BY_NAME.get(name);
  const variants = VARIANTS.get(name) ?? [];
  // 金句：含该将名 + 至少一个其常带战法名；没有常带战法时退化为「含该将名的长句」
  const quotes = [];
  const topSkillNames = skills.slice(0, 4).map((s) => s.name);
  for (const { d, s } of sentences) {
    if (!s.includes(name)) continue;
    if (topSkillNames.length) {
      if (!topSkillNames.some((sn) => s.includes(sn))) continue;
    } else if (s.length < 18) continue;
    quotes.push({ title: d.title, url: d.url, snippet: s });
    if (quotes.length >= 3) break;
  }

  out.push({
    hero: name,
    heroIds: (HERO_NAMES_5_IDS(name)),
    // 同名多版本时**不给单一主战法** —— 「吕布」写「天下无双」会把鬼吕（辕门射戟）讲错。
    // 具体版本交给 `variants`，卡里逐条列清楚。
    mainSkill: variants.length > 1 ? '' : (hero?.mainSkillName ?? ''),
    variants,
    mentionDocs: (mentionDocs.get(name) ?? new Set()).size,
    commonSkills: skills.slice(0, 6),
    commonTeammates: mates,
    teams: teams.map((t) => ({ heroes: t.heroes, count: t.count, best: t.best ? { grade: t.best.grade, positions: t.best.positions, skills: t.best.skills } : null })),
    quotes,
  });
}
out.sort((a, b) => b.commonSkills.reduce((s, x) => s + x.n, 0) - a.commonSkills.reduce((s, x) => s + x.n, 0) || b.mentionDocs - a.mentionDocs);

function HERO_NAMES_5_IDS(name) {
  return heroList.filter((h) => h.name === name && h.rarity === '5星').map((h) => h.id);
}

fs.writeFileSync(path.join(DIR, 'hero_guides.json'), JSON.stringify({ generatedAt: new Date().toISOString(), total: out.length, heroes: out }, null, 1), 'utf8');

// ── Markdown ──
let md = `# 武将攻略画像\n\n> 生成 ${new Date().toISOString()}　来源：攻略语料的 slot 统计\n`;
md += '> 全部来自语料原文统计，无生成内容。数据版：`web/data/guides/hero_guides.json`\n\n';
for (const h of out) {
  md += `## ${h.hero}（${h.mainSkill}）\n\n`;
  if (h.commonSkills.length) md += `**常带战法**：${h.commonSkills.map((s) => `${s.name}(${s.n})`).join('、')}\n\n`;
  if (h.commonTeammates.length) md += `**常搭队友**：${h.commonTeammates.map((s) => `${s.name}(${s.n})`).join('、')}\n\n`;
  if (h.teams.length) md += `**攻略队伍**：${h.teams.map((t) => t.heroes.join('/')).slice(0, 3).join('；')}\n\n`;
  for (const q of h.quotes.slice(0, 2)) md += `> ${q.snippet}\n> —— [${(q.title ?? '').slice(0, 28)}](${q.url})\n\n`;
}
fs.writeFileSync(path.join(ROOT, 'docs/武将攻略.md'), md, 'utf8');

console.log(`武将画像 ${out.length} 个（有 slot 战法统计的 ${out.filter((h) => h.commonSkills.length).length} 个）`);
console.log('Top5（按战法统计量）：');
for (const h of out.slice(0, 5)) console.log(`  ${h.hero.padEnd(8)} 带战法 ${h.commonSkills.slice(0, 3).map((s) => s.name).join('/')} | 队友 ${h.commonTeammates.slice(0, 2).map((s) => s.name).join('/')}`);
console.log('写入 hero_guides.json + docs/武将攻略.md');
