/**
 * 知乎专栏正文抓取（CDP 真浏览器）
 * ---------------------------------------------------------------
 * 为什么必须走浏览器：zhuanlan.zhihu.com 直连 403 + `zh-zse-ck` cookie 校验，
 * 需要执行 JS 才能拿到通行 cookie。headless Chrome 真跑即可。
 *
 * 单篇：node scripts/guides/zhihu_fetch.mjs --id=60185207
 * 批量：node scripts/guides/zhihu_fetch.mjs --all
 */
import fs from 'node:fs';
import path from 'node:path';

const CDP = 'http://127.0.0.1:9222';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function firstPageWs() {
  const r = await fetch(`${CDP}/json/list`);
  const list = await r.json();
  const page = list.find(t => t.type === 'page');
  if (!page) throw new Error('no page target');
  return page.webSocketDebuggerUrl;
}

class Cdp {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); this.events = []; }
  static async connect() {
    const url = await firstPageWs();
    const ws = new WebSocket(url);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = e => rej(new Error('ws err')); });
    const c = new Cdp(ws);
    ws.onmessage = ev => {
      const msg = JSON.parse(ev.data);
      if (msg.id && c.pending.has(msg.id)) {
        const { resolve, reject } = c.pending.get(msg.id);
        c.pending.delete(msg.id);
        msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
      } else if (msg.method) {
        c.events.push(msg.method);
      }
    };
    return c;
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      setTimeout(() => { if (this.pending.has(id)) { this.pending.delete(id); reject(new Error('cdp timeout ' + method)); } }, 40_000);
    });
  }
  async evaluate(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('eval: ' + JSON.stringify(r.exceptionDetails).slice(0, 200));
    return r.result?.value;
  }
}

const EXTRACT = `(() => {
  const norm = s => (s || '').replace(/\\u00a0/g, ' ').trim();
  const el = document.querySelector('.Post-RichText') || document.querySelector('.RichText.ztext') || document.querySelector('article .RichText');
  const title = norm(document.querySelector('.Post-Title')?.innerText || document.querySelector('h1')?.innerText || document.title);
  if (!el) return JSON.stringify({ ok: false, title, reason: 'no_rich' });
  let text = el.innerText || '';
  text = text.split('\\n').map(l => l.trim()).filter(l => l && l !== '​').join('\\n');
  const time = norm(document.querySelector('.ContentItem-time')?.innerText || '');
  return JSON.stringify({ ok: true, title, time, chars: text.length, text });
})()`;

export async function grab(cdp, id) {
  const url = `https://zhuanlan.zhihu.com/p/${id}`;
  await cdp.send('Page.navigate', { url });
  const t0 = Date.now();
  let last = null;
  while (Date.now() - t0 < 35_000) {
    await sleep(900);
    try {
      const raw = await cdp.evaluate(EXTRACT);
      const v = JSON.parse(raw);
      last = v;
      // 阈值 120：有些「盘点」类文章正文只有几百字、主体是图（如四星战法盘点 259 字），
      // 卡 250 会把它误判成抓失败。
      if (v.ok && v.chars > 120) return { ...v, id, url };
      // 命中反爬提示页
      const body = await cdp.evaluate(`document.body.innerText.slice(0,120)`);
      if (/安全验证|验证码|异常|请升级客户端/.test(body || '')) {
        return { ok: false, id, url, reason: 'blocked', body: (body || '').slice(0, 120) };
      }
    } catch { /* 页面还在导航 */ }
  }
  return { ok: false, id, url, reason: 'timeout', last };
}

async function main() {
  const argv = process.argv.slice(2);
  const cdp = await Cdp.connect();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Network.enable');
  await cdp.send('Network.setUserAgentOverride', { userAgent: UA, acceptLanguage: 'zh-CN,zh;q=0.9' });

  const one = argv.find(a => a.startsWith('--id='));
  if (one) {
    const id = one.slice(5);
    // 只抓单篇（不落盘）：默认铺览前 600 字
    const r = await grab(cdp, id);
    const save = argv.includes('--save');
    if (!save) {
      console.log(JSON.stringify({ ...r, text: r.text ? r.text.slice(0, 600) : undefined }, null, 1));
      return;
    }
    // --save：补录进 zhihu_articles.json（清单里有就沿用 cat/tier，没有则按 --cat/--tier 传）
    const outFile = path.resolve('web/data/guides/zhihu_articles.json');
    const db = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : { items: [] };
    db.items = db.items.filter(x => x.id !== id);
    if (!r.ok) { console.log('FAIL', r.reason); return; }
    const listFile = path.resolve('scripts/guides/zhihu_list.json');
    const rawList = fs.existsSync(listFile) ? JSON.parse(fs.readFileSync(listFile, 'utf8')) : { items: [] };
    const list = (Array.isArray(rawList) ? rawList : rawList.items).find(x => x.id === id) ?? {};
    const arg = (k, d) => (argv.find(a => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
    db.items.push({
      id, url: r.url, title: r.title || list.title || '', time: r.time || '',
      cat: list.cat ?? arg('cat', 'skill'), tier: list.tier ?? arg('tier', 'P2'),
      era: (/(20\d{2})/.exec(r.time || '') ?? [])[1] ?? '2020',
      chars: r.chars, text: r.text, via: 'cdp-single',
    });
    db.failed = (db.failed || []).filter(f => f.id !== id);
    db.generatedAt = new Date().toISOString();
    fs.writeFileSync(outFile, JSON.stringify(db, null, 1));
    console.log(`SAVED ${id} ${r.chars}c "${r.title}" → 共 ${db.items.length} 篇`);
    return;
  }

  // 批量：读清单
  const listFile = path.resolve('scripts/guides/zhihu_list.json');
  const rawList = JSON.parse(fs.readFileSync(listFile, 'utf8'));
  const list = Array.isArray(rawList) ? rawList : rawList.items;
  const outFile = path.resolve('web/data/guides/zhihu_articles.json');
  const done = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : { generatedAt: null, items: [] };
  const have = new Set(done.items.map(x => x.id));

  const onlyCat = (argv.find(a => a.startsWith('--cat=')) || '').slice(6);
  const todo = list.filter(x => !have.has(x.id) && (!onlyCat || x.cat === onlyCat));
  console.log(`todo ${todo.length} / total ${list.length} (已有 ${have.size})`);

  let n = 0;
  for (const item of todo) {
    const r = await grab(cdp, item.id);
    n++;
    if (r.ok) {
      done.items.push({
        id: item.id, url: r.url, title: r.title || item.title, time: r.time || '',
        cat: item.cat, tier: item.tier, era: item.era,
        chars: r.chars, text: r.text,
      });
      console.log(`[${n}/${todo.length}] OK  ${r.chars}c  ${item.cat}  ${r.title}`);
    } else {
      console.log(`[${n}/${todo.length}] FAIL(${r.reason})  ${item.id} ${item.title}`);
      done.failed = done.failed || [];
      done.failed.push({ id: item.id, reason: r.reason, title: item.title });
    }
    if (n % 5 === 0) {
      done.generatedAt = new Date().toISOString();
      fs.writeFileSync(outFile, JSON.stringify(done, null, 1));
    }
    await sleep(1200 + Math.random() * 1000);
  }
  done.generatedAt = new Date().toISOString();
  fs.writeFileSync(outFile, JSON.stringify(done, null, 1));
  console.log(`DONE ok=${done.items.length} fail=${(done.failed || []).length} -> ${outFile}`);
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1].endsWith('zhihu_fetch.mjs')) {
  main().catch(e => { console.error('ERR', e.message); process.exit(1); });
}
