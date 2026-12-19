/**
 * 全量采集：159 个五星武将逐个搜（搜狗/360 交替）→ 汇总种子 → m 站抓正文
 * ---------------------------------------------------------------------------
 * 用户要求：「所有武将都要搜一次，然后各种阵容也都收纳」。
 *
 * 引擎轮换的原因：百度连续 2 个查询就弹验证码（IP 级风控）；搜狗/360 实测单次
 * 都能拿到明文 ds.163.com 链接，交替使用可分摊压力。
 *
 * 断点续跑：`baidu_results.json` 记录每个武将的查询结果，重跑自动跳过已查的。
 *
 * 跑法：node scripts/guides/harvest.mjs [--search-only] [--limit=N]
 * 产出：web/data/guides/_baidu_seeds.json（种子）→ ds_articles.json（正文）
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { fetchArticle } from './ds_mobile.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const DIR = path.join(ROOT, 'web/data/guides');
const SEEDS = path.join(DIR, '_baidu_seeds.json');
const RESULTS = path.join(DIR, 'baidu_results.json');
const DS_OUT = path.join(DIR, 'ds_articles.json');

const args = process.argv.slice(2).join(' ');
const SEARCH_ONLY = args.includes('--search-only');
const CRAWL_ONLY = args.includes('--crawl-only');
const LIMIT = Number(/--limit=(\d+)/.exec(args)?.[1] ?? Infinity);
/** --terms=流氓队,法刀,…：按体系词搜（不传则按武将名） */
const TERMS = /--terms=([^\s]+)/.exec(args)?.[1]?.split(',').filter(Boolean);

const heroes = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/data/heroes.json'), 'utf8'));
const heroList = Array.isArray(heroes) ? heroes : (heroes.heroes ?? []);
const allNames = [...new Set(heroList.filter((h) => String(h.rarity ?? '').startsWith('5')).map((h) => h.name))];

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const jitter = (b) => b + Math.floor(Math.random() * b * 0.4);

function webGet(url) {
  return execFileSync('curl', ['-sS', '--noproxy', '*', '--max-time', '25', '-A', UA,
    '-H', 'accept-language: zh-CN,zh;q=0.9', url], { maxBuffer: 32 * 1024 * 1024, timeout: 30_000 }).toString('utf8');
}

function extractIds(html) {
  const out = new Set();
  for (const m of html.matchAll(/(?:m|www)?\.?ds\.163\.com\/(?:article|feed)\/([a-f0-9]{16,32})/g)) out.add(m[1]);
  return [...out];
}

const BLOCK_PATTERNS = { sogou: /antispider|验证码|verify/i, so: /verify|captcha|验证/i, baidu: /wappass|安全验证/ };

// ── 搜索阶段 ──
const store = fs.existsSync(RESULTS) ? JSON.parse(fs.readFileSync(RESULTS, 'utf8')) : { queries: {}, urls: [] };
store.urls = new Set(Array.isArray(store.urls) ? store.urls : Object.keys(store.urls ?? {}));

const ENGINE = [
  { name: 'sogou', url: (q) => `https://www.sogou.com/web?query=${encodeURIComponent(q)}`, blocked: (h) => BLOCK_PATTERNS.sogou.test(h) },
  { name: 'so', url: (q) => `https://www.so.com/s?q=${encodeURIComponent(q)}`, blocked: (h) => BLOCK_PATTERNS.so.test(h) },
];
// 补搜轮用 --reverse 换引擎顺序：上一轮先被谁拦的，这轮让另一个引擎先上
if (args.includes('--reverse')) ENGINE.reverse();

async function searchPhase() {
  const source = TERMS ?? allNames;
  const todo = source.filter((n) => !store.queries[n] || store.queries[n].blocked).slice(0, LIMIT);
  console.log(`搜索阶段：${todo.length} / ${source.length} 个${TERMS ? '体系词' : '武将'}待查`);

  let engineIdx = 0;
  let blocked = 0;
  for (let i = 0; i < todo.length; i += 1) {
    const name = todo[i];
    const eng = ENGINE[engineIdx % ENGINE.length];
    engineIdx += 1;
    const q = `site:ds.163.com ${name}`;
    let html = '';
    try {
      html = webGet(eng.url(q));
    } catch (e) {
      console.log(`  ${name} 请求失败：${String(e.message).slice(0, 60)}`);
      await sleep(jitter(3000));
      continue;
    }
    if (eng.blocked(html)) {
      blocked += 1;
      store.queries[name] = { at: new Date().toISOString(), engine: eng.name, blocked: true };
      console.log(`  ${name} → ${eng.name} 触发验证，换下一个引擎的重试留给下一轮`);
      // 验证后多歇一会儿
      await sleep(jitter(8000));
      continue;
    }
    const ids = extractIds(html);
    for (const id of ids) store.urls.add(id);
    store.queries[name] = { at: new Date().toISOString(), engine: eng.name, ids };
    console.log(`  ${String(i + 1).padStart(3)}/${todo.length} ${name.padEnd(10)} [${eng.name}] 命中 ${ids.length}`);
    fs.writeFileSync(RESULTS, JSON.stringify({ queries: store.queries, urls: [...store.urls] }, null, 1), 'utf8');
    await sleep(jitter(3500));
  }
  fs.writeFileSync(SEEDS, JSON.stringify({ generatedAt: new Date().toISOString(), urls: [...store.urls] }, null, 1), 'utf8');
  console.log(`\n搜索完成：种子累计 ${store.urls.size} 个（本轮验证码 ${blocked} 次）`);
}

// ── 抓取阶段 ──
async function crawlPhase() {
  const seeds = JSON.parse(fs.readFileSync(SEEDS, 'utf8')).urls;
  const ds = fs.existsSync(DS_OUT) ? JSON.parse(fs.readFileSync(DS_OUT, 'utf8')).articles : {};
  const todo = seeds.filter((id) => ds[id]?.status !== 'ok');
  console.log(`\n抓取阶段：${todo.length} / ${seeds.length} 篇待抓`);

  let done = 0;
  const stat = { ok: 0, skip: 0, err: 0 };
  for (const id of todo) {
    const r = await fetchArticle(id);
    ds[id] = r.ok
      ? { status: 'ok', id, url: r.url, title: r.title, chars: r.chars, text: r.text }
      : { status: r.status ?? 'error', id };
    done += 1;
    if (r.ok) stat.ok += 1; else stat.err += 1;
    if (done % 25 === 0 || done === todo.length) {
      console.log(`  ${done}/${todo.length}  ok=${stat.ok} 失败=${stat.err}`);
      fs.writeFileSync(DS_OUT, JSON.stringify({ generatedAt: new Date().toISOString(), articles: ds }, null, 1), 'utf8');
    }
    await sleep(jitter(500));
  }
  fs.writeFileSync(DS_OUT, JSON.stringify({ generatedAt: new Date().toISOString(), articles: ds }, null, 1), 'utf8');
  const okList = Object.values(ds).filter((a) => a.status === 'ok');
  console.log(`\n大神语料：${okList.length} 篇 / ${okList.reduce((s, a) => s + (a.chars ?? 0), 0)} 字`);
}

if (!CRAWL_ONLY) await searchPhase();
if (!SEARCH_ONLY) await crawlPhase();
