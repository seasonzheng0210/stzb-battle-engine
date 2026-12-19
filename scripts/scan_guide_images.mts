/**
 * 扫描语料里每篇文章的**正文配图**，落 `web/data/guides/guide_images.json`。
 *
 * 目的（2026-11-30 用户）：「同步排查其他攻略是否有图可以识别出宝物」
 *   —— 本地语料只存了纯文字，`<img>` 在入库时被剥掉了；宝物/兵种这些配图信息只能重新抓。
 *
 * 口径：
 *   · 大神（ds）：`m.ds.163.com/article/<id>` → `window.__NUXT__` 里的 `body.longText`，
 *     只取**正文**图片（不含头像/推荐位）。桌面域 302，必须走移动站。
 *   · 官网：`stzb.163.com` 直接抓 HTML 抽 `<img>`。
 *   · 只记录，不下载图片本体（下载交给 `fetch_guide_images.mts`）。
 *   · 断点续抓：`guide_images.json` 里已有的 id 默认跳过（`--force` 重抓）。
 *
 * 用法：`npx tsx scripts/scan_guide_images.mts [--site=ds|official|all] [--limit=N] [--force]`
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';

const OUT = 'web/data/guides/guide_images.json';
const MOBILE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1';
const DESKTOP_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

const argv = process.argv.slice(2);
const arg = (k: string, d: string): string => {
  const hit = argv.find((a) => a.startsWith(`--${k}=`));
  return hit ? hit.split('=')[1]! : d;
};
const SITE = arg('site', 'all');
const LIMIT = Number(arg('limit', '0')) || 0;
const FORCE = argv.includes('--force');

interface Rec {
  id: string;
  url: string;
  title: string;
  site: 'ds' | 'official';
  images: string[];
  chars: number;
  scannedAt: string;
}

const store: Record<string, Rec> = existsSync(OUT)
  ? (JSON.parse(readFileSync(OUT, 'utf8')) as { items: Record<string, Rec> }).items
  : {};

const cleanImgs = (html: string, base: string): string[] => {
  const out: string[] = [];
  const re = /<img[^>]+?(?:data-src|data-original|src)="([^"]+)"/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    let u = m[1]!.trim();
    if (!u || u.startsWith('data:')) continue;
    if (u.startsWith('//')) u = 'https:' + u;
    else if (u.startsWith('/')) u = base + u;
    if (!/^https?:/.test(u)) continue;
    // 头像 / 图标 / 表情 / 二维码 一律不要
    if (/avatar|icon|emoji|qrcode|logo|placeholder|\.gif$/i.test(u)) continue;
    if (!out.includes(u)) out.push(u);
  }
  return out;
};

async function fetchDs(id: string): Promise<string[]> {
  const url = `https://m.ds.163.com/article/${id}`;
  const r = await fetch(url, { headers: { 'user-agent': MOBILE_UA, accept: 'text/html' }, signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const html = await r.text();
  const start = html.indexOf('window.__NUXT__=');
  if (start < 0) throw new Error('no __NUXT__');
  const tail = html.slice(start + 'window.__NUXT__='.length);
  const end = tail.indexOf('</script>');
  const expr = tail.slice(0, end > 0 ? end : tail.length).trim().replace(/;$/, '');
  const data = vm.runInContext(`(${expr})`, vm.createContext(Object.create(null)), { timeout: 3000 });

  let best: any = null;
  const walk = (node: any): void => {
    if (!node || typeof node !== 'object') return;
    if (typeof node.content === 'string' && node.content.length > 200) {
      if (!best || node.content.length > best.content.length) best = node;
    }
    for (const v of Object.values(node)) if (v && typeof v === 'object') walk(v);
  };
  walk(data);
  if (!best) throw new Error('no content');

  let raw = String(best.content);
  try {
    const p = JSON.parse(raw);
    const b = p.body ?? p;
    raw = b.longText ?? b.text ?? raw;
  } catch {
    /* 老文章直接是 HTML */
  }
  raw = raw.replace(/\\u003C/g, '<').replace(/\\u003E/g, '>').replace(/\\"/g, '"');
  return cleanImgs(raw, 'https://m.ds.163.com');
}

