/**
 * 抓大神文章里的配图（`node scripts/guides/fetch_images.mjs <articleId...>`）
 * ---------------------------------------------------------------------------
 * 用户 2026-11-30：「其他攻略呢，找不到战法的也要从图中去找啊」。
 *
 * 事实：`ds_mobile.mjs` 抓正文时把 HTML 标签全剥了，于是 `body.longText` 里的
 *   `<img src="...">`（**部队阵容截图 —— 真正的配置就在这里**）全被丢掉。
 *   正文常写「孙权带一个形兵一个回复战法」这种类别话，只有配图是实证。
 *
 * 本脚本只做一件事：把文章的图片 URL 全部抽出来、下载到本地、输出清单。
 * 识别战法靠人（或视觉模型），脚本不猜。
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';

const UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1';

const OUT_ROOT = 'web/data/guides/evidence';

async function getLongTextHtml(id) {
  const url = `https://m.ds.163.com/article/${id}`;
  const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'text/html' }, signal: AbortSignal.timeout(25_000) });
  if (!r.ok) return { ok: false, status: r.status, url };
  const html = await r.text();
  const start = html.indexOf('window.__NUXT__=');
  if (start < 0) return { ok: false, status: 'no_nuxt', url };
  const tail = html.slice(start + 'window.__NUXT__='.length);
  const end = tail.indexOf('</script>');
  const expr = tail.slice(0, end > 0 ? end : tail.length).trim().replace(/;$/, '');

  let data;
  try {
    const ctx = vm.createContext(Object.create(null));
    data = vm.runInContext(`(${expr})`, ctx, { timeout: 3000 });
  } catch (e) {
    return { ok: false, status: 'nuxt_eval_failed', error: String(e.message), url };
  }

  let best = null;
  const seen = new Set();
  const walk = (node) => {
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
    /* 老文章直接是 HTML */
  }
  raw = raw.replace(/\\u003C/g, '<').replace(/\\u003E/g, '>').replace(/\\"/g, '"');
  return { ok: true, url, title, html: raw };
}

/** 从 HTML 里抽 img src（含 data-src 懒加载写法），过滤掉头像/表情等小图 */
function extractImages(html) {
  const urls = [];
  for (const m of html.matchAll(/<img[^>]+>/gi)) {
    const tag = m[0];
    const src =
      /(?:data-src|data-original|src)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1] ??
      '';
    if (!src) continue;
    if (!/^https?:\/\//.test(src)) continue;
    // 头像 / 表情 / 图标
    if (/\/(avatar|emoji|icon|head|face)/i.test(src)) continue;
    if (!urls.includes(src)) urls.push(src);
  }
  return urls;
}

function extOf(url, contentType) {
  const m = /\.(jpg|jpeg|png|webp|gif)(?:\?|$)/i.exec(url);
  if (m) return m[1].toLowerCase().replace('jpeg', 'jpg');
  if (contentType?.includes('png')) return 'png';
  if (contentType?.includes('webp')) return 'webp';
  return 'jpg';
}

const ids = process.argv.slice(2);
if (!ids.length) {
  console.log('用法: node scripts/guides/fetch_images.mjs <articleId...>');
  process.exit(1);
}

for (const id of ids) {
  const r = await getLongTextHtml(id);
  if (!r.ok) {
    console.log(`✗ ${id} → ${r.status} ${r.error ?? ''}`);
    continue;
  }
  const imgs = extractImages(r.html);
  console.log(`\n=== ${id} 「${r.title}」 → ${imgs.length} 张图`);
  if (!imgs.length) continue;

  const dir = `${OUT_ROOT}/${id}`;
  mkdirSync(dir, { recursive: true });
  const saved = [];
  for (let i = 0; i < imgs.length; i++) {
    const u = imgs[i];
    try {
      const resp = await fetch(u, { headers: { 'user-agent': UA, referer: r.url }, signal: AbortSignal.timeout(25_000) });
      if (!resp.ok) {
        console.log(`   ✗ [${i}] ${resp.status} ${u.slice(0, 90)}`);
        continue;
      }
      const buf = Buffer.from(await resp.arrayBuffer());
      if (buf.length < 20_000) {
        // 小图大概率是图标/分割线
        console.log(`   · [${i}] ${(buf.length / 1024).toFixed(0)}KB 跳过 ${u.slice(0, 80)}`);
        continue;
      }
      const file = `${dir}/${String(i).padStart(2, '0')}.${extOf(u, resp.headers.get('content-type') ?? '')}`;
      writeFileSync(file, buf);
      saved.push({ i, file, url: u, kb: Math.round(buf.length / 1024) });
      console.log(`   ✓ [${i}] ${(buf.length / 1024).toFixed(0)}KB → ${file}`);
    } catch (e) {
      console.log(`   ✗ [${i}] ${String(e.message).slice(0, 60)}`);
    }
  }
  writeFileSync(`${dir}/manifest.json`, JSON.stringify({ id, title: r.title, url: r.url, images: saved }, null, 2), 'utf8');
}
