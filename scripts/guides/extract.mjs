/**
 * 从攻略语料（官网 + 大神，479 篇）里抽「三将阵容」候选
 * ---------------------------------------------------------------------------
 * 原则（用户定死）：**每条都带原文片段作证据，规则匹配、不做生成式改写**。
 * 匹配不到就是匹配不到，不猜。
 *
 * 三种行模式（按可靠度排序）：
 *   A. 站位式：`大营 关羽（大营）：【一骑当千】+【击势】` —— 有站位，最可靠
 *   B. 冒号式：`周瑜:【神兵天降】+【大赏三军】` —— 无站位但逐将有战法
 *   C. 共现式：连续 3 行各出现一个库内武将 —— 只记共现，质量最低
 *
 * 词表全部来自库内（heroes.json 的 name + skills.ts 的 name），
 * 所以抽出来的每个名字都能直接对上引擎数据。
 *
 * 跑法：node scripts/guides/extract.mjs
 * 产出：web/data/guides/lineup_candidates.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const DIR = path.join(ROOT, 'web/data/guides');

// ── 词表 ──
const heroes = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/data/heroes.json'), 'utf8'));
const heroList = Array.isArray(heroes) ? heroes : (heroes.heroes ?? []);
// 长名优先（「XP关羽」要先于「关羽」匹配；「小乔＆大乔」不能被「大乔」截走）
const HERO_NAMES = [...new Set(heroList.map((h) => h.name))].sort((a, b) => b.length - a.length);
/**
 * ★★ **同名将必须让五星版优先**（2026-10-29 实测踩到，坑极深）
 *
 * `heroes.json` 里张辽有**两个**：h27（5 星）/ h50（4 星）。原来直接
 * `new Map(heroList.map((h) => [h.name, h]))` → **后一个覆盖前一个**，
 * `HERO_BY_NAME.get('张辽')` 拿到的是**四星版** → `isMainName()` 判 false
 * → 所有含张辽的行/队整条被 `every(isMainName)` 丢掉。
 *
 * 实测惨案：张辽在语料里被提及 **352 次 / 82 篇**，抽出来的候选队 **0 支**。
 * 中招的是所有「有同名四星版」的五星将：张辽、赵云、郭嘉、庞统、陈到、
 * 曹植、夏侯惇、庞德、小乔、马超…… 而吕布/孙权/甄洛/卫瓘没有同名四星，
 * 所以照常能抽出来 —— 表现为「攻略只覆盖了一小撮将」，其实是提取器瞎了。
 *
 * 修法：先填五星，四星**只在没有五星同名时才填**（攻略语境里的将名默认指五星，
 * 这是合理假设；四星将本来也不进配将池）。
 */
const HERO_BY_NAME = new Map();
for (const h of heroList) {
  if (h.rarity === '5星' || !HERO_BY_NAME.has(h.name)) HERO_BY_NAME.set(h.name, h);
}

