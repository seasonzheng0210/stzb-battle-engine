/**
 * 947 池全池互打分片 · 安全并发池（2026-12-19 补跑）
 * ---------------------------------------------------------------------------
 * 背景：旧 `scripts/_run_cross_full.sh` 用 10 / 14 并发各跑一次，两次都在
 *   ~30 分钟后整机硬断电（Kernel-Power 41, BugcheckCode=0, 无 WHEA / 无 dump）。
 *   排查：31.7GB 内存下每 worker 仅 ~350MB（GC 后回落），不是内存；
 *   满载后固定时长断 = 散热/供电，不是 OOM。历史上 6 并发连跑 2h47 未出问题。
 *
 * 本脚本相比旧 bash 版的改动：
 *   1. 可恢复：已有合法分片（ids=947 且 ps 非空）直接跳过，不重算
 *      （崩溃前已完成 14 个 base 分片 i0=0..325）；
 *   2. 每个 worker `os.setPriority(pid, 10)`（BelowNormal），用户前台应用优先；
 *   3. 每个 worker 完成后隔 `--per` 秒再派下一个；每完成 `--cool-every` 片
 *      整体冷却 `--cooldown` 秒，避免持续满载；
 *   4. worker 日志落 `_out_cbg/_worker_safe/shard_<i0><suffix>.log`，便于追溯。
 *
 * 用法：
 *   node node_modules/tsx/dist/cli.mjs scripts/_run_cross_pool.mts \
 *     --jobs=6 --cooldown=60 --cool-every=8 --per=2
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, '_out_cbg');
const LOGDIR = path.join(OUT, '_worker_safe');
const POOL = 947; // 2026-12-19 清队后池规模：1010 → 947
const CHUNK = 25;

const arg = (k: string, d: number) => {
  const hit = process.argv.find((x) => x.startsWith(`--${k}=`));
  return hit ? Number(hit.slice(k.length + 3)) : d;
};
const JOBS = Math.max(1, arg('jobs', 6));
const COOLDOWN = arg('cooldown', 60);
const COOL_EVERY = Math.max(1, arg('cool-every', 8));
const PER = arg('per', 2);

fs.mkdirSync(LOGDIR, { recursive: true });

type Unit = { i0: number; i1: number; suffix: string; level: number; redness: number; out: string };

function validShard(file: string): boolean {
  try {
    const d = JSON.parse(fs.readFileSync(file, 'utf8'));
    return Array.isArray(d.ids) && d.ids.length === POOL && Array.isArray(d.ps) && d.ps.length > 500;
  } catch {
    return false;
  }
}

const units: Unit[] = [];
for (let i0 = 0; i0 < POOL; i0 += CHUNK) {
  const i1 = Math.min(i0 + CHUNK, POOL);
  units.push({ i0, i1, suffix: '', level: 45, redness: 0, out: path.join(OUT, `shard_${i0}.json`) });
  units.push({ i0, i1, suffix: 'R5', level: 50, redness: 5, out: path.join(OUT, `shard_${i0}R5.json`) });
}

const todo = units.filter((u) => !validShard(u.out));
const skipped = units.length - todo.length;
const t0 = Date.now();
const ts = () => new Date().toISOString().slice(11, 19);
console.log(`[${ts()}] 池 ${POOL}｜分片单元 ${units.length}（base+R5）｜已完成可跳过 ${skipped}｜待跑 ${todo.length}｜并发 ${JOBS}`);

const queue = [...todo];
let running = 0;
let done = 0;
let failed = 0;
const failures: string[] = [];

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

const finish = new Promise<void>((resolveAll) => {
  const pump = () => {
    if (running === 0 && queue.length === 0) return resolveAll();
    while (running < JOBS && queue.length > 0) {
      const u = queue.shift()!;
      running++;
      launch(u);
    }
  };

  const launch = (u: Unit) => {
    const logFile = path.join(LOGDIR, `shard_${u.i0}${u.suffix}.log`);
    const fd = fs.openSync(logFile, 'w');
    const startedAt = Date.now();
    const env: NodeJS.ProcessEnv = {
      PATH: process.env.PATH,
      SystemRoot: process.env.SystemRoot,
      TEMP: process.env.TEMP,
      TMP: process.env.TMP,
      HOME: process.env.HOME,
      RUNS: '20',
      SHARD_I0: String(u.i0),
      SHARD_I1: String(u.i1),
      LEVEL: String(u.level),
      REDNESS: String(u.redness),
      SHARD_OUT: u.out,
      SCORE_SUFFIX: u.suffix,
    };
    const child = spawn(process.execPath, [path.join('node_modules/tsx/dist/cli.mjs'), 'scripts/score_cross400.mts'], {
      cwd: ROOT,
      env,
      stdio: ['ignore', fd, fd],
      windowsHide: true,
    });
    try {
      os.setPriority(child.pid!, os.constants.priority.PRIORITY_BELOW_NORMAL);
    } catch {
      /* 优先级设置失败不影响正确性 */
    }
    child.on('close', async (code) => {
      fs.closeSync(fd);
      running--;
      done++;
      const sec = Math.round((Date.now() - startedAt) / 1000);
      const tag = `shard_${u.i0}${u.suffix}`;
      if (code === 0 && validShard(u.out)) {
        console.log(`[${ts()}] ✓ ${tag} (${Math.floor(sec / 60)}m${sec % 60}s) 进度 ${done}/${todo.length}｜运行中 ${running}｜剩余队列 ${queue.length}`);
      } else {
        failed++;
        failures.push(`${tag} exit=${code}`);
        console.log(`[${ts()}] ✗ ${tag} exit=${code} (${sec}s) 进度 ${done}/${todo.length}｜运行中 ${running}`);
      }
      await sleep(PER * 1000);
      if (done % COOL_EVERY === 0 && queue.length > 0) {
        console.log(`[${ts()}] 冷却 ${COOLDOWN}s（已完 ${done} 片）`);
        await sleep(COOLDOWN * 1000);
      }
      pump();
    });
    child.on('error', (e) => {
      try { fs.closeSync(fd); } catch { /* ignore */ }
      running--;
      done++;
      failed++;
      failures.push(`${u.i0}${u.suffix} spawn:${e.message}`);
      console.log(`[${ts()}] ✗ spawn shard_${u.i0}${u.suffix}: ${e.message}`);
      pump();
    });
  };

  pump();
});

await finish;
const totalMin = ((Date.now() - t0) / 60000).toFixed(1);
console.log(`[${ts()}] 全部结束：成功 ${done - failed}/${todo.length}｜失败 ${failed}｜耗时 ${totalMin}m`);
if (failed) {
  console.log('失败项：' + failures.join('; '));
  process.exitCode = 1;
}
