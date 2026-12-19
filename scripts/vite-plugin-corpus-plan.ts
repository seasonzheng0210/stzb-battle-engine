/**
 * Vite 插件：`/api/corpus-plan` —— 语料队伍直配（`scripts/corpus_plan.mts`）上网页
 * ---------------------------------------------------------------------------
 * 口径（2026-12-04 定稿）：只配语料库里的队伍、宁缺毋滥——格满配才推荐，没配完只列缺口。
 *
 * ★ 隐私口径（2026-12-04 用户要求，含结果）：号档与**结果都只存浏览器 localStorage**，
 *   服务端不留任何痕——
 *   · box：POST 直接收 {profileName, heroIds, skillIds}，写**系统临时目录**，跑完必删；
 *   · 结果：引擎加 --out=<临时文件>，plan 读临时文件回给浏览器后连文件一起删，
 *     仓库 scripts/_out_agent/corpus_plan.json 不再被网页跑产生/更新；
 *   · /latest 已撤：页面首屏只看浏览器本地缓存。
 *
 * 安全：子进程 10 分钟硬超时；浏览器断开立刻 kill；临时文件 finally 必删。
 * 退出码 2 = 没配满目标队数，plan 已完整写出，是合法结果。
 */
import type { Plugin } from 'vite';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const TSX_CLI = path.join(process.cwd(), 'node_modules/tsx/dist/cli.mjs');

function nodeBinary(): string {
  const envNode = process.env.STZB_NODE;
  if (envNode && fs.existsSync(envNode)) return envNode;
  const sysNode = 'C:\\Program Files\\nodejs\\node.exe';
  if (fs.existsSync(sysNode)) return sysNode;
  return process.execPath;
}

function json(res: any, code: number, body: unknown): void {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache' });
  res.end(JSON.stringify(body));
}

function send(res: any, o: unknown): void {
  res.write(JSON.stringify(o) + '\n');
}

/** 已撤 /latest：结果只存浏览器 localStorage，服务端不缓存（见文件头隐私口径） */

function runPlan(req: any, res: any): void {
  let raw = '';
  req.on('data', (c: Buffer) => {
    raw += c.toString('utf8');
    if (raw.length > 4e6) req.destroy();
  });
  req.on('end', () => {
    let body: Record<string, unknown> = {};
    try {
      body = JSON.parse(raw || '{}');
    } catch {
      json(res, 400, { error: 'body 不是合法 JSON' });
      return;
    }

    /* 号档来自浏览器 localStorage：只收 id 数组，校验成 string[] */
    const strs = (v: unknown, max: number): string[] =>
      Array.isArray(v) ? [...new Set(v.map((x) => String(x).trim()).filter(Boolean))].slice(0, max) : [];
    const heroIds = strs(body.heroIds, 400);
    const skillIds = strs(body.skillIds, 500);
    const name = String(body.profileName ?? '本机号').replace(/[\\/:*?"<>|]/g, '').slice(0, 40) || '本机号';
    if (!heroIds.length) {
      json(res, 400, { error: 'heroIds 是空的：先在页面建档（截图识别或手选）' });
      return;
    }

    const want = Math.min(5, Math.max(1, Math.round(Number(body.want) || 5)));
    const runs = Math.min(10, Math.max(1, Math.round(Number(body.runs) || 1)));

    /* box 与结果都写系统临时目录（不在仓库、不在桌面扫描范围），跑完必删 */
    const stamp = Date.now();
    const tmpBox = path.join(os.tmpdir(), `_box_cp_${stamp}.json`);
    const tmpPlan = path.join(os.tmpdir(), `_corpus_plan_${stamp}.json`);
    fs.writeFileSync(
      tmpBox,
      JSON.stringify({ profileName: name, heroIds, skillIds, source: 'browser-local', at: new Date().toISOString() }),
      'utf8',
    );

    res.writeHead(200, {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
      Connection: 'keep-alive',
    });
    send(res, { t: 'start', cmd: `corpus_plan ${name} --want=${want} --runs=${runs}` });

    const child = spawn(
      nodeBinary(),
      [TSX_CLI, 'scripts/corpus_plan.mts', tmpBox, `--want=${want}`, `--runs=${runs}`, `--out=${tmpPlan}`],
      { cwd: process.cwd(), env: { ...process.env, PYTHONUTF8: '1' }, windowsHide: true },
    );

    let finished = false;
    const cleanup = () => {
      for (const f of [tmpBox, tmpPlan]) {
        try {
          fs.rmSync(f, { force: true });
        } catch {
          /* 删不掉就算了，是系统临时目录 */
        }
      }
    };
    const timer = setTimeout(() => {
      if (!finished) {
        send(res, { t: 'error', message: '超过 10 分钟，已中止' });
        child.kill();
      }
    }, 10 * 60 * 1000);

    const pipe = (stream: NodeJS.ReadableStream | null) => {
      if (!stream) return;
      let buf = '';
      stream.on('data', (c: Buffer) => {
        buf += c.toString('utf8');
        const lines = buf.split(/\r?\n/);
        buf = lines.pop() ?? '';
        for (const line of lines) if (line.trim()) send(res, { t: 'log', line });
      });
      stream.on('end', () => {
        if (buf.trim()) send(res, { t: 'log', line: buf });
      });
    };
    pipe(child.stdout);
    pipe(child.stderr);

    child.on('close', (code) => {
      finished = true;
      clearTimeout(timer);
      let plan: unknown = null;
      try {
        plan = JSON.parse(fs.readFileSync(tmpPlan, 'utf8'));
      } catch {
        plan = null;
      }
      cleanup();
      if (plan) send(res, { t: 'done', plan, exitCode: code });
      else send(res, { t: 'error', message: `子进程退出码 ${code}，没有产出结果（日志里有原因）` });
      res.end();
    });

    res.on('close', () => {
      if (!finished) {
        child.kill();
        finished = true;
        clearTimeout(timer);
        cleanup();
      }
    });
  });
}

function serve(req: any, res: any): void {
  if (req.method === 'POST') {
    runPlan(req, res);
    return;
  }
  json(res, 405, { error: '只支持 POST（结果缓存已移到浏览器 localStorage）' });
}

export function corpusPlanPlugin(): Plugin {
  return {
    name: 'stzb-corpus-plan',
    configureServer(server) {
      server.middlewares.use('/api/corpus-plan', serve);
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/corpus-plan', serve);
    },
  };
}
