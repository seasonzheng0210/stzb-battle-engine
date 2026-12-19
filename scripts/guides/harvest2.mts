/**
 * 全网采集 v2（2026-12-13）—— 扩规模 + 补官网源
 * ---------------------------------------------------------------------------
 * 相比 `harvest.mjs` 的三处升级：
 *
 * ① **域名可切**：harvest 只搜 `site:ds.163.com`（大神）。官网 `stzb.163.com/strategy/`
 *    的攻略体例更规范（常写「大营：XXX」），站位齐全率显著更高 —— 这是扩规模性价比最高的一条。
 * ② **词表文件化**：`--terms-from=file`，一行一个词（支持注释与空行）。
 *    词表分四层：武将名 / 队伍体系 / 赛季版本 / 通用配将词。
 * ③ **反爬退避 + 断点续跑**：被拦的查询记 `blocked`，下一轮换引擎重试；
 *    每轮换引擎起始顺序（--reverse），把压力摊到两个引擎上。
 *
 * 用法：
 *   node scripts/guides/harvest2.mjs --site=stzb --terms-from=_terms_stzb.txt
 *   node scripts/guides/harvest2.mjs --site=ds   --terms-from=_terms_ds.txt
 *   node scripts/guides/harvest2.mjs --crawl-only          # 只抓正文（换域名时复用已抓种子）
 *
 * 产出（与 harvest 兼容，落同一套文件）：
 *   web/data/guides/baidu_results.json  ← 查询记录 + url 池
 *   web/data/guides/_baidu_seeds.json   ← url 种子
 *   web/data/guides/ds_articles.json     ← 正文（ds 域）
 *   web/data/guides/stzb_articles.json   ← 正文（官网域，新增）
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const DIR = path.join(ROOT, 'web/data/guides');
const RESULTS = path.join(DIR, 'baidu_results.json');
const SEEDS = path.join(DIR, '_baidu_seeds.json');

const args = process.argv.slice(2).join(' ');
const SEARCH_ONLY = args.includes('--search-only');
const CRAWL_ONLY = args.includes('--crawl-only');
const LIMIT = Number(/--limit=(\d+)/.exec(args)?.[1] ?? Infinity);
/** 目标域名：ds=大神 m.ds.163.com，stzb=官网 stzb.163.com */
const SITE = /--site=(\w+)/.exec(args)?.[1] ?? 'ds';
const SITE_HOST = SITE === 'stzb' ? 'stzb.163.com' : 'ds.163.com';
/** 官网正文落盘文件与大神分开，避免互相覆盖 */
const OUT_FILE = SITE === 'stzb' ? 'stzb_articles.json' : 'ds_articles.json';
const DS_OUT = path.join(DIR, OUT_FILE);

