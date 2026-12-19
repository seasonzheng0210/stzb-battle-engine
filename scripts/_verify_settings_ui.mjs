/**
 * 临时探针：验证 agent 页上的「设置大模型」入口真的可用
 * ---------------------------------------------------------------------------
 * 检查：
 *   ① 顶栏有 ⚙ 入口，未配模型时文案醒目
 *   ② 点开 → 设置弹窗出现，含「① 大模型接入」
 *   ③ 服务商预设下拉有选项；选 DeepSeek → 自动填地址 + 模型
 *   ④ 没填密钥就点「测试连接」→ 明确提示密钥没填（不发无意义请求）
 *   ⑤ 截图留证
 *
 * 跑法：node scripts/_verify_settings_ui.mjs http://127.0.0.1:5173/agent.html
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL_ = process.argv[2] ?? 'http://127.0.0.1:5173/agent.html';
const PORT = 9335;
const PROFILE = 'C:\\Users\\Administrator\\WorkBuddy\\2026-07-30-20-07-34\\_chrome_cdp_settings';
const SHOT_DIR = 'C:\\Users\\Administrator\\WorkBuddy\\2026-07-30-20-07-34\\stzb-battle-sim\\_ui_shots';

fs.rmSync(PROFILE, { recursive: true, force: true });
fs.mkdirSync(SHOT_DIR, { recursive: true });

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

// ① 顶栏入口
const gear = await evalJs(`(() => {
  const b = document.getElementById('ag-settings');
  return b ? { text: b.innerText.replace(/\\s+/g,' ').trim(), unset: b.classList.contains('unset'), title: b.title } : null;
})()`);
console.log('⚙ 入口：', gear);

// ② 点开设置
await evalJs(`document.getElementById('ag-settings').click(); 'ok'`);
await sleep(600);
const modal = await evalJs(`(() => {
  const m = document.getElementById('advisor-settings-modal');
  const g = m?.querySelector('.set-gh');
  return {
    open: !!m && m.classList.contains('on'),
    groups: [...(m?.querySelectorAll('.set-gh') || [])].map(e => e.innerText.trim()),
    firstGroup: g ? g.innerText.trim() : '',
    presetOptions: [...(m?.querySelectorAll('#adv-preset option') || [])].map(o => o.textContent.trim()),
    hasTestBtn: !!m?.querySelector('#adv-test'),
    baseVal: m?.querySelector('#adv-base')?.value ?? '',
    modelVal: m?.querySelector('#adv-model')?.value ?? '',
  };
})()`);
console.log('弹窗打开：', modal.open);
console.log('分组：', modal.groups);
console.log('预设项：', modal.presetOptions.length, '个 →', modal.presetOptions.slice(0, 4).join(' / '));
console.log('测试按钮：', modal.hasTestBtn);

// ③ 选预设 → 自动填地址+模型
const preset = await evalJs(`(() => {
  const sel = document.querySelector('#adv-preset');
  sel.value = 'qwen';
  sel.dispatchEvent(new Event('change', { bubbles: true }));
  return {
    base: document.querySelector('#adv-base').value,
    model: document.querySelector('#adv-model').value,
    selShown: sel.value,
  };
})()`);
console.log('选「通义千问」后：', preset);

// ④ 没填 key 点测试连接
await evalJs(`document.querySelector('#adv-test').click(); 'ok'`);
await sleep(500);
const testMsg = await evalJs(`(() => {
  const e = document.querySelector('#adv-test-result');
  return { text: e.innerText.trim(), cls: e.className };
})()`);
console.log('测试连接（无 key）：', testMsg);

// ⑤ 截图（先切回 deepseek 让画面更典型）
await evalJs(`(() => {
  const sel = document.querySelector('#adv-preset');
  sel.value = 'deepseek';
  sel.dispatchEvent(new Event('change', { bubbles: true }));
  document.querySelector('#adv-test').click();
  return 'ok';
})()`);
await sleep(700);
const shot = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
const shotPath = `${SHOT_DIR}\\settings_modal_2026-10-27.png`;
fs.writeFileSync(shotPath, Buffer.from(shot.data, 'base64'));
console.log('截图：', shotPath);

if (consoleErrors.length) console.log('console 错误：', consoleErrors.slice(0, 3));

const checks = [
  ['顶栏有 ⚙ 设置入口', !!gear],
  ['未配模型时文案醒目', gear?.unset === true && /未配模型/.test(gear?.text ?? '')],
  ['点击能打开设置弹窗', modal.open === true],
  ['① 是「大模型接入」', /大模型接入/.test(modal.firstGroup)],
  ['有服务商预设且 ≥6 项', modal.presetOptions.length >= 7],
  ['有「测试连接」按钮', modal.hasTestBtn === true],
  ['选预设自动填地址', preset.base === 'https://dashscope.aliyuncs.com/compatible-mode/v1'],
  ['选预设自动填模型', preset.model === 'qwen-plus'],
  ['没填 key 点测试有明确提示', /密钥/.test(testMsg.text) && testMsg.cls.includes('fail')],
  ['无 console 错误', consoleErrors.length === 0],
];

let bad = 0;
console.log('');
for (const [name, ok] of checks) {
  console.log(`  ${ok ? '✅' : '❌'} ${name}`);
  if (!ok) bad += 1;
}
chrome.kill();
ws.close();
process.exit(bad ? 1 : 0);
