/**
 * 一键启动本机推理服务（配将 Agent 的免密钥 LLM 通道用）
 * ---------------------------------------------------------------------------
 * 干的事：找 llama-server.exe → 找 GGUF 模型 → 起服务 → 等 `/v1/models` 通 → 打印结果。
 * 服务已经在跑就直接报「已在运行」，不会起第二个。
 *
 * 跑法：npm run local-llm
 *
 * 路径可用环境变量覆盖：
 *   STZB_LLAMA_SERVER   llama-server.exe 的完整路径
 *   STZB_LLAMA_MODEL    GGUF 模型路径
 *   STZB_LLAMA_PORT     端口（默认 8080）
 *   STZB_LLAMA_CTX      上下文长度（默认 4096）
 *   STZB_LLAMA_NGL      GPU 层数（默认 99；显存不够 llama.cpp 会自己退回 CPU）
 */
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const PORT = Number(process.env.STZB_LLAMA_PORT ?? 8080);
const CTX = process.env.STZB_LLAMA_CTX ?? '4096';
const NGL = process.env.STZB_LLAMA_NGL ?? '99';
const BASE = `http://127.0.0.1:${PORT}`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 候选的 llama-server 位置（按顺序找第一个存在的） */
function findServer() {
  const env = process.env.STZB_LLAMA_SERVER;
  if (env && existsSync(env)) return env;
  const cands = [];
  for (const root of ['D:\\Tools\\llama.cpp', 'C:\\Tools\\llama.cpp']) {
    if (!existsSync(root)) continue;
    for (const d of readdirSync(root)) {
      const p = path.join(root, d, 'llama-server.exe');
      if (existsSync(p)) cands.push(p);
    }
  }
  // 版本号目录（b11900 这类）按名字倒序 → 取最新
  cands.sort((a, b) => b.localeCompare(a));
  return cands[0] ?? '';
}

/** 在常见模型目录里找 GGUF（找不到就返回空） */
function findModel() {
  const env = process.env.STZB_LLAMA_MODEL;
  if (env && existsSync(env)) return env;
  const roots = ['D:\\llm_models', 'C:\\llm_models'];
  const found = [];
  const walk = (dir, depth) => {
    if (depth > 3) return;
    let items = [];
    try {
      items = readdirSync(dir);
    } catch {
      return;
    }
    for (const name of items) {
      const p = path.join(dir, name);
      try {
        if (statSync(p).isDirectory()) walk(p, depth + 1);
        else if (/\.gguf$/i.test(name)) found.push(p);
      } catch { /* 跳过 */ }
    }
  };
  for (const r of roots) if (existsSync(r)) walk(r, 0);
  found.sort((a, b) => statSync(b).size - statSync(a).size);
  return found[0] ?? '';
}

async function alive() {
  try {
    const r = await fetch(`${BASE}/v1/models`, { signal: AbortSignal.timeout(1500) });
    if (!r.ok) return false;
    const j = await r.json();
    return Array.isArray(j.data) && j.data.length > 0;
  } catch {
    return false;
  }
}

if (await alive()) {
  const j = await (await fetch(`${BASE}/v1/models`)).json();
  console.log(`✅ 本机推理服务已在运行：${BASE}`);
  console.log(`   模型：${j.data?.[0]?.id ?? '(未知)'}`);
  console.log('   corpus 页（corpus.html）的「识别截图建档」会自动用它，不用填任何 key。');
  process.exit(0);
}

const server = findServer();
const model = findModel();
if (!server) {
  console.error('❌ 没找到 llama-server.exe。');
  console.error('   下载：https://github.com/ggml-org/llama.cpp/releases （选 win-cuda-x64）');
  console.error('   解压后放到 D:\\Tools\\llama.cpp\\<版本>\\ ，或设环境变量 STZB_LLAMA_SERVER 指向它。');
  process.exit(1);
}
if (!model) {
  console.error('❌ 没找到 GGUF 模型。把模型放到 D:\\llm_models\\ 下，或设 STZB_LLAMA_MODEL。');
  process.exit(1);
}

const alias = path.basename(model).replace(/\.gguf$/i, '');
const logFile = path.join(path.dirname(server), 'server.log');
console.log('启动本机推理服务…');
console.log('  程序：', server);
console.log('  模型：', model);
console.log('  端口：', PORT, ' ctx：', CTX, ' ngl：', NGL);

const child = spawn(
  server,
  ['-m', model, '--alias', alias, '--host', '127.0.0.1', '--port', String(PORT),
   '-c', CTX, '-ngl', NGL, '-fa', 'on', '--no-webui'],
  { detached: true, stdio: ['ignore', 'ignore', 'ignore'], windowsHide: true },
);
child.unref();

// 等它把模型加载完（8B Q4 约 30~60 秒，给 3 分钟）
let ok = false;
for (let i = 0; i < 180; i += 1) {
  await sleep(1000);
  if (await alive()) { ok = true; break; }
}

if (!ok) {
  console.error('❌ 等了 3 分钟服务还没就绪，看日志：', logFile);
  process.exit(1);
}
const j = await (await fetch(`${BASE}/v1/models`)).json();
console.log(`\n✅ 已就绪：${BASE}`);
console.log(`   模型：${j.data?.[0]?.id ?? '(未知)'}`);
console.log(`   日志：${logFile}`);
console.log('\n⚠️ 本地通道在项目里**默认关闭**（当前走云端自填 key）。');
console.log('   要让配将 Agent 用它，建 web/data/local-llm.json：{"enabled": true}');
console.log('关掉服务：任务管理器结束 llama-server.exe，或 taskkill /F /IM llama-server.exe');