async function fetchOfficial(url: string): Promise<string[]> {
  const r = await fetch(url, { headers: { 'user-agent': DESKTOP_UA }, signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const html = await r.text();
  const body = /<div[^>]+class="[^"]*(?:article|content|detail)[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/i.exec(html)?.[1] ?? html;
  const u = new URL(url);
  return cleanImgs(body, u.origin);
}

async function pool<T, R>(items: T[], n: number, fn: (x: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let cursor = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      for (;;) {
        const i = cursor++;
        if (i >= items.length) return;
        out[i] = await fn(items[i]!, i);
      }
    }),
  );
  return out;
}

/* ---------- 收集待抓清单 ---------- */
const jobs: Array<{ id: string; url: string; title: string; site: 'ds' | 'official' }> = [];

if (SITE === 'ds' || SITE === 'all') {
  const j = JSON.parse(readFileSync('web/data/guides/ds_articles.json', 'utf8'));
  const pool2 = [...(Object.values(j.articles ?? {}) as any[]), ...((j.items ?? []) as any[])];
  for (const a of pool2) {
    const id = String(a.id ?? '').trim();
    if (!id) continue;
    jobs.push({ id, url: a.url ?? `https://ds.163.com/article/${id}`, title: String(a.title ?? ''), site: 'ds' });
  }
}

if (SITE === 'official' || SITE === 'all') {
  const j = JSON.parse(readFileSync('web/data/guides/articles.json', 'utf8'));
  const pool2 = [...(Object.values(j.articles ?? {}) as any[]), ...((j.items ?? []) as any[])];
  for (const a of pool2) {
    const url = String(a.url ?? '');
    if (!url) continue;
    const id = /(\d+)_(\d+)\.html/.exec(url)?.slice(1).join('_') ?? url;
    jobs.push({ id: `off_${id}`, url, title: String(a.title ?? ''), site: 'official' });
  }
}

const todo = jobs.filter((x) => FORCE || !store[x.id]);
const targets = LIMIT ? todo.slice(0, LIMIT) : todo;
console.log(`待抓 ${targets.length} 篇（清单 ${jobs.length}，已有 ${Object.keys(store).length}）`);

let ok = 0;
let fail = 0;
await pool(targets, 4, async (job) => {
  try {
    const images = job.site === 'ds' ? await fetchDs(job.id.replace(/^off_/, '')) : await fetchOfficial(job.url);
    store[job.id] = { id: job.id, url: job.url, title: job.title, site: job.site, images, chars: images.length, scannedAt: new Date().toISOString() };
    ok += 1;
  } catch (e) {
    fail += 1;
    store[job.id] = { id: job.id, url: job.url, title: job.title, site: job.site, images: [], chars: 0, scannedAt: new Date().toISOString() };
    if (fail <= 5) console.log(`  ✗ ${job.id} ${String((e as Error).message).slice(0, 60)}`);
  }
  if ((ok + fail) % 40 === 0) {
    writeFileSync(OUT, JSON.stringify({ updatedAt: new Date().toISOString(), items: store }, null, 0), 'utf8');
    console.log(`  … ${ok + fail}/${targets.length}（成功 ${ok} 失败 ${fail}）`);
  }
});

writeFileSync(OUT, JSON.stringify({ updatedAt: new Date().toISOString(), items: store }, null, 0), 'utf8');
const arr = Object.values(store);
const withImg = arr.filter((x) => x.images.length);
console.log(`完成：${arr.length} 篇，其中 ${withImg.length} 篇有图；累计 ${withImg.reduce((n, x) => n + x.images.length, 0)} 张`);
