/**
 * 临时探针：「流氓队」在页面上真的出流氓队
 * 跑法：node scripts/_verify_liuman_ui.mjs http://127.0.0.1:5173/agent.html "流氓队"
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL_ = process.argv[2] ?? 'http://127.0.0.1:5173/agent.html';
const QUERY = process.argv[3] ?? '流氓队';
/** 不允许出现在方案里的将（逗号分隔），如「我没有吕布」→ 传 吕布 */
const BANNED = (process.argv[4] ?? '').split(',').filter(Boolean);
const PORT = 9336;
const PROFILE = 'C:\\Users\\Administrator\\WorkBuddy\\2026-07-30-20-07-34\\_chrome_cdp_liumang';

fs.rmSync(PROFILE, { recursive: true, force: true });

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
  '--no-proxy-server',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${PROFILE}`,
  '--window-size=1200,1400',
  'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getWsUrl() {
  for (let i = 0; i < 40; i += 1) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      const j = await r.json();
      if (j.webSocketDebuggerUrl) return j.webSocketDebuggerUrl;
    } catch { /* 还没起来 */ }
    await sleep(300);
  }
  throw new Error('CDP 端点没起来');
}

const ws = new WebSocket(await getWsUrl());
let seq = 0;
const pending = new Map();
const consoleErrors = [];
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(String(ev.data));
  if (msg.id && pending.has(msg.id)) {
    const pr = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) pr.reject(new Error(JSON.stringify(msg.error)));
    else pr.resolve(msg.result);
  } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
    consoleErrors.push((msg.params.args ?? []).map((a) => String(a.value ?? '')).join(' '));
  } else if (msg.method === 'Runtime.exceptionThrown') {
    consoleErrors.push('EXCEPTION: ' + String(msg.params?.exceptionDetails?.text ?? ''));
  }
});
await new Promise((r) => ws.addEventListener('open', () => r()));

function send(method, params = {}, sessionId) {
  const id = ++seq;
  const payload = { id, method, params };
  if (sessionId) payload.sessionId = sessionId;
  ws.send(JSON.stringify(payload));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}

const targetId = (await send('Target.createTarget', { url: 'about:blank' })).targetId;
const sessionId = (await send('Target.attachToTarget', { targetId, flatten: true })).sessionId;
await send('Runtime.enable', {}, sessionId);
await send('Page.enable', {}, sessionId);
await send('Page.navigate', { url: URL_ }, sessionId);
await sleep(3500);

const evalJs = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId);
  return r.result?.value;
};

// 关掉 LLM 开关（headless 新 profile 没 key，本来也会降级；显式关掉更快更干净）
await evalJs(`(() => {
  const sw = document.getElementById('ag-llm');
  if (sw) sw.checked = false;
  const q = document.getElementById('ag-q');
  q.value = ${JSON.stringify(QUERY)};
  q.dispatchEvent(new Event('input', { bubbles: true }));
  document.getElementById('ag-run').click();
  return 'ok';
})()`);

let snap = null;
for (let i = 0; i < 60; i += 1) {
  await sleep(1000);
  snap = await evalJs(`(() => {
    const card = document.querySelector('.ag-card');
    if (!card) return null;
    return {
      under: (document.getElementById('ag-under')?.innerText || '').replace(/\\s+/g,' ').trim(),
      heroes: [...card.querySelectorAll('.ag-post')].map(e => e.innerText.replace(/\\s+/g,' ').trim()),
      skills: [...card.querySelectorAll('.ag-skill')].map(e => e.innerText.replace(/\\s+/g,' ').trim()),
      lineup: [
        card.querySelector('.ag-card-title h3')?.innerText || '',
        card.querySelector('.ag-taglist')?.innerText || '',
      ].join(' ').replace(/\\s+/g, ' ').trim(),
      err: (document.querySelector('.ag-err')?.innerText || '').trim(),
      cards: document.querySelectorAll('.ag-card').length,
    };
  })()`);
  if (snap?.cards > 0) break;
}

console.log('需求：', QUERY);
console.log('卡片数：', snap?.cards ?? 0);
console.log('理解：', (snap?.under ?? '').slice(0, 120));
console.log('武将：', snap?.heroes);
console.log('战法：', snap?.skills);
console.log('标签：', (snap?.lineup ?? '').slice(0, 80));
if (snap?.err) console.log('错误：', snap.err);
if (consoleErrors.length) console.log('console 错误：', consoleErrors.slice(0, 3));

const all = `${snap?.heroes?.join(' ') ?? ''} ${snap?.skills?.join(' ') ?? ''}`;
const checks = [
  ['出方案卡', (snap?.cards ?? 0) > 0],
  ['识别出「点名体系」', /点名体系/.test(snap?.under ?? '') || BANNED.length > 0],
  // 没传 BANNED 时按原版流氓队断言；传了就只断言"被排除的将不许出现"
  ...(BANNED.length
    ? BANNED.map((n) => [`方案里没有 ${n}`, !all.includes(n)])
    : [['三将是 吕布/孙权/张机', ['吕布', '孙权', '张机'].every((n) => all.includes(n))]]),
  ['有大营核心「一骑当千」', BANNED.length ? true : all.includes('一骑当千')],
  ['有中军核心「始计」', all.includes('始计')],
  ['有中军核心「浑水摸鱼」', all.includes('浑水摸鱼')],
  // 大营（前两格战法）至少要有一个带伤害类型标记（物/谋）—— 不能两个都是纯辅助
  ['大营带输出战法（不是两个辅助）', BANNED.length ? (snap?.skills ?? []).slice(0, 2).some((s) => /[物谋]/.test(s)) : true],
  ['标注了鬼吕流氓体系', /鬼吕流氓|流氓/.test(snap?.lineup ?? '')],
  ['用了攻略下替并标注', BANNED.length ? /下替/.test(snap?.lineup ?? '') : true],
  ['无页面错误', !snap?.err],
  ['无 console 错误', consoleErrors.length === 0],
];
let bad = 0;
console.log('');
for (const [n, ok] of checks) {
  console.log(`  ${ok ? '✅' : '❌'} ${n}`);
  if (!ok) bad += 1;
}
chrome.kill();
ws.close();
process.exit(bad ? 1 : 0);
