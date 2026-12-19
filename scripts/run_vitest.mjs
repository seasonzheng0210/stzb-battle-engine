// 统一入口：vitest 运行器，两件事：
//   1) 把 vitest 的 tmpDir（os.tmpdir()）指到项目内 `.vitest-tmp/`；
//   2) 输出里一旦出现 EPERM / Unhandled Error 就自动重跑（最多 3 次）。
//
// 为什么必须这么做（2026-12-15 实证）：
//   vitest 2.1.9 的 cli-api 里 `tmpDir = join(os.tmpdir(), this.id)`，跑的过程中往
//   `<tmpDir>/ssr/<sha1>` 写转译产物；本机对 Temp 写入偶发 `EPERM operation not permitted`
//   （同 hash 同名文件，重跑即过 → 沙箱/杀软瞬时拦截）。致命点在于它只报
//   "Unhandled Error"、**用例照跑但不报失败**，结果整个测试文件被静默漏收集
//   （实测 2 文件只收集到 1 个、全量 792↔777 抖动）。vite.config.ts 的 `test.cacheDir`
//   只管 vite 自己的缓存，管不到 os.tmpdir()。
// 所以：路径改到项目内 + 命中 EPERM 就重跑；重跑到上限仍脏则显式返回非 0，不再假绿。
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tmp = join(root, '.vitest-tmp');
mkdirSync(tmp, { recursive: true });

const env = { ...process.env, TEMP: tmp, TMP: tmp, TMPDIR: tmp };
const vitest = join(root, 'node_modules', 'vitest', 'vitest.mjs');
const args = [vitest, ...process.argv.slice(2)];
const MAX_ATTEMPTS = 3;
const DIRTY = /EPERM|Unhandled Error/;

for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
  const r = spawnSync(process.execPath, args, { cwd: root, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
  const dirty = DIRTY.test(out);
  process.stdout.write(out);
  if (!dirty) process.exit(r.status ?? 1);
  console.error(`\n[vitest-run] 第 ${attempt}/${MAX_ATTEMPTS} 次运行出现 EPERM/Unhandled Error（会静默漏收集用例）`);
  if (attempt === MAX_ATTEMPTS) {
    console.error('[vitest-run] 已重跑 ' + MAX_ATTEMPTS + ' 次仍脏 → 本次结果不可信，显式以 2 退出');
    process.exit(2);
  }
}
