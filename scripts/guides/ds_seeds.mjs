/**
 * 批量抓网易大神（m.ds.163.com）文章 —— 种子模式
 * ---------------------------------------------------------------------------
 * 种子来源：`docs/配将Agent-使用说明.md` 里引用的攻略 + WebSearch 命中的 URL。
 *
 * 为什么不用列表页：m 站的列表/搜索数据不在 `__NUXT__` 的可见节点里（实测
 * topic/list 与首页都没有 article 列表），所以走「种子 ID + 正文抓取」。
 * 新的种子靠 WebSearch（`site:ds.163.com 率土之滨 …`）拿 URL 后转成 ID。
 *
 * 跑法：node scripts/guides/ds_seeds.mjs
 * 产出：web/data/guides/ds_articles.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchArticle } from './ds_mobile.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(HERE, '../../web/data/guides');
const OUT = path.join(DIR, 'ds_articles.json');

/** 种子：URL 或裸 id 都行，脚本会归一成 id */
const SEEDS = [
  // 关羽（docs/配将Agent-使用说明.md 引用的三篇）
  'https://m.ds.163.com/article/5d56b294f7feba0c79b6f8e5',
  'https://m.ds.163.com/article/5c11c2bf8ec3326fc89bccdf',
  'https://ds.163.com/article/5b7d447d12b80d3ee7411dae/',
  // 流氓队（之前 WebSearch 命中的四篇）
  'https://ds.163.com/article/6249448ac3e1e500017336e5/',
  'https://m.ds.163.com/article/621847c17442470001df817b/',
  'https://ds.163.com/article/5e8ea105f7feba13d51e7043/',
  'https://m.ds.163.com/article/5fbfd2ef4ebd8e465dec4511',
  // 阵容盘点 / 白嫖队
  'https://ds.163.com/article/69731ed507a8752508e936e3/',
  'https://ds.163.com/article/66703fdd89db8b012a7a9458/',
  // 机制/调研类
  'https://ds.163.com/article/627a2a7c849ee20001845f4c/',
  'https://ds.163.com/article/6791e6aa036b4d2c8dec27e1/',
  'https://ds.163.com/article/6792475a3cc57a05140426dd/',
  'https://ds.163.com/feed/600a888873b05152af122756/',
  // 2026-10-27 第二轮 WebSearch 命中（开荒 / 武将点评 / 体系盘点）
  'https://ds.163.com/article/694806bb2cc4211af724feec/',
  'https://ds.163.com/article/69c23804a7ad6863b7d80bed/',
  'https://m.ds.163.com/article/69e63c6142d7e97707fd41e3/',
  'https://m.ds.163.com/article/67e7b20d4c206e5594013f65',
  'https://ds.163.com/article/666047102b010419ca675af5/',
  'https://m.ds.163.com/article/68abc4d3f0645116de229c3c/',
  'https://ds.163.com/article/67f3f0dc224014560a7d8302/',
  'https://ds.163.com/article/601a234966636f754e681f05/',
  'https://ds.163.com/article/6358c26dc5a325000169fbe2/',
  'https://m.ds.163.com/feed/6374c3cecd732300016b5bb1',
  'https://m.ds.163.com/feed/6301003885eece0001c07448/',
];

const idOf = (s) => {
  const m = /\/(?:article|feed)\/([a-f0-9]{16,32})/i.exec(s);
  return m ? m[1] : s;
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const store = fs.existsSync(OUT) ? (JSON.parse(fs.readFileSync(OUT, 'utf8')).articles ?? {}) : {};
const ids = [...new Set(SEEDS.map(idOf))];

let ok = 0;
let fail = 0;
for (const id of ids) {
  if (store[id]?.status === 'ok') {
    console.log(`= ${id} 已抓过`);
    continue;
  }
  const r = await fetchArticle(id);
  store[id] = r.ok
    ? { status: 'ok', id, url: r.url, title: r.title, chars: r.chars, text: r.text }
    : { status: r.status, id, url: r.url };
  if (r.ok) {
    ok += 1;
    console.log(`✓ ${id} 「${r.title.slice(0, 40)}」 ${r.chars} 字`);
  } else {
    fail += 1;
    console.log(`✗ ${id} → ${r.status}`);
  }
  await sleep(400);
}

fs.mkdirSync(DIR, { recursive: true });
fs.writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), articles: store }, null, 1), 'utf8');
const okList = Object.values(store).filter((a) => a.status === 'ok');
console.log(`\n成功 ${ok} 篇 / 失败 ${fail} 篇 | 库内共 ${okList.length} 篇，${okList.reduce((s, a) => s + (a.chars ?? 0), 0)} 字`);
console.log('写入：', OUT);
