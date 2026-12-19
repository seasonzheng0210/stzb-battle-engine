/**
 * 抓攻略正文（595 篇，可断点续跑）
 * ---------------------------------------------------------------------------
 * 输入：`web/data/guides/_index.json`（scout.mjs 产出）
 * 产出：`web/data/guides/articles.json`
 *
 * 每篇存：标题 / 分类 / 日期 / **正文纯文本** / 图片数 / 状态
 *
 * 实测要点（2026-10-27 采样 12 篇）：
 *   · 正文在 `<div class="content">` 里，**有 771~3664 字真实文本**，
 *     不是纯长图 —— 所以能靠正则提取阵容，不需要 OCR
 *   · 但索引里约 40% 链接已经 404（站点改版），必须逐篇记状态，不能假设全都在
 *
 * 页面是 **GBK**，用 Node 原生 `TextDecoder('gbk')` 解（不用装 iconv）。
 *
 * 跑法：node scripts/guides/crawl.mjs [--limit=N] [--force]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(HERE, '../../web/data/guides');
const INDEX = path.join(DIR, '_index.json');
const OUT = path.join(DIR, 'articles.json');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36';
const DELAY = 260;
const args = process.argv.slice(2);
const LIMIT = Number(/--limit=(\d+)/.exec(args.join(' '))?.[1] ?? Infinity);
const FORCE = args.includes('--force');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const idx = JSON.parse(fs.readFileSync(INDEX, 'utf8'));
const existing = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : { articles: {} };
const store = FORCE ? {} : (existing.articles ?? {});

/** 从正文 HTML 抽纯文本，顺手把 <br>/<p> 变成换行，保住段落结构 */
function htmlToText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function crawlOne(it) {
  let r;
  try {
    r = await fetch(it.url, {
      headers: { 'user-agent': UA, referer: 'https://stzb.163.com/' },
      signal: AbortSignal.timeout(20_000),
    });
  } catch (e) {
    return { status: 'error', error: String(e?.message ?? e) };
  }
  if (!r.ok) return { status: r.ok ? 'ok' : `http_${r.status}` };
  const html = new TextDecoder('gbk').decode(Buffer.from(await r.arrayBuffer()));

  // ⚠️ 正文容器是 `<div class="artText">`（在 `<div id="NIE-art" class="art-con">` 里），
  //    不是外层那个 `<div class="content">` —— 后者把问卷/登录/页脚全包进来了。
  //    实测错误版本的「正文」里 206 篇都出现「冲锋/近攻/合纵连横」（模板噪声），
  //    干净版本平均 3.4k 字且不含这些词。结束标记用下一个兄弟块 `vote-wrap`。
  const start = html.indexOf('class="artText"');
  const end = start >= 0 ? html.indexOf('class="vote-wrap"', start) : -1;
  const bodyHtml = start >= 0 ? html.slice(start, end > start ? end : start + 80_000) : '';
  const text = htmlToText(bodyHtml);
  const imgs = (bodyHtml.match(/<img[^>]+>/g) ?? []).length;
  const date = /\/(\d{4})\/(\d{2})\/(\d{2})\//.exec(it.url);
  return {
    status: 'ok',
    title: it.title,
    category: it.category,
    source: it.source,
    url: it.url,
    date: date ? `${date[1]}-${date[2]}-${date[3]}` : '',
    chars: text.length,
    imgs,
    text,
  };
}

async function main() {
  const todo = idx.items.filter((it) => FORCE || !store[it.url] || store[it.url].status !== 'ok');
  const work = todo.slice(0, LIMIT);
  console.log(`待抓 ${work.length} / 全站 ${idx.items.length}（已存 ${Object.keys(store).length}）`);

  let done = 0;
  const stat = { ok: 0, http_404: 0, other: 0 };
  for (const it of work) {
    const res = await crawlOne(it);
    store[it.url] = res;
    done += 1;
    if (res.status === 'ok') stat.ok += 1;
    else if (res.status === 'http_404') stat.http_404 += 1;
    else stat.other += 1;

    if (done % 25 === 0 || done === work.length) {
      const pct = ((done / work.length) * 100).toFixed(0);
      console.log(`  ${done}/${work.length} (${pct}%)  ok=${stat.ok} 404=${stat.http_404} 其他=${stat.other}`);
      // 每 25 篇落一次盘，断了不用重来
      fs.writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), articles: store }, null, 0), 'utf8');
    }
    await sleep(DELAY);
  }

  fs.writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), articles: store }, null, 0), 'utf8');
  const okList = Object.values(store).filter((a) => a.status === 'ok');
  const totalChars = okList.reduce((s, a) => s + (a.chars ?? 0), 0);
  console.log(`\n完成：成功 ${okList.length} 篇，共 ${(totalChars / 10000).toFixed(1)} 万字`);
  console.log(`404 ${stat.http_404} 篇，其他失败 ${stat.other} 篇`);
  console.log('写入：', OUT);
}

await main();