const skillsSrc = fs.readFileSync(path.join(ROOT, 'src/data/skills.ts'), 'utf8');
const SKILL_NAMES = [...new Set([...skillsSrc.matchAll(/^\s*name: '([^']+)',/gm)].map((m) => m[1]))];
const SKILL_SET = new Set(SKILL_NAMES);

// ── 语料 ──
const corpus = [];
const guanwang = JSON.parse(fs.readFileSync(path.join(DIR, 'articles.json'), 'utf8')).articles;
for (const [url, a] of Object.entries(guanwang)) {
  if (a.status === 'ok') corpus.push({ src: '官网', url, title: a.title, text: a.text });
}
const ds = JSON.parse(fs.readFileSync(path.join(DIR, 'ds_articles.json'), 'utf8')).articles;
for (const [id, a] of Object.entries(ds)) {
  if (a.status === 'ok') corpus.push({ src: '大神', url: a.url ?? `https://m.ds.163.com/article/${id}`, title: a.title, text: a.text });
}

// ── 行解析 ──
const POS = new Set(['大营', '中军', '前锋', '主将', '副将']);

/** 找一行里的武将名（长名优先、匹配后跳过已消费区间） */
function findHeroes(line) {
  const out = [];
  const used = [];
  for (const name of HERO_NAMES) {
    let idx = line.indexOf(name);
    while (idx >= 0) {
      const end = idx + name.length;
      if (!used.some(([s, e]) => idx < e && end > s)) {
        out.push({ name, idx, end });
        used.push([idx, end]);
        break; // 同一名在一行只记一次
      }
      idx = line.indexOf(name, end);
    }
  }
  return out.sort((a, b) => a.idx - b.idx);
}

function findSkills(seg) {
  const out = [];
  for (const m of seg.matchAll(/[【「]([^【」]{1,12})[】」]/g)) {
    const n = m[1].trim();
    if (SKILL_SET.has(n)) out.push(n);
  }
  return [...new Set(out)];
}

/** 一行的站位（`大营` `中军` `前锋` `主将` 等，取第一个出现的） */
function findPosition(line) {
  for (const p of ['大营', '中军', '前锋', '主将', '副将']) {
    if (line.includes(p)) return p;
  }
  return null;
}

const norm = (s) => s.replace(/\s+/g, '');
const isMainName = (h) => h.rarity === '5星';

const candidates = [];
/** 两将共现对（2026-10-29 新增：第三将推演的原料） */
const pairCandidates = [];

for (const doc of corpus) {
  const lines = doc.text.split('\n').map((l) => l.trim()).filter((l) => l.length >= 4 && l.length <= 120);
  /** slot 聚合器：连续的武将行拼成一队 */
  let team = null;
  let teamStartLine = -1;

  const flush = (endLine) => {
    if (team && team.members.length >= 2) {
      const heroObjs = team.members.map((m) => HERO_BY_NAME.get(m.name)).filter(Boolean);
      const uniqNames = [...new Set(heroObjs.map((h) => h.name))];
      if (uniqNames.length >= 2) {
        candidates.push({
          heroes: uniqNames,
          positions: team.members.some((m) => m.position) ? team.members.map((m) => m.position ?? '') : null,
          skills: team.members.map((m) => m.skills),
          allFiveStar: heroObjs.length === uniqNames.length && heroObjs.every(isMainName),
          grade: null, // 后面定级
          src: doc.src,
          url: doc.url,
          title: doc.title,
          lines: doc.text.split('\n').slice(teamStartLine, endLine + 1).map((l) => l.trim()).filter(Boolean).slice(0, 6),
        });
      }
    }
    team = null;
  };

  lines.forEach((line, li) => {
    const hs = findHeroes(norm(line));
    const skills = findSkills(line);
    const position = findPosition(line);

    if (!hs.length) {
      if (team && !skills.length) flush(li - 1); // 空行/无关行断队
      return;
    }

    // 该行只有一个武将 + 有战法或站位 → 视作一个 slot 行
    if (hs.length === 1 && (skills.length || position)) {
      // ★ 裸战法兜底：很多攻略不写【】——「大乔带战必断金/三术」「黄月英带盘阵/兵无常势」。
      //   行内只有一个武将时，把行内直接出现的库内战法名也收进来（【】优先、去重）。
      //   只对单武将行做：多武将行分不清战法归谁，宁可丢不可错配。
      if (!skills.length || skills.length < 2) {
        const lineNorm = norm(line);
        for (const sn of SKILL_NAMES) {
          if (sn.length < 2 || skills.includes(sn)) continue;
          if (lineNorm.includes(sn)) skills.push(sn);
          if (skills.length >= 3) break;
        }
      }
      if (!team) {
        team = { members: [] };
        teamStartLine = li;
      } else if (team.members.some((m) => m.name === hs[0].name)) {
        flush(li - 1); // 同名重现 → 上一队结束
        team = { members: [] };
        teamStartLine = li;
      }
      team.members.push({ name: hs[0].name, skills, position });
      if (team.members.length >= 3) {
        flush(li);
      }
      return;
    }

    // 一行多个武将（如「关羽、张飞、刘备」）→ C 级共现，单独记
    if (hs.length >= 3) {
      const names = [...new Set(hs.map((h) => h.name))];
      const objs = names.map((n) => HERO_BY_NAME.get(n)).filter(Boolean);
      if (objs.length >= 3 && objs.every(isMainName)) {
        /**
         * ★ 滑窗三元组（2026-10-29 补）：
         *   原来只取 `names.slice(0, 3)`，把「曹操马超张辽和曹纯马超张辽」这种
         *   一行写两支菜刀队的句子切成了 曹操/马超/张辽+曹纯 → **真正的
         *   菜刀队（曹纯+马超+张辽）被切没了**。实测张辽在语料里被提及 352 次，
         *   抽出来的候选队却是 **0 支**。
         *   改成按**行内顺序**滑窗取 3，保留所有「相邻三将」组合。
         */
        const five = objs.filter((o) => isMainName(o)).map((o) => o.name);
        for (let i = 0; i + 2 < five.length; i += 1) {
          const tri = [five[i], five[i + 1], five[i + 2]];
          candidates.push({
            heroes: tri,
            positions: null,
            skills: [[], [], []],
            allFiveStar: true,
            grade: null,
            src: doc.src,
            url: doc.url,
            title: doc.title,
            lines: [line],
          });
        }
        // 同时记下**所有两两共现对**（第三将推演的原料，见 guideSuggest）
        for (let i = 0; i < five.length; i += 1) {
          for (let j = i + 1; j < five.length; j += 1) {
            pairCandidates.push({ heroes: [five[i], five[j]], src: doc.src, title: doc.title, url: doc.url, line });
          }
        }
      } else if (objs.length >= 3) {
        // 混了四星的行：整队不能用，但**两两共现对仍然有效**
        const five = objs.filter((o) => isMainName(o)).map((o) => o.name);
        for (let i = 0; i < five.length; i += 1) {
          for (let j = i + 1; j < five.length; j += 1) {
            pairCandidates.push({ heroes: [five[i], five[j]], src: doc.src, title: doc.title, url: doc.url, line });
          }
        }
      }
      flush(li - 1);
      return;
    }

    /**
     * ★★ **两武将行**（2026-10-29 补，此前整类丢弃）
     *
     * 语料里 1989 行是「两武将」写法，而原提取器**没有这个分支** ——
     * 直接落到函数末尾被丢掉。黄金句子全在这里面：
     *   「所谓：张辽配马超，一回合四刀。」
     *   「张辽的极其不稳定，被先驱取代，而先驱马超配合神兵大赏体系更加强力。」
     * 实测：张辽被提及 352 次 / 82 篇，抽出的候选队 **0 支**。
     *
     * 两将行的战法**分不清归谁**，所以只记「两将共现对」+ 行原文当证据，
     * 战法原样带上但不归属（`skills` 为扁平列表）。
     */
    if (hs.length === 2) {
      const objs = hs.map((h) => HERO_BY_NAME.get(h.name)).filter(Boolean);
      if (objs.length === 2 && objs.every(isMainName)) {
        pairCandidates.push({
          heroes: [objs[0].name, objs[1].name],
          skills,
          src: doc.src,
          title: doc.title,
          url: doc.url,
          line,
        });
      }
      if (team && !skills.length) flush(li - 1);
      return;
    }

    if (team && !skills.length) flush(li - 1);
  });
  flush(lines.length - 1);
}

// ── 定级 + 聚合 ──
for (const c of candidates) {
  const skillCount = c.skills.reduce((s, a) => s + a.length, 0);
  const hasPos = Boolean(c.positions?.some(Boolean));
  if (hasPos && skillCount >= 3) c.grade = 'A';
  else if (skillCount >= 2) c.grade = 'B';
  else if (skillCount >= 1) c.grade = 'C';
  else c.grade = 'D';
}

// 聚合键 = 三将（排序）+ **战法集合**。用户 2026-10-27 定的规则：
// 「如果战法不一样，那队伍就不需要去重」—— 同一批武将的不同战法配置
// 是不同的体系变种，要分开成多条候选，而不是被三将去重吞掉。
const aggKeyOf = (c) => {
  const heroKey = [...c.heroes].sort().join(' / ');
  // 有战法的 → 按「三将+战法」拆（战法不同 = 不同变种，不去重）；
  // 无战法的共现记录 → 只按三将聚（战法未知，没得拆）
  const hasSkills = c.skills.some((s) => s.length);
  if (!hasSkills) return `${heroKey} :: (共现)`;
  return `${heroKey} :: ${c.skills.map((s) => [...s].sort().join('+')).join('|')}`;
};

const grouped = new Map();
for (const c of candidates) {
  const key = aggKeyOf(c);
  const g = grouped.get(key) ?? { key, heroes: c.heroes, count: 0, docs: new Set(), best: null, samples: [] };
  g.count += 1;
  g.docs.add(`${c.src}:${c.title}`);
  if (!g.best || c.grade < g.best.grade) g.best = c;
  if (g.samples.length < 3 && c.grade !== 'D') g.samples.push(c);
  grouped.set(key, g);
}

const agg = [...grouped.values()]
  .map((g) => ({
    key: g.key,
    heroes: g.heroes,
    count: g.count,
    docs: g.docs.size,
    sources: [...g.docs].slice(0, 4),
    best: g.best ? { grade: g.best.grade, heroes: g.best.heroes, positions: g.best.positions, skills: g.best.skills, url: g.best.url, title: g.best.title, lines: g.best.lines } : null,
    samples: g.samples.map((s) => ({ grade: s.grade, heroes: s.heroes, positions: s.positions, skills: s.skills, url: s.url, lines: s.lines })),
  }))
  .sort((a, b) => b.count - a.count || b.docs - a.docs);

// 只保留全是五星的
const fiveStarAgg = agg.filter((g) => g.heroes.every((n) => isMainName(HERO_BY_NAME.get(n))));

const byGrade = { A: 0, B: 0, C: 0, D: 0 };
for (const c of candidates) byGrade[c.grade] += 1;

// ── 两将共现对聚合 ──
// 这是 `guideSuggest` 推第三将的原料：攻略说「张辽配马超」→ pair(张辽, 马超)。
// 玩家 box 里有张辽 + 太史慈 时，就能查「谁跟张辽/太史慈在攻略里一队过」。
const pairGrouped = new Map();
for (const p of pairCandidates) {
  const key = [...p.heroes].sort().join('|');
  const g = pairGrouped.get(key) ?? { heroes: [...p.heroes], count: 0, docs: new Set(), best: null };
  g.count += 1;
  g.docs.add(`${p.src}:${p.title}`);
  if (!g.best) g.best = { title: p.title, url: p.url, line: p.line, skills: p.skills ?? [] };
  pairGrouped.set(key, g);
}
const pairAgg = [...pairGrouped.values()]
  .map((g) => ({
    heroes: g.heroes,
    count: g.count,
    docs: g.docs.size,
    best: g.best,
  }))
  .sort((a, b) => b.count - a.count);

const out = {
  generatedAt: new Date().toISOString(),
  corpus: { docs: corpus.length, candidates: candidates.length, byGrade },
  uniqueTeams: agg.length,
  fiveStarTeams: fiveStarAgg.length,
  /** 两将共现对（按共现次数降序）—— 第三将推演原料 */
  pairs: pairAgg,
  teams: fiveStarAgg,
};
fs.writeFileSync(path.join(DIR, 'lineup_candidates.json'), JSON.stringify(out, null, 1), 'utf8');

console.log(`语料 ${corpus.length} 篇 → 原始候选 ${candidates.length} 条（A ${byGrade.A} / B ${byGrade.B} / C ${byGrade.C} / D ${byGrade.D}）`);
console.log(`聚合后唯一组合 ${agg.length} 个，其中全五星 ${fiveStarAgg.length} 个；两将共现对 ${pairAgg.length} 对\n`);
console.log('出现次数 Top 15（全五星三将队）：');
for (const g of fiveStarAgg.slice(0, 15)) {
  console.log(`  ${String(g.count).padStart(3)} 次 / ${String(g.docs).padStart(3)} 篇  ${g.heroes.join('/')}  ${g.best ? `[${g.best.grade}]` : ''}`);
}
console.log('\n两将共现 Top 15：');
for (const p of pairAgg.slice(0, 15)) {
  console.log(`  ${String(p.count).padStart(3)} 次 / ${String(p.docs).padStart(3)} 篇  ${p.heroes.join(' + ')}`);
}
