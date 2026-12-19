/**
 * 攻略侦察：把《率土之滨》官网攻略库的**文章索引**抓全
 * ---------------------------------------------------------------------------
 * 用户 2026-10-27：「去扒网易大神的攻略 包括每个武将 阵容体系 等等」。
 *
 * 数据源：`stzb.163.com`（网易官方攻略站，静态 HTML + GBK）
 *   · `ds.163.com`（网易大神）是 SPA —— HTML 里既没有正文也没有 `__INITIAL_STATE__`，
 *     直接抓只能拿到导航壳，所以以官网攻略库为准（同为网易官方内容）
 *
 * ⚠️ **必须抓分类子站**：主列表 `/strategy/index_N.html` 只收了 8 篇「阵容推荐」，
 *    而 `/strategy/zxtj/` 子站里还有大量更新的攻略。只抓主列表会漏掉一大半。
 *
 * 跑法：node scripts/guides/scout.mjs
 * 产出：web/data/guides/_index.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(HERE, '../../web/data/guides');
const OUT = path.join(OUT_DIR, '_index.json');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36';
const DELAY = 350;
const MAX_PAGES_PER_SOURCE = 70;

/** 主列表 + 6 个分类子站（分类 id 与 URL 前缀一致，便于回溯） */
const SOURCES = [
  { id: 'main', base: 'https://stzb.163.com/strategy/' },
  { id: 'zxtj', base: 'https://stzb.163.com/strategy/zxtj/' }, // 阵容推荐
  { id: 'wjxd', base: 'https://stzb.163.com/strategy/wjxd/' }, // 武将详解
  { id: 'zfxq', base: 'https://stzb.163.com/strategy/zfxq/' }, // 战法详解
  { id: 'ywsl', base: 'https://stzb.163.com/strategy/ywsl/' }, // 设施
  { id: 'gcld', base: 'https://stzb.163.com/strategy/gcld/' }, // 攻城
  { id: 'dyjq', base: 'https://stzb.163.com/strategy/dyjq/' }, // 打野技巧
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchGbk(url) {
  const r = await fetch(url, { headers: { 'user-agent': UA, referer: 'https://stzb.163.com/' } });
  if (!r.ok) return { ok: false, status: r.status };
  const buf = Buffer.from(await r.arrayBuffer());
  return { ok: true, html: new TextDecoder('gbk').decode(buf) };
}

function parseListPage(html) {
  const items = [];
  const re = /<a\s+href="(\/\/stzb\.163\.com\/strategy\/[^"]+?\.html)"[^>]*?title="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g;
  let m;
  while ((m = re.exec(html))) {
    const [, href, title, inner] = m;
    const cat = /<span class="category">([^<]*)<\/span>/.exec(inner)?.[1]?.trim() ?? '';
    const summary = /<p class="p-mess">([\s\S]*?)<\/p>/.exec(inner)?.[1]?.replace(/<[^>]+>/g, '').trim() ?? '';
    const pTit = /<p class="p-tit">([\s\S]*?)<\/p>/.exec(inner)?.[1]?.replace(/<[^>]+>/g, '').trim() ?? '';
    items.push({ url: 'https:' + href, title: title || pTit, category: cat, summary: summary.slice(0, 200) });
  }
  return items;
}

/** 把一个来源（主列表或某个分类）翻到底 */
async function crawlSource(src) {
  const got = [];
  for (let page = 1; page <= MAX_PAGES_PER_SOURCE; page += 1) {
    const url = page === 1 ? src.base : `${src.base}index_${page}.html`;
    let r;
    try {
      r = await fetchGbk(url);
    } catch {
      break;
    }
    if (!r.ok) break;
    const items = parseListPage(r.html);
    if (!items.length) break;
    for (const it of items) got.push({ ...it, source: src.id });
    await sleep(DELAY);
  }
  return got;
}

async function main() {
  const all = [];
  for (const src of SOURCES) {
    const got = await crawlSource(src);
    console.log(`  ${src.id.padEnd(5)} → ${got.length} 条`);
    all.push(...got);
  }

  // 去重（同一篇会同时出现在主列表和分类子站）
  const byUrl = new Map();
  for (const it of all) {
    const prev = byUrl.get(it.url);
    // 保留分类信息更全的那条（子站的 category 通常更准）
    if (!prev || (!prev.category && it.category)) byUrl.set(it.url, it);
  }
  const list = [...byUrl.values()].sort((a, b) => b.url.localeCompare(a.url));

  const byCat = {};
  const bySource = {};
  const byYear = {};
  for (const it of list) {
    byCat[it.category || '(无)'] = (byCat[it.category || '(无)'] ?? 0) + 1;
    bySource[it.source] = (bySource[it.source] ?? 0) + 1;
    const y = /\/strategy\/(?:[a-z]+\/)?(\d{4})\//.exec(it.url)?.[1] ?? '?';
    byYear[y] = (byYear[y] ?? 0) + 1;
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(
    OUT,
    JSON.stringify({ generatedAt: new Date().toISOString(), total: list.length, byCat, bySource, byYear, items: list }, null, 2),
    'utf8',
  );

  console.log(`\n共 ${list.length} 篇（跨来源去重后）`);
  console.log('按分类：', byCat);
  console.log('按来源：', bySource);
  console.log('按年份：', byYear);
  console.log('索引写入：', OUT);
}

await main();
