/**
 * 官网列表页翻页抓取（2026-12-13）
 * ---------------------------------------------------------------------------
 * 背景：`site:stzb.163.com` 在搜狗/360 的索引极弱（87 个词只捞到 34 个 id，
 * 且只有 id 没有路径，拼不出 URL）。官网的真实入口是**分类列表页**：
 *   https://stzb.163.com/strategy/{分类}/index.html
 * 每个分类页直接列出文章链接，翻页即可拿全量。
 *
 * 产出：`web/data/guides/stzb_articles.json`（与 ds_articles 同格式，可直接喂 cleanBlocks）
 *
 * 用法：
 *   node scripts/guides/fetch_stzb_lists.mts [--cats=zxtj,wjxd,zfxq] [--max-pages=20]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const DIR = path.join(ROOT, 'web/data/guides');
const OUT = path.join(DIR, 'stzb_articles.json');

const args = process.argv.slice(2).join(' ');
const CATS = (/--cats=([^\s]+)/.exec(args)?.[1] ?? 'zxtj,wjxd,zfxq').split(',').filter(Boolean);
const MAX_PAGES = Number(/--max-pages=(\d+)/.exec(args)?.[1] ?? 30);

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 官网 = GBK 编码（见 fetch_articles.mts 的血案注释） */
async function get(url: string): Promise<string | null> {
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(20_000) });
    if (!r.ok) return null;
    return new TextDecoder('gbk').decode(await r.arrayBuffer());
  } catch {
    return null;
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

function parseStzb(html: string, url: string): any {
  const i = html.indexOf('class="artText"');
  if (i < 0) return null;
  // 切片起点要跳过 `class="artText">` 这个标签本身，否则正文首行残留属性文本
  const tagEnd = html.indexOf('>', i);
  const seg = html.slice(tagEnd > 0 ? tagEnd + 1 : i, (tagEnd > 0 ? tagEnd + 1 : i) + 60000);
  const end = seg.search(/<\/div>\s*<div class="art(Share|Page|Relate)/i);
  const text = stripTags(end > 0 ? seg.slice(0, end) : seg.slice(0, 24000));
  if (text.length < 80) return null;
  const t = html.match(/<title>([^<]*)<\/title>/i);
  return {
    status: 'ok',
    url,
    title: t ? t[1].replace(/[_－-]/g, ' ').trim() : '',
    chars: text.length,
    text,
  };
}

/** 从列表页提取文章链接（协议相对 //stzb.163.com/...） */
function linksOf(html: string): string[] {
  const out = new Set<string>();
  for (const m of html.matchAll(/href="(\/\/stzb\.163\.com\/strategy\/[^"]+\.html)"/g)) {
    out.add(`https:${m[1]}`);
  }
  return [...out];
}

/** 翻页：列表页的下一页链接形态未验证，先试几种常见形态 */
function nextPageUrls(cat: string, page: number): string[] {
  const base = `https://stzb.163.com/strategy/${cat}/`;
  return [
    `${base}index_${page}.html`,
    `${base}list_${page}.html`,
    `${base}index.html?page=${page}`,
    `${base}?page=${page}`,
  ];
}

const arts: Record<string, any> = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')).articles ?? {} : {};

let crawled = 0;
let failed = 0;
const allUrls = new Set<string>();

for (const cat of CATS) {
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const listUrl = page === 0
      ? `https://stzb.163.com/strategy/${cat}/index.html`
      : nextPageUrls(cat, page + 1)[0];
    // 备选分页命中时会回填（原 const 导致 TS2588：Cannot assign to 'html'）
    let html = await get(listUrl);
    if (!html) {
      // 换备选分页形态
      let found = false;
      if (page > 0) {
        for (const alt of nextPageUrls(cat, page + 1).slice(1)) {
          const h2 = await get(alt);
          if (h2 && linksOf(h2).length) {
            html = h2;
            found = true;
            break;
          }
        }
      }
      if (!found) break;
    }
    const links = linksOf(html!).filter((u) => !u.endsWith('/index.html'));
    if (!links.length) break;
    for (const u of links) allUrls.add(u);
    console.log(`[${cat}] 第 ${page + 1} 页 → ${links.length} 链接（累计 ${allUrls.size}）`);
    await sleep(600);
  }
}

console.log(`\n共发现 ${allUrls.size} 个官网文章链接，开始抓正文`);

for (const url of allUrls) {
  if (arts[url]?.status === 'ok') continue;
  const html = await get(url);
  const r = html ? parseStzb(html, url) : null;
  arts[url] = r ?? { status: 'error', url };
  if (r) {
    crawled += 1;
  } else {
    failed += 1;
  }
  if ((crawled + failed) % 20 === 0) {
    fs.writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), articles: arts }, null, 1), 'utf8');
  }
  await sleep(400);
}

fs.writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), articles: arts }, null, 1), 'utf8');
const okList = Object.values(arts).filter((a: any) => a.status === 'ok');
console.log(`\n官网正文：${okList.length} 篇 / ${okList.reduce((s: number, a: any) => s + (a.chars ?? 0), 0)} 字（本轮 ok=${crawled} 失败=${failed}）`);
