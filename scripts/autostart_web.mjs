/**
 * 开机自启：把配将服务（Vite dev server）拉起来
 * ---------------------------------------------------------------------------
 * 场景：机器重启 / 睡眠唤醒后，`http://127.0.0.1:5173` 要能直接打开。
 *
 * 做三件事：
 *   ① **探测 5173** —— 已经在跑就什么都不做（幂等，保活任务每次调它都安全）
 *   ② 没跑 → 用 node 直接拉 `node_modules/vite/bin/vite.js`（不经过 npm，
 *      少一层 cmd.exe，也不受 npm 配置影响）
 *   ③ 等它 ready，把结果写进 `.autostart.log`
 *
 * 为什么不用 `npm run web`：npm 在 Windows 上要多起一个 cmd 进程，
 * 而且 `npm.cmd` 的输出重定向容易把 detached 子进程挂住。
 *
 * 跑法：node scripts/autostart_web.mjs
 * 强制重启：node scripts/autostart_web.mjs --restart
 */
import { spawn } from 'node:child_process';
import { existsSync, openSync, closeSync, readFileSync, writeFileSync, appendFileSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '..');
const VITE_BIN = path.join(REPO, 'node_modules', 'vite', 'bin', 'vite.js');
const LOG = path.join(REPO, '.autostart.log');
const PID_FILE = path.join(REPO, '.autostart.pid');
const PORT = 5173;
const URL_ = `http://127.0.0.1:${PORT}/`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  try {
    appendFileSync(LOG, line + '\n', 'utf8');
  } catch {
    /* 日志写不进去也不能影响启动 */
  }
  console.log(line);
}

async function alive(timeoutMs = 1200) {
  try {
    const r = await fetch(URL_, { signal: AbortSignal.timeout(timeoutMs) });
    return r.ok || r.status < 500;
  } catch {
    return false;
  }
}

if (!existsSync(VITE_BIN)) {
  log(`x vite not found: ${VITE_BIN} (run npm install first)`);
  process.exit(1);
}

const force = process.argv.includes('--restart');

if (!force && (await alive())) {
  log(`= already running, skip: ${URL_}`);
  process.exit(0);
}

if (force) {
  // 只杀我们自己记过 pid 的那个，不误伤别的 node
  try {
    const pid = Number(readFileSync(PID_FILE, 'utf8').trim());
    if (pid) process.kill(pid);
    log(`- stopped old pid=${pid}`);
  } catch {
    /* 没有 pid 文件或进程已退出 */
  }
  await sleep(800);
}

log(`- starting vite (cwd=${REPO})`);
const out = openSync(LOG, 'a');
const child = spawn(process.execPath, [VITE_BIN, '--port', String(PORT), '--strictPort'], {
  cwd: REPO,
  detached: true,
  windowsHide: true,
  stdio: ['ignore', out, out],
  // 关掉 ANSI 颜色码：否则日志里全是 `[32m` 这类转义序列，读起来很脏
  env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' },
});
child.unref();
// ⚠️ spawn 之后**本进程必须关掉自己那份句柄**：不关的话，Task Scheduler 收回任务时
//    会连带把带句柄的 node 一起异常终止（实测 LastTaskResult = 0xC0000409）。
//    子进程已复制了自己的副本，关掉不影响它写日志。
try {
  closeSync(out);
} catch {
  /* 已关也无所谓 */
}
try {
  writeFileSync(PID_FILE, String(child.pid), 'utf8');
} catch {
  /* 记不下 pid 也不致命 */
}

// 等就绪（Vite 首次启动约 0.5~3 秒；冷启动遇到杀毒扫描可能更久）
let ok = false;
for (let i = 0; i < 40; i += 1) {
  await sleep(500);
  if (await alive()) {
    ok = true;
    break;
  }
}

if (ok) {
  log(`OK ready: ${URL_} (pid=${child.pid})`);
  process.exit(0);
}
log(`x not ready in 20s, see ${LOG}`);
process.exit(1);
