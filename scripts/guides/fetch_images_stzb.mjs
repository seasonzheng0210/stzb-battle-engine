/**
 * 抓官网文章（stzb.163.com）配图（`node scripts/guides/fetch_images_stzb.mjs <url...>`）
 * ---------------------------------------------------------------------------
 * 大神文章走 `fetch_images.mjs`（__NUXT__）；官网老文章是普通 HTML，
 * 正文图在 `nie.res.netease.com/r/pic/...`，站点图标/二维码要滤掉。
 */
import { mkdirSync, writeFileSync } from 'node:fs';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const OUT_ROOT = 'web/data/guides/evidence';

const urls = process.argv.slice(2);
if (!urls.length) {
  console.log('用法: node scripts/guides/fetch_images_stzb.mjs <url...>');
  process.exit(1);
}

for (const url of urls) {
  const id = (/(\d+_\d+)\.html/.exec(url) ?? [])[1] ?? url.replace(/\W+/g, '_').slice(-24);
  let html;
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(25_000) });
    if (!r.ok) {
      console.log(`✗ ${id} → ${r.status}`);
      continue;
    }
    html = await r.text();
  } catch (e) {
    console.log(`✗ ${id} → ${e.message}`);
    continue;
  }

  // 只取正文区域，避免站点 chrome（logo/二维码/分享图）
  const artStart = html.search(/class=["']artText["']/);
  const body = artStart > 0 ? html.slice(artStart) : html;

  const imgs = [];
  for (const m of body.matchAll(/<img[^>]+>/gi)) {
    const src = /(?:data-src|src)\s*=\s*["']([^"']+)["']/i.exec(m[0])?.[1] ?? '';
    if (!/^https?:\/\//.test(src)) continue;
    if (/logo|qrcode|share\d|icon|avatar/i.test(src)) continue;
    if (!imgs.includes(src)) imgs.push(src);
  }

  console.log(`\n=== ${id} → ${imgs.length} 张图`);
  if (!imgs.length) continue;

  const dir = `${OUT_ROOT}/${id}`;
  mkdirSync(dir, { recursive: true });
  const saved = [];
  for (let i = 0; i < imgs.length; i++) {
    try {
      const resp = await fetch(imgs[i], { headers: { 'user-agent': UA, referer: url }, signal: AbortSignal.timeout(25_000) });
      if (!resp.ok) continue;
      const buf = Buffer.from(await resp.arrayBuffer());
      if (buf.length < 20_000) continue;
      const ext = /\.(png|webp|gif)/i.exec(imgs[i])?.[1]?.toLowerCase() ?? 'jpg';
      const file = `${dir}/${String(i).padStart(2, '0')}.${ext}`;
      writeFileSync(file, buf);
      saved.push({ i, file, url: imgs[i], kb: Math.round(buf.length / 1024) });
      console.log(`   ✓ [${i}] ${(buf.length / 1024).toFixed(0)}KB`);
    } catch {
      /* skip */
    }
  }
  writeFileSync(`${dir}/manifest.json`, JSON.stringify({ id, source: url, images: saved }, null, 2), 'utf8');
}
