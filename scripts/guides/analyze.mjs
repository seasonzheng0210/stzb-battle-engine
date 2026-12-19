/**
 * 语料分析：226 篇攻略到底覆盖了多少武将 / 战法
 * ---------------------------------------------------------------------------
 * 只做**可验证的统计**（词表精确匹配，不做任何推测）：
 *   · 每篇里出现了哪些库内武将名 / 战法名
 *   · 171 个五星将里，多少篇攻略提到过、多少一次都没提
 *   · 战法同理
 *
 * 产出：web/data/guides/coverage.json + 控制台报告
 * 跑法：node scripts/guides/analyze.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const DIR = path.join(ROOT, 'web/data/guides');

const articles = JSON.parse(fs.readFileSync(path.join(DIR, 'articles.json'), 'utf8')).articles;
// 大神（m.ds.163.com）语料并入：官网 226 篇之外，种子抓的这些能补一部分覆盖
const dsPath = path.join(DIR, 'ds_articles.json');
const dsArticles = fs.existsSync(dsPath) ? JSON.parse(fs.readFileSync(dsPath, 'utf8')).articles : {};
const merged = { ...articles };
for (const [id, a] of Object.entries(dsArticles)) {
  if (a.status !== 'ok') continue;
  merged[`ds:${id}`] = {
    status: 'ok',
    title: a.title,
    category: `大神·${a.title?.slice(0, 6) ?? ''}`,
    source: 'ds163',
    url: a.url ?? `https://m.ds.163.com/article/${id}`,
    chars: a.chars,
    text: a.text,
  };
}
const corpus = Object.values(merged).filter((a) => a.status === 'ok');
const heroes = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/data/heroes.json'), 'utf8'));
const heroList = Array.isArray(heroes) ? heroes : (heroes.heroes ?? []);

// 战法名从 skills.ts 里抽（正则取 name: 'xxx'，够用且不引入编译依赖）
const skillsSrc = fs.readFileSync(path.join(ROOT, 'src/data/skills.ts'), 'utf8');
const skillNames = [...skillsSrc.matchAll(/^\s*name: '([^']+)',/gm)].map((m) => m[1]);

const ok = corpus;

/** 统计一个词表在语料里的出现情况 */
function scan(words) {
  const hit = new Map(); // 词 → { docs: Set, count }
  for (const a of ok) {
    for (const w of words) {
      if (!w || w.length < 2) continue;
      const c = a.text.split(w).length - 1;
      if (!c) continue;
      const rec = hit.get(w) ?? { docs: new Set(), count: 0 };
      rec.docs.add(a.url);
      rec.count += c;
      hit.set(w, rec);
    }
  }
  return hit;
}

const heroHit = scan([...new Set(heroList.map((h) => h.name))]);
const skillHit = scan([...new Set(skillNames)]);

// 五星将覆盖（配将池 = 五星）。注意字段是 `rarity: "5星"`（不是 rank/star）
const fiveStar = [...new Set(heroList.filter((h) => String(h.rarity ?? '').startsWith('5')).map((h) => h.name))];
const fiveStarAll = fiveStar.length ? fiveStar : [...new Set(heroList.map((h) => h.name))];
const covered5 = fiveStarAll.filter((n) => heroHit.has(n));
const uncovered5 = fiveStarAll.filter((n) => !heroHit.has(n));

const report = {
  generatedAt: new Date().toISOString(),
  docs: ok.length,
  totalChars: ok.reduce((s, a) => s + a.chars, 0),
  heroes: {
    total: fiveStarAll.length,
    covered: covered5.length,
    coverage: +(covered5.length / fiveStarAll.length).toFixed(3),
    uncovered: uncovered5,
    top: [...heroHit.entries()]
      .map(([name, r]) => ({ name, docs: r.docs.size, count: r.count }))
      .sort((a, b) => b.docs - a.docs)
      .slice(0, 30),
  },
  skills: {
    total: new Set(skillNames).size,
    covered: skillHit.size,
    top: [...skillHit.entries()]
      .map(([name, r]) => ({ name, docs: r.docs.size, count: r.count }))
      .sort((a, b) => b.docs - a.docs)
      .slice(0, 30),
  },
};

fs.writeFileSync(path.join(DIR, 'coverage.json'), JSON.stringify(report, null, 2), 'utf8');

console.log(`语料：${report.docs} 篇 / ${(report.totalChars / 10000).toFixed(1)} 万字\n`);
console.log(`武将覆盖：${report.heroes.covered} / ${report.heroes.total}（${(report.heroes.coverage * 100).toFixed(0)}%）`);
console.log('  提及最多的 10 个：');
for (const h of report.heroes.top.slice(0, 10)) console.log(`    ${h.name.padEnd(8)} ${String(h.docs).padStart(3)} 篇 / ${h.count} 次`);
console.log(`\n未被任何攻略提到的五星将（${uncovered5.length} 个）：`);
console.log('  ' + uncovered5.join('、'));
console.log(`\n战法覆盖：${report.skills.covered} / ${report.skills.total}`);
console.log('  提及最多的 10 个：');
for (const s of report.skills.top.slice(0, 10)) console.log(`    ${s.name.padEnd(8)} ${String(s.docs).padStart(3)} 篇 / ${s.count} 次`);
