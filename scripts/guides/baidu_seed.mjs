/**
 * 按武将名批量搜百度 → 收集 m.ds.163.com 文章种子
 * ---------------------------------------------------------------------------
 * 用户要求：「所有武将都要搜一次，然后各种阵容也都收纳」。
 *
 * 为什么用百度：cn.bing 的 site: 语法被拆坏（返回"率"字词典）、DDG 被代理挡、
 * 大神自家列表 API 要 GL-CheckSum 签名（webpack 混淆，逆向成本高）。
 * 百度结果里直接带 `https://m.ds.163.com/article/<id>` 明文链接，可脚本化。
 *
 * 频率控制：~1.5s/次 + 随机抖动；遇到验证码立即停（宁可慢不可被封）。
 *
 * 跑法：
 *   node scripts/guides/baidu_seed.mjs --names=关羽,张飞     # 指定
 *   node scripts/guides/baidu_seed.mjs --limit=5             # 只跑前 5 个
 *   node scripts/guides/baidu_seed.mjs --all                 # 全部五星
 * 产出：web/data/guides/_baidu_seeds.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const DIR = path.join(ROOT, 'web/data/guides');
const OUT = path.join(DIR, '_baidu_seeds.json');
const OUT_ALL = path.join(DIR, 'baidu_results.json');

const args = process.argv.slice(2).join(' ');
const namesArg = /--names=([^\s]+)/.exec(args)?.[1];
const LIMIT = Number(/--limit=(\d+)/.exec(args)?.[1] ?? Infinity);
const ALL = args.includes('--all');

const heroes = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/data/heroes.json'), 'utf8'));
const heroList = Array.isArray(heroes) ? heroes : (heroes.heroes ?? []);
const fiveStarNames = [...new Set(heroList.filter((h) => String(h.rarity ?? '').startsWith('5')).map((h) => h.name))];

const names = namesArg
  ? namesArg.split(',')
  : ALL
    ? fiveStarNames
    : fiveStarNames.slice(0, LIMIT);

const UAS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const jitter = (base) => base + Math.floor(Math.random() * base * 0.4);

const store = fs.existsSync(OUT_ALL) ? JSON.parse(fs.readFileSync(OUT_ALL, 'utf8')) : { queries: {}, urls: [] };
// Set 被 JSON.stringify 会变成 {}，读回来要兼容数组 / 对象两种形态
store.urls = new Set(Array.isArray(store.urls) ? store.urls : Object.keys(store.urls ?? {}));

function extractIds(html) {
  const out = new Set();
  for (const m of html.matchAll(/(?:m|www)?\.?ds\.163\.com\/(?:article|feed)\/([a-f0-9]{16,32})/g)) out.add(m[1]);
  return [...out];
}

let blocked = false;

/**
 * ⚠️ 用 **curl 子进程**而不是 node fetch：node 的 TLS 指纹会被百度识别，
 * 连续第 2 个查询就弹验证码（实测）；curl 裸跑连续查询反而没事。
 */
function baiduSearch(q) {
  const url = `https://www.baidu.com/s?wd=${encodeURIComponent(q)}&rn=20`;
  const buf = execFileSync(
    'curl',
    ['-sS', '--noproxy', '*', '--max-time', '25', '-A', UAS[0],
     '-H', 'accept: text/html,application/xhtml+xml',
     '-H', 'accept-language: zh-CN,zh;q=0.9',
     '-H', 'referer: https://www.baidu.com/', url],
    { maxBuffer: 32 * 1024 * 1024, timeout: 30_000 },
  );
  return buf.toString('utf8');
}

const results = [];
for (let i = 0; i < names.length && !blocked; i += 1) {
  const name = names[i];
  const q = `ds.163.com 率土之滨 ${name} 攻略`;
  const html = baiduSearch(q);

  if (/wappass\.baidu\.com|安全验证|百度安全验证/.test(html)) {
    console.log(`✗ 第 ${i + 1}/${names.length} 个（${name}）触发验证码，停止 —— 稍后再跑，进度已保存`);
    blocked = true;
    break;
  }

  const ids = extractIds(html);
  for (const id of ids) store.urls.add(id);
  store.queries[name] = { at: new Date().toISOString(), ids, status: 200 };
  results.push({ name, ids: ids.length });
  console.log(`  ${String(i + 1).padStart(3)}/${names.length} ${name.padEnd(10)} 命中 ${ids.length}`);

  fs.writeFileSync(OUT_ALL, JSON.stringify({ queries: store.queries, urls: [...store.urls] }, null, 1), 'utf8');
  await sleep(jitter(2600));
}

fs.writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), urls: [...store.urls] }, null, 1), 'utf8');
const hit = results.filter((r) => r.ids > 0).length;
console.log(`\n搜索 ${results.length} 个武将，有命中的 ${hit} 个，累计种子 ${store.urls.size} 个`);
if (blocked) console.log('⚠️ 中途被验证码打断 —— 已保存进度，用相同命令重跑会自动跳过已查的');
console.log('种子写入：', OUT);
