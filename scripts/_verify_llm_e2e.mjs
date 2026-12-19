/**
 * 临时端到端探针：确认 **LLM 环节在页面上真的跑了**（本机免密钥通道）
 * ---------------------------------------------------------------------------
 * 与 `verify_agent_page.mjs` 的区别：那个只保证「出方案卡」，
 * 这个专门盯 `🧠 LLM 环节` 那行 —— 必须出现「本地模型」+「LLM 理解/思路」。
 *
 * 跑法：node scripts/_verify_llm_e2e.mjs http://127.0.0.1:5173/agent.html
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL_ = process.argv[2] ?? 'http://127.0.0.1:5173/agent.html';
const QUERY = process.argv[3] ?? '带关羽的续航队';
const PORT = 9334;
const PROFILE = 'C:\\Users\\Administrator\\WorkBuddy\\2026-07-30-20-07-34\\_chrome_cdp_llm';

fs.rmSync(PROFILE, { recursive: true, force: true });

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
  '--no-proxy-server',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${PROFILE}`,
  '--window-size=1200,900',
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

const wsUrl = await getWsUrl();
const ws = new WebSocket(wsUrl);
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
await sleep(4000);

const evalJs = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId);
  return r.result?.value;
};

console.log('需求：', QUERY);
await evalJs(`(() => {
  const q = document.getElementById('ag-q');
  q.value = ${JSON.stringify(QUERY)};
  q.dispatchEvent(new Event('input', { bubbles: true }));
  document.getElementById('ag-run').click();
  return 'clicked';
})()`);

// 本地 8B 纯 CPU：LLM 环节可能要 30~60s，引擎再跑几秒 → 给足 150s
const t0 = Date.now();
let snap = null;
for (let i = 0; i < 150; i += 1) {
  await sleep(1000);
  snap = await evalJs(`(() => ({
    cards: document.querySelectorAll('.ag-card').length,
    hint: (document.querySelector('.ag-team-hint')?.innerText || '').replace(/\\s+/g, ' ').trim(),
    progress: (document.querySelector('.ag-progress')?.innerText || '').replace(/\\s+/g, ' ').trim(),
  }))()`);
  if (snap && snap.cards > 0) break;
}
const ms = Date.now() - t0;

console.log('耗时：', (ms / 1000).toFixed(1), 's');
console.log('卡片数：', snap?.cards);
console.log('LLM 行：', snap?.hint);
if (consoleErrors.length) console.log('console 错误：', consoleErrors.slice(0, 3));

const hint = snap?.hint ?? '';
const checks = [
  ['出方案卡', (snap?.cards ?? 0) > 0],
  ['LLM 环节真的跑了（出现「本地模型」）', /本地模型/.test(hint)],
  ['LLM 产出了理解或思路', /LLM 理解|思路|丢弃/.test(hint)],
  ['没有降级到「没配模型」', !/没配模型/.test(hint)],
  ['无 console 错误', consoleErrors.length === 0],
];
let bad = 0;
for (const [name, ok] of checks) {
  console.log(`  ${ok ? '✅' : '❌'} ${name}`);
  if (!ok) bad += 1;
}

chrome.kill();
ws.close();
process.exit(bad ? 1 : 0);
