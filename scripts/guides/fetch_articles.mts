/**
 * 攻略原文抓取入库（`npm run kb:fetch`）
 * ---------------------------------------------------------------------------
 * 起因（2026-11-13 用户「把所有体系攻略全部扩展很多篇，用来支撑配将」）：
 *   知识库只有 454(大神) + 595(官网，其中 369 条无 URL 的散装片段) 篇，
 *   88 张 lineup 里只有 18 张能归到接入体系 —— `system.fields.teams` 在魏智/吴弓/菜刀/肉步 全空。
 *   要撑起配将，先把「原文」这层做厚。
 *
 * 两个源，解析方式完全不同（都踩过坑，别改回去）：
 *   · **官网 stzb.163.com**：`GBK` 编码（必须 TextDecoder('gbk')，按 utf-8 解会是乱码）；
 *     正文在 `<div class="artText">`；链接是**协议相对** `//stzb.163.com/strategy/...`；
 *     ⚠️ 列表页里大量 2016~2018 的老文章**已下架**，返回 404（2.7KB 错误页）→ 直接跳过。
 *   · **大神 ds.163.com / m.ds.163.com**：Nuxt 服务端序列化 `__NUXT__=(function(...){...})`，
 *     不是标准 JSON，也没有 artText。正文在其中一个**长 JSON 字符串**里
 *     （`{"type":6,"body":{"text":"...","media":[...]}}`），要正则捞出长字符串→反转义→JSON.parse→
 *     递归收集所有字符串→取最长的那份。实测单篇能提取 4~5 千字。
 *
 * 用法：
 *   npm run kb:fetch -- --list                      # 只列官网列表页里还没入库的链接
 *   npm run kb:fetch -- --pages=15 --limit=400      # 官网：3 个分类各翻 15 页，最多入库 400 篇
 *   npm run kb:fetch -- --url=https://m.ds.163.com/article/xxx   # 单篇（自动判源）
 *   npm run kb:fetch -- --urls=list.txt             # 批量，一行一个 URL
 *   npm run kb:fetch -- --cat=wjxd                  # 只抓官网某个分类
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const GUIDES = path.join(ROOT, 'web/data/guides');
const ARTICLES_PATH = path.join(GUIDES, 'articles.json');
const DS_PATH = path.join(GUIDES, 'ds_articles.json');

const arg = (k: string): string | undefined => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const LIST_ONLY = process.argv.includes('--list');
const LIMIT = Number(arg('limit') ?? 30) || 30;
const PAGES = Number(arg('pages') ?? 1) || 1;
const ONLY_CAT = arg('cat');
const SINGLE = arg('url');
/** --force：已入库也要重抓（2026-12-03 修空壳：1121 篇里 391 篇 <200 字，多半当时被拦） */
const FORCE = process.argv.includes('--force');
const URLS_FILE = arg('urls');

const UA_PC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36';
const UA_M = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
const CATS = ['zfxq', 'wjxd', 'zxtj'];

async function get(url: string, mobile = false): Promise<{ status: number; text: string } | null> {
  try {
    /**
     * ★★ **编码必须按站点分**（2026-11-13 血案）：
     *   官网 stzb.163.com = GBK，大神 ds.163.com = **UTF-8**。
     *   我原来不管哪个源一律 `TextDecoder('gbk')` —— gbk 解码**不会抛错**（宽容解码），
     *   所以 try/catch 的 utf-8 兜底永远不触发，大神文章整篇解成乱码，
     *   落地后「魏智/菜刀/肉步」一个关键词都匹配不上 → 入库 19 篇、systems 统计 0 增量、
     *   卡片数纹丝不动。查了三轮才定位，别再统一编码。
     */
    const isDsHost = /(^|\.)ds\.163\.com$/.test(new URL(url).hostname);
    const r = await fetch(url, { headers: { 'User-Agent': mobile ? UA_M : UA_PC, Referer: 'https://stzb.163.com/' } });
    const buf = await r.arrayBuffer();
    const text = new TextDecoder(isDsHost ? 'utf-8' : 'gbk').decode(buf);
    return { status: r.status, text };
  } catch {
    return null;
  }
}