/** 词表：--terms=逗号分隔 或 --terms-from=文件（一行一个） */
const TERMS_INLINE = /--terms=([^\s]+)/.exec(args)?.[1]?.split(',').filter(Boolean);
const TERMS_FILE = /--terms-from=([^\s]+)/.exec(args)?.[1];
function loadTerms(): string[] {
  if (TERMS_FILE) {
    const p = path.isAbsolute(TERMS_FILE) ? TERMS_FILE : path.join(ROOT, TERMS_FILE);
    return fs
      .readFileSync(p, 'utf8')
      .split('\n')
      .map((l) => l.replace(/#.*$/, '').trim())
      .filter(Boolean);
  }
  if (TERMS_INLINE) return TERMS_INLINE;
  return [];
}

/** 无词表时按武将名兜底（沿用 harvest 口径：5 星卡名去重） */
function heroNames(): string[] {
  const heroes = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/data/heroes.json'), 'utf8'));
  const list = Array.isArray(heroes) ? heroes : heroes.heroes ?? [];
  // 显式标注元素类型：JSON.parse 是 any，`new Set(any[])` 展开会被推成 unknown[]（TS2322）
  return [...new Set<string>(list.filter((h: any) => String(h.rarity ?? '').startsWith('5')).map((h: any): string => String(h.name)))];
}

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const jitter = (b: number) => b + Math.floor(Math.random() * b * 0.4);

function webGet(url: string): string {
  return execFileSync(
    'curl',
    ['-sS', '--noproxy', '*', '--max-time', '25', '-A', UA, '-H', 'accept-language: zh-CN,zh;q=0.9', url],
    { maxBuffer: 32 * 1024 * 1024, timeout: 30_000 },
  ).toString('utf8');
}

/** 从搜索结果页捞文章 id：ds 是 16~32 位 hex，stzb 是 /strategy/.../数字_数字.html */
function extractIds(html: string): string[] {
  const out = new Set<string>();
  if (SITE === 'stzb') {
    for (const m of html.matchAll(/stzb\.163\.com\/strategy\/[^"'<>\s]*?(\d{4,6}_\d{4,6})\.html/g)) out.add(m[1]);
    for (const m of html.matchAll(/\/strategy\/(\d{4,6}_\d{4,6})\.html/g)) out.add(m[1]);
  } else {
    for (const m of html.matchAll(/(?:m|www)?\.?ds\.163\.com\/(?:article|feed)\/([a-f0-9]{16,32})/g)) out.add(m[1]);
  }
  return [...out];
}

const BLOCK_PATTERNS = {
  sogou: /antispider|验证码|verify/i,
  so: /verify|captcha|验证/i,
  baidu: /wappass|安全验证/,
};

const ENGINE = [
  { name: 'sogou', url: (q: string) => `https://www.sogou.com/web?query=${encodeURIComponent(q)}`, blocked: (h: string) => BLOCK_PATTERNS.sogou.test(h) },
  { name: 'so', url: (q: string) => `https://www.so.com/s?q=${encodeURIComponent(q)}`, blocked: (h: string) => BLOCK_PATTERNS.so.test(h) },
];
if (args.includes('--reverse')) ENGINE.reverse();

// ── 搜索阶段 ──
const store = fs.existsSync(RESULTS) ? JSON.parse(fs.readFileSync(RESULTS, 'utf8')) : { queries: {}, urls: [] };
/** urls 历史上有过「数组 / 对象」两种形态，统一成 Set */
const _urls = Array.isArray(store.urls)
  ? store.urls
  : Object.keys(store.urls ?? {}).filter((x) => typeof x === 'string');
store.urls = new Set(_urls);
/**
 * 词→命中的 id 列表，按站点分开记账（避免官网 id 与大神 id 混淆）。
 * ⚠️ 兼容历史结构：旧文件里 `siteUrls` 可能是**数组**（无站点分层）或
 *    站点值本身是数组/对象 —— 统一规整成 `Record<string, string[]>`。
 *    另外兜底：历史 `urls` 里的**非官网 id**（不匹配 `数字_数字` 形态）都归到 ds，
 *    否则 siteUrls 会漏掉老种子，导致「已抓过」判定失效、重复抓取。
 */
function normalizeSiteUrls(raw: any, allUrls: string[]): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [k, v] of Object.entries<any>(raw)) {
      if (Array.isArray(v)) out[k] = v.filter((x) => typeof x === 'string');
      else if (v && typeof v === 'object') {
        out[k] = Object.values(v).filter((x) => typeof x === 'string');
      }
    }
  } else if (Array.isArray(raw)) {
    out.ds = raw.filter((x) => typeof x === 'string');
  }
  // 兜底：全局 urls 里属于 ds 形态（16~32 位 hex）的都归 ds
  const dsSet = new Set(out.ds ?? []);
  for (const u of allUrls) {
    if (/^[0-9a-f]{16,32}$/.test(u)) dsSet.add(u);
  }
  out.ds = [...dsSet];
  return out;
}

const _siteUrls = normalizeSiteUrls(store.siteUrls, [...store.urls]);
store.siteUrls = _siteUrls;
store.siteUrls[SITE] = new Set(_siteUrls[SITE] ?? []);

/** 统一序列化：Set → 数组（JSON.stringify 对 Set 会输出 {}） */
function saveStore() {
  const siteUrls: Record<string, string[]> = {};
  for (const [k, v] of Object.entries<any>(store.siteUrls ?? {})) {
    siteUrls[k] = Array.isArray(v) ? v : [...(v ?? [])];
  }
  return { ...store, urls: [...store.urls], siteUrls };
}

async function searchPhase() {
  const source = loadTerms();
  if (!source.length) {
    console.error('未指定词表：用 --terms= 或 --terms-from=（不传则按武将名兜底）');
    process.exit(1);
  }
  // 断点续跑：已查成功的不再查；被拦过的要重试（换引擎）
  const todo = source.filter((n) => {
    const q = store.queries[n];
    if (!q) return true;
    if (q.blocked) return true;
    // 站点不同 → 视为未查
    if (q.site && q.site !== SITE) return true;
    return false;
  }).slice(0, LIMIT);

  console.log(`[${SITE}] 搜索阶段：${todo.length} / ${source.length} 词待查`);

  let engineIdx = 0;
  let blocked = 0;
  let hit = 0;
  for (let i = 0; i < todo.length; i += 1) {
    const name = todo[i];
    const eng = ENGINE[engineIdx % ENGINE.length];
    engineIdx += 1;
    const q = `site:${SITE_HOST} ${name}`;
    let html = '';
    try {
      html = webGet(eng.url(q));
    } catch (e: any) {
      console.log(`  ${name} 请求失败：${String(e.message).slice(0, 60)}`);
      await sleep(jitter(3000));
      continue;
    }
    if (eng.blocked(html)) {
      blocked += 1;
      store.queries[name] = { at: new Date().toISOString(), engine: eng.name, site: SITE, blocked: true };
      console.log(`  ${String(i + 1).padStart(3)}/${todo.length} ${name.padEnd(12)} [${eng.name}] ⚠ 触发验证`);
      fs.writeFileSync(RESULTS, JSON.stringify(saveStore(), null, 1), 'utf8');
      await sleep(jitter(9000));
      continue;
    }
    const ids = extractIds(html);
    for (const id of ids) {
      store.siteUrls[SITE].add(id);
      store.urls.add(id);
    }
    hit += ids.length;
    store.queries[name] = { at: new Date().toISOString(), engine: eng.name, site: SITE, ids };
    console.log(`  ${String(i + 1).padStart(3)}/${todo.length} ${name.padEnd(12)} [${eng.name}] 命中 ${ids.length}`);
    if (i % 10 === 0 || i === todo.length - 1) {
      fs.writeFileSync(RESULTS, JSON.stringify(saveStore(), null, 1), 'utf8');
    }
    await sleep(jitter(3200));
  }
  const urls = [...store.siteUrls[SITE]];
  fs.writeFileSync(
    SEEDS,
    JSON.stringify({ generatedAt: new Date().toISOString(), site: SITE, urls }, null, 1),
    'utf8',
  );
  fs.writeFileSync(RESULTS, JSON.stringify(saveStore(), null, 1), 'utf8');
  console.log(`\n[${SITE}] 搜索完成：新增命中 ${hit}，本域种子累计 ${urls.length}（验证码 ${blocked} 次）`);
}

// ── 抓取阶段 ──
async function crawlPhase() {
  const seedFile = path.join(DIR, '_baidu_seeds.json');
  const seeds: string[] = fs.existsSync(seedFile) ? JSON.parse(fs.readFileSync(seedFile, 'utf8')).urls ?? [] : [];
  const ds: Record<string, any> = fs.existsSync(DS_OUT) ? JSON.parse(fs.readFileSync(DS_OUT, 'utf8')).articles ?? {} : {};
  const todo = seeds.filter((id) => ds[id]?.status !== 'ok');
  console.log(`\n[${SITE}] 抓取阶段：${todo.length} / ${seeds.length} 篇待抓 → ${OUT_FILE}`);

  let done = 0;
  const stat = { ok: 0, err: 0 };
  for (const id of todo) {
    const r = await fetchOne(id);
    ds[id] = r.ok
      ? { status: 'ok', id, url: r.url, title: r.title, chars: r.chars, text: r.text, author: r.author, publishedAt: r.publishedAt }
      : { status: r.status ?? 'error', id };
    done += 1;
    if (r.ok) stat.ok += 1;
    else stat.err += 1;
    if (done % 20 === 0 || done === todo.length) {
      console.log(`  ${done}/${todo.length}  ok=${stat.ok} 失败=${stat.err}`);
      fs.writeFileSync(DS_OUT, JSON.stringify({ generatedAt: new Date().toISOString(), articles: ds }, null, 1), 'utf8');
    }
    await sleep(jitter(450));
  }
  fs.writeFileSync(DS_OUT, JSON.stringify({ generatedAt: new Date().toISOString(), articles: ds }, null, 1), 'utf8');
  const okList = Object.values(ds).filter((a: any) => a.status === 'ok');
  console.log(`\n[${SITE}] 完成：${okList.length} 篇 / ${okList.reduce((s: number, a: any) => s + (a.chars ?? 0), 0)} 字`);
}

// ── 正文抓取（两站编码不同，见 fetch_articles.mts 的血案注释）──
async function fetchOne(id: string): Promise<any> {
  const isStzb = SITE === 'stzb';
  const url = isStzb
    ? `https://stzb.163.com/strategy/${id.replace(/_/g, '/').replace(/^(\d{4,6})\/(\d{4,6})$/, '$1/1/1/$2')}.html`
    : `https://m.ds.163.com/article/${id}`;
  try {
    const r = await fetch(url, {
      headers: {
        'user-agent': isStzb
          ? 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36'
          : 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
        'accept-language': 'zh-CN,zh;q=0.9',
      },
      signal: AbortSignal.timeout(20_000),
    });
    if (!r.ok) return { ok: false, status: `http_${r.status}`, url };
    const buf = await r.arrayBuffer();
    const html = new TextDecoder(isStzb ? 'gbk' : 'utf-8').decode(buf);
    if (isStzb) return parseStzb(html, url, id);
    return parseDs(html, url, id);
  } catch (e: any) {
    return { ok: false, status: 'fetch_error', error: String(e.message).slice(0, 120), url };
  }
}

const stripTags = (s: string): string =>
  s
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h\d|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/[ \t\u3000]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

/** 官网正文在 <div class="artText"> 里 */
function parseStzb(html: string, url: string, id: string): any {
  const i = html.indexOf('class="artText"');
  if (i < 0) return { ok: false, status: 'no_artText', url };
  const seg = html.slice(i, i + 60000);
  const end = seg.search(/<\/div>\s*<div class="art(Share|Page|Relate)/i);
  const text = stripTags(end > 0 ? seg.slice(0, end) : seg.slice(0, 24000));
  if (text.length < 80) return { ok: false, status: 'too_short', url };
  const t = html.match(/<title>([^<]*)<\/title>/i);
  return {
    ok: true,
    url,
    id,
    title: t ? t[1].replace(/[_－-]/g, ' ').trim() : '',
    chars: text.length,
    text,
  };
}

/** 大神正文在 window.__NUXT__ 里（Nuxt SSR），见 ds_mobile.mjs */
function parseDs(html: string, url: string, id: string): any {
  const start = html.indexOf('window.__NUXT__=');
  if (start < 0) return { ok: false, status: 'no_nuxt', url };
  const tail = html.slice(start + 'window.__NUXT__='.length);
  const end = tail.indexOf('</script>');
  const expr = tail.slice(0, end > 0 ? end : tail.length).trim().replace(/;$/, '');
  let data: any;
  try {
    data = vm.runInContext(`(${expr})`, vm.createContext(Object.create(null)), { timeout: 2000 });
  } catch (e: any) {
    return { ok: false, status: 'nuxt_eval_failed', error: String(e.message).slice(0, 120), url };
  }
  let best: any = null;
  const seen = new Set<any>();
  const walk = (node: any) => {
    if (!node || typeof node !== 'object' || seen.has(node)) return;
    seen.add(node);
    if (typeof node.content === 'string' && node.content.length > 200) {
      if (!best || node.content.length > best.content.length) best = node;
    }
    for (const v of Object.values(node)) if (v && typeof v === 'object') walk(v);
  };
  walk(data);
  if (!best) return { ok: false, status: 'no_content', url };
  let raw = best.content;
  let title = best.title ?? '';
  try {
    const parsed = JSON.parse(raw);
    const body = parsed?.body ?? parsed;
    title = body?.title ?? title;
    raw = body?.longText ?? body?.text ?? raw;
  } catch {
    /* 老文章不是 JSON → 当 HTML */
  }
  raw = raw.replace(/\\u003C/g, '<').replace(/\\u003E/g, '>').replace(/\\"/g, '"');
  const text = raw
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<br\s?\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (text.length < 80) return { ok: false, status: 'too_short', url };
  return { ok: true, url, id, title: title || best.title || '', author: best.author?.name ?? '', chars: text.length, text };
}

if (!CRAWL_ONLY) await searchPhase();
if (!SEARCH_ONLY) await crawlPhase();
