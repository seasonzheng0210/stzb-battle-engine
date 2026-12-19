/**
 * 下载「缺口队伍原文文章」的配图（OCR 识图补养成字段 · 第 1 步）
 * ---------------------------------------------------------------------------
 * 口径：
 *   · 文章集合 = recipes.json 里**有养成缺口**的队伍 → guideIds → guide_images.json 的正文配图
 *   · 每篇**封顶 12 张**（配置截图一般在阵容段落附近，先到先得）
 *   · 落 `web/data/guides/evidence/<articleId>/NN.<ext>` + `manifest.json`
 *   · 断点续抓：目录里已有的编号文件直接跳过
 *   · <15KB 的响应大概率是图标/占位图，跳过不占名额
 *
 * 用法：`node scripts/guides/fetch_gear_images.mjs [--cap=12] [--limit=0]`
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1';
const ROOT = 'web/data/guides/evidence';

const argv = process.argv.slice(2);
const arg = (k, d) => {
  const hit = argv.find((a) => a.startsWith(`--${k}=`));
  return hit ? hit.split('=')[1] : d;
};
const CAP = Number(arg('cap', '12')) || 12;
const LIMIT = Number(arg('limit', '0')) || 0;

const dsId = (u) => /article\/([0-9a-f]{24})/.exec(String(u))?.[1] ?? null;

/* ---------- 文章集合：缺口队伍的原文 ---------- */
const recipes = JSON.parse(readFileSync('web/data/teams/recipes.json', 'utf8'));
const guides = recipes.guides ?? {};
const gap = JSON.parse(readFileSync('web/data/teams/gear_gap.json', 'utf8'));
const gapNone = new Map(); // recipe id -> 缺口格数（how=none 才是文本真没有的）
for (const row of gap.rows) gapNone.set(row.id, row.gaps.filter((g) => g.how === 'none').length);

const gi = JSON.parse(readFileSync('web/data/guides/guide_images.json', 'utf8'));
const imgByDs = new Map();
for (const v of Object.values(gi.items)) {
  const k = dsId(v.url);
  if (k && Array.isArray(v.images) && v.images.length) imgByDs.set(k, v);
}

const jobs = new Map(); // dsId -> { id, title, urls: [] }
for (const rec of recipes.recipes) {
  if ((gapNone.get(rec.id) ?? 0) <= 0) continue; // 没缺口的队伍不需要识图
  for (const gid of rec.guideIds ?? []) {
    const g = guides[gid];
    if (!g?.url) continue;
    const it = imgByDs.get(dsId(g.url));
    if (!it) continue;
    const cur = jobs.get(it.id) ?? { id: it.id, title: it.title, urls: [] };
    for (const u of it.images) if (!cur.urls.includes(u)) cur.urls.push(u);
    jobs.set(it.id, cur);
  }
}
let list = [...jobs.values()].map((j) => ({ ...j, urls: j.urls.slice(0, CAP) }));
if (LIMIT > 0) list = list.slice(0, LIMIT);
const totalImgs = list.reduce((s, j) => s + j.urls.length, 0);
console.log(`文章 ${list.length} 篇 / 图片 ${totalImgs} 张（每篇≤${CAP}）`);

/* ---------- 下载 ---------- */
const extOf = (ct, u) => {
  const m = /\.(jpe?g|png|webp|gif)(\?|$)/i.exec(u);
  if (m) return m[1].toLowerCase().replace('jpeg', 'jpg');
  if (/png/i.test(ct)) return 'png';
  if (/webp/i.test(ct)) return 'webp';
  return 'jpg';
};

let done = 0,
  skip = 0,
  fail = 0,
  t0 = Date.now();
const failUrls = [];

async function fetchOne(url) {
  const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'image/*' }, signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length < 15 * 1024) return { tooSmall: true };
  return { buf, ct: r.headers.get('content-type') ?? '' };
}

async function worker(queue) {
  for (;;) {
    const job = queue.shift();
    if (!job) return;
    const { art, idx, url } = job;
    const dir = path.join(ROOT, art.id);
    mkdirSync(dir, { recursive: true });
    // 断点续抓：先扫目录里已有的编号
    const name = String(idx).padStart(2, '0');
    const exist = existsSync(dir) ? existsSync(path.join(dir, `.${name}.done`)) : false;
    if (exist) {
      skip++;
      continue;
    }
    try {
      const res = await fetchOne(url);
      if (res.tooSmall) {
        writeFileSync(path.join(dir, `.${name}.skip`), 'small');
        skip++;
      } else {
        const f = path.join(dir, `${name}.${extOf(res.ct, url)}`);
        writeFileSync(f, res.buf);
        writeFileSync(path.join(dir, `.${name}.done`), String(res.buf.length));
        skip = skip; // noop
        done++;
      }
    } catch (e) {
      fail++;
      failUrls.push(`${url} :: ${e.message}`);
      writeFileSync(path.join(dir, `.${name}.fail`), String(e.message));
    }
    const all = done + skip + fail;
    if (all % 50 === 0) {
      const dt = ((Date.now() - t0) / 1000).toFixed(0);
      console.log(`进度 ${all}/${totalImgs}  ok=${done} skip=${skip} fail=${fail}  ${dt}s`);
    }
  }
}

const queue = [];
for (const art of list) for (let i = 0; i < art.urls.length; i++) queue.push({ art, idx: i, url: art.urls[i] });
const N = 8;
await Promise.all(Array.from({ length: N }, () => worker(queue)));

/* ---------- manifest ---------- */
for (const art of list) {
  const dir = path.join(ROOT, art.id);
  if (!existsSync(dir)) continue;
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => /^\d+\./.test(f)) : [];
  if (!files.length) continue;
  const images = files.map((f) => {
    const i = parseInt(f, 10);
    return {
      i,
      file: path.join(ROOT, art.id, f).replace(/\\/g, '/'),
      url: art.urls[i] ?? '',
      kb: Math.round(statSync(path.join(dir, f)) / 1024),
    };
  });
  writeFileSync(
    path.join(dir, 'manifest.json'),
    JSON.stringify({ id: art.id, title: art.title, images, fetchedAt: new Date().toISOString() }, null, 1),
  );
}
console.log(`完成 ok=${done} skip=${skip} fail=${fail}  耗时 ${((Date.now() - t0) / 1000).toFixed(0)}s`);
if (failUrls.length) {
  writeFileSync('_gear_img_fail.txt', failUrls.join('\n'));
  console.log(`失败清单 → _gear_img_fail.txt（前 5 条：${failUrls.slice(0, 5).join(' | ')}）`);
}