const stripTags = (s: string): string =>
  s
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
    .replace(/[ \t\u3000]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

/** 官网正文 */
function bodyOfStzb(html: string): string {
  const i = html.indexOf('class="artText"');
  if (i < 0) return '';
  const seg = html.slice(i, i + 60000);
  const end = seg.search(/<\/div>\s*<div class="art(Share|Page|Relate)/i);
  return stripTags(end > 0 ? seg.slice(0, end) : seg.slice(0, 24000));
}

/**
 * ★★ 站点广告模板（2026-11-13 血案之二）：
 * 大神页面 `__NUXT__` 里除了主文，还塞了一份《云・逆水寒》预约 FAQ（固定 1348 字）。
 * 旧版「取最长 JSON 串 / 取最长字符串集合」会把它当成正文，且它比不少攻略还长
 * ⇒ 21 篇入库文章其实全是广告。凡命中这些词的正文一律判脏。
 */
const PROMO_RE = /云[・·]逆水寒|前往预约|云游戏版本|服务器预计将于/;

/**
 * 大神正文（2026-11-13 重做，第三次踩坑）：
 *
 * 主文在 `__NUXT__` 的 `feed.content` 里，它是**一层 JSON 字符串**：
 *   content:"{\"type\":6,\"body\":{\"text\":...,\"title\":...,\"longText\":\"<p>…</p>\"}}"
 * ⚠️ 要两次 JSON.parse：第一次 `JSON.parse('"'+raw+'"')` 解掉外层 JS 字符串转义
 *    （`\u003C` → `<`），第二次才拿到 `body.longText` / `body.text`。
 * ⚠️ 不能「取最长」：NUXT 里还有配置对象、推荐位、广告，随便一个都可能更长。
 *    必须**只认带 `body` 的 feed 对象**，这才是当前页的主文。
 * 另有少量老文章正文直接 SSR 在 `<p>` 标签里、NUXT 只有标题 ⇒ 保留 HTML 兜底，
 * 但只扫 `__NUXT__` **之前**的渲染区，避免把脚本内容当成段落。
 */
function bodyOfDs(html: string): string {
  const nuxtAt = html.indexOf('__NUXT__');
  const seg = nuxtAt >= 0 ? html.slice(nuxtAt) : '';
  const ssr = nuxtAt >= 0 ? html.slice(0, nuxtAt) : html;

  // ① 主文：只收带 body 的 feed 对象
  let primary = '';
  for (const m of seg.matchAll(/"((?:[^"\\]|\\.){200,})"/g)) {
    let str: string;
    try {
      str = JSON.parse(`"${m[1]}"`);
    } catch {
      continue;
    }
    if (!str.trim().startsWith('{')) continue;
    let obj: unknown;
    try {
      obj = JSON.parse(str);
    } catch {
      continue;
    }
    const root = obj as Record<string, unknown> | null;
    const feed = (root?.feed && typeof root.feed === 'object' ? root.feed : root) as Record<string, unknown> | null;
    const body = feed?.body;
    if (!body || typeof body !== 'object') continue; // 配置/广告/推荐位，全部排除
    const b = body as Record<string, unknown>;
    const longText = typeof b.longText === 'string' ? b.longText : '';
    const text = typeof b.text === 'string' ? b.text : '';
    const title = typeof b.title === 'string' ? b.title : '';
    const clean = stripTags([title, longText || text].filter(Boolean).join('\n'));
    if (!PROMO_RE.test(clean) && clean.length > primary.length) primary = clean;
  }

  // ② SSR <p> 兜底（只扫渲染区；逐段剔广告）
  const fromParas = [...ssr.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
    .map((m) => stripTags(m[1]))
    .filter((t) => t.length > 12 && /[\u4e00-\u9fa5]/.test(t) && !PROMO_RE.test(t))
    .join('\n');

  /**
   * ③ /feed/ 短帖（type:2）正文**既不在 longText 也不在 <p>**：
   *    它 SSR 在 `<div class="feed-text …">` 里、用 `<br/>` 分段，
   *    NUXT 的 `body.text` 只有 29 字的一句摘要（实测「太史慈黑科技」那篇）。
   *    不补这条路会把这类带完整阵容的短帖全丢掉。
   */
  const fromFeedText = [...ssr.matchAll(/<div class="feed-text[^"]*"[^>]*>([\s\S]*?)<\/div>/gi)]
    .map((m) => stripTags(m[1]))
    .filter((t) => t.length > 60 && /[\u4e00-\u9fa5]/.test(t) && !PROMO_RE.test(t))
    .join('\n');

  const fromHtml = Math.max(fromParas.length, fromFeedText.length) === fromFeedText.length ? fromFeedText : fromParas;

  // 主文够长就无条件优先（SSR 常混着推荐位），否则取更长的那份
  const best = primary.length >= 400 ? primary : primary.length >= fromHtml.length ? primary : fromHtml;
  return PROMO_RE.test(best) ? '' : best;
}

const titleOf = (html: string): string => (/<title>([^<]*)<\/title>/i.exec(html)?.[1] ?? '').replace(/_[^_]*$/, '').trim();

function extractStzbLinks(html: string): string[] {
  const out = new Set<string>();
  for (const m of html.matchAll(
    /href="((?:https?:)?\/\/stzb\.163\.com)?(\/strategy\/[a-z]+\/\d{4}\/\d{2}\/\d{2}\/\d+_\d+\.html)"/g,
  )) {
    out.add(`https://stzb.163.com${m[2]}`);
  }
  return [...out];
}

const isDs = (u: string): boolean => /(^|\.)ds\.163\.com/.test(new URL(u).hostname);

const stzbStore = JSON.parse(readFileSync(ARTICLES_PATH, 'utf8')) as {
  generatedAt: string;
  articles: Record<string, { status: string; title: string; category?: string; source?: string; url: string; date?: string; chars: number; text: string }>;
};
const dsStore = JSON.parse(readFileSync(DS_PATH, 'utf8')) as {
  generatedAt: string;
  articles: Record<string, { status: string; id: string; url: string; title: string; chars: number; text: string }>;
};
const known = new Set<string>([
  ...Object.values(stzbStore.articles ?? {}).map((a) => a.url).filter(Boolean),
  ...Object.values(dsStore.articles ?? {}).map((a) => a.url).filter(Boolean),
]);

function saveAll(): void {
  stzbStore.generatedAt = new Date().toISOString();
  writeFileSync(ARTICLES_PATH, JSON.stringify(stzbStore, null, 0));
  dsStore.generatedAt = new Date().toISOString();
  writeFileSync(DS_PATH, JSON.stringify(dsStore, null, 0));
}

/** 抓一篇并入库（自动判源） */
async function ingest(rawUrl: string, catHint?: string): Promise<boolean> {
  // 尾部斜杠会让 m.ds.163.com 直接 404（实测），统一去掉
  const url = rawUrl.replace(/\/+$/, '');
  const mobile = isDs(url);
  const r = await get(url, mobile);
  if (!r || r.status !== 200) return false;
  const body = mobile ? bodyOfDs(r.text) : bodyOfStzb(r.text);
  // 广告模板 / 未解析干净的 __NUXT__ 残片，宁可不入也不能污染语料
  const dirty = PROMO_RE.test(body) || /"mimeType"|"longText"|\\u003Cp/.test(body);
  if (process.env.FETCH_DEBUG) {
    console.log(`    [dbg] ${url} status=${r.status} html=${r.text.length} body=${body.length} dirty=${dirty} head=${JSON.stringify(body.slice(0, 60))}`);
  }
  /**
   * 大神短帖（/feed/ 或一句话战报）常只有 100~300 字，但里面可能就是
   * 「大营:太史慈—先驱+疾击」这种可直接抽 lineup 的配置，按 400 字一刀切会全丢。
   * ⇒ 大神放宽到 120 字，但必须有率土/战法/阵容类关键词，挡掉导航和纯水帖。
   */
  const minLen = mobile ? 120 : 400;
  const gameSignal = /率土|战法|大营|中军|前锋|武将|阵容|队伍|兵种|加点|攻略|体系|开荒/.test(body);
  if (dirty || body.length < minLen || (mobile && body.length < 400 && !gameSignal)) return false;
  const title = titleOf(r.text);
  if (mobile) {
    // 大神有两种路径：/article/<id> 和 /feed/<id>（战报/圈子短帖），都要能取到稳定 id
    const id = /(?:article|feed)\/([0-9a-f]+)/i.exec(url)?.[1] ?? String(Date.now());
    dsStore.articles[id] = { status: 'ok', id, url, title, chars: body.length, text: body };
  } else {
    const id = (/(\d+_\d+)\.html$/.exec(url)?.[1] ?? url).replace(/[^\w]/g, '_');
    const d = /\/(\d{4})\/(\d{2})\/(\d{2})\//.exec(url);
    stzbStore.articles[id] = {
      status: 'ok',
      title,
      category: catHint ?? '攻略',
      source: 'stzb',
      url,
      date: d ? `${d[1]}-${d[2]}-${d[3]}` : undefined,
      chars: body.length,
      text: body,
    };
  }
  return true;
}

(async () => {
  // ① 显式 URL（单个或文件）
  if (SINGLE || URLS_FILE) {
    const urls = SINGLE
      ? [SINGLE]
      : readFileSync(URLS_FILE!, 'utf8')
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean);
    const fresh = urls.filter((u) => FORCE || !known.has(u));
    console.log(`待抓 ${fresh.length} / ${urls.length} 篇（${FORCE ? '强制重抓' : '其余已入库'}）`);
    let ok = 0;
    let fail = 0;
    for (const u of fresh.slice(0, LIMIT)) {
      if (await ingest(u)) {
        ok += 1;
        console.log(`  ✓ ${u}`);
      } else {
        fail += 1;
        console.log(`  ✗ ${u}（404 / 无正文）`);
      }
      await new Promise((r) => setTimeout(r, 200));
    }
    saveAll();
    console.log(
      `\n完成：入库 ${ok} 篇，失败 ${fail} 篇；官网 ${Object.keys(stzbStore.articles).length} + 大神 ${Object.keys(dsStore.articles).length}`,
    );
    console.log('  下一步：npm run kb:build 重建卡片');
    return;
  }

  // ② 官网列表页扫描
  const cats = ONLY_CAT ? [ONLY_CAT] : CATS;
  const todo: string[] = [];
  for (const cat of cats) {
    const links: string[] = [];
    for (let page = 1; page <= PAGES; page++) {
      const u = page === 1 ? `https://stzb.163.com/strategy/${cat}/` : `https://stzb.163.com/strategy/${cat}/index_${page}.html`;
      const r = await get(u);
      if (!r || r.status !== 200) break;
      const got = extractStzbLinks(r.text);
      if (!got.length) break;
      links.push(...got);
      await new Promise((x) => setTimeout(x, 180));
    }
    console.log(`  ${cat}：${PAGES} 页 → ${new Set(links).size} 条链接`);
    todo.push(...new Set(links));
  }
  const fresh = [...new Set(todo)].filter((u) => !known.has(u));
  console.log(`\n待抓 ${fresh.length} 篇（已入库 ${known.size} 篇）`);
  if (LIST_ONLY) {
    for (const u of fresh.slice(0, LIMIT)) console.log(`  · ${u}`);
    return;
  }

  let added = 0;
  let skipped = 0;
  const CONC = 6;
  const queue = [...fresh.slice(0, LIMIT)];
  const worker = async (): Promise<void> => {
    for (;;) {
      const u = queue.shift();
      if (!u) return;
      if (await ingest(u)) {
        added += 1;
        if (added % 20 === 0) console.log(`  … 已入库 ${added} 篇（跳过 ${skipped}）`);
      } else {
        skipped += 1;
      }
      await new Promise((r) => setTimeout(r, 120));
    }
  };
  await Promise.all(Array.from({ length: CONC }, () => worker()));
  saveAll();
  console.log(`\n✓ 新增 ${added} 篇，跳过 ${skipped} 篇（多为已下架的 404）`);
  console.log(`  官网 ${Object.keys(stzbStore.articles).length} 篇 + 大神 ${Object.keys(dsStore.articles).length} 篇`);
  console.log('  下一步：npm run kb:build → npm run audit:kb 看覆盖度');
})();
