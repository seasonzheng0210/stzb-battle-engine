/**
 * 类型 re-export 卫生（P0-2 事故的回归防线）
 * ---------------------------------------------------------------------------
 * 2026-10-26 事故：`src/engine/action/index.ts` 把**类型**和值混在一起 re-export：
 *
 *     export { BasicHitProcEffect, CombatContext, ... } from './base';   ← 这 6 个是 interface/type
 *
 * 为什么 tsc 不报错、build 能过、只有 dev 白屏：
 *   · **tsc 知道** `CombatContext` 是 interface → 一切正常，`tsc --noEmit` 0 错误；
 *   · **vite build** 走 rollup，能识别类型导出 → 产物正常；
 *   · **vite dev** 逐文件转译：esbuild 在 `index.ts` 里**不知道** `./base` 导出的这些名字
 *     是类型还是值，只能保守地保留成运行时 import；而 `./base` 编译后根本没有这个导出
 *     （interface 被擦掉）→ 运行时
 *     `SyntaxError: does not provide an export named 'CombatContext'` → **整页白屏**。
 *
 * 本测试扫全仓库：`export { … } from` / `import { … } from` 里出现的名字，
 * 若它在源文件里是**类型声明**，就必须用 `export type` / `import type`（或内联 `type`），
 * 否则在 vite dev 下会白屏。
 */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { resolve, dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const SRC = join(ROOT, 'src');

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.tsx?$/.test(name)) out.push(p);
  }
  return out;
}

/** 解析 `./x` → 实际文件（.ts / /index.ts） */
function resolveTarget(fromFile: string, spec: string): string | null {
  if (!spec.startsWith('.')) return null;           // 只管相对路径（包导入由 bundler 处理）
  const base = resolve(dirname(fromFile), spec);
  for (const cand of [`${base}.ts`, `${base}.tsx`, join(base, 'index.ts')]) {
    if (existsSync(cand)) return cand;
  }
  return null;
}

/**
 * 读源码前**必须剥注释**：注释里常写 `export { X } from '…'` 这种**举例**
 * （比如说明为什么要用 export type），不剥掉会被自己的正则当成真代码匹配出来。
 * 剥的时候保留行结构（用等长空格替换），行号才不会错位。
 */
function stripComments(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|\s)\/\/[^\n]*/g, (m) => m.replace(/[^\n]/g, ' '));
}

/** 该名字在源文件里是不是「纯类型」 */
function isTypeInSource(source: string, name: string): boolean {
  // ① 直接声明：export interface X / export type X / export declare ...
  if (new RegExp(`export\\s+(?:declare\\s+)?(?:interface|type)\\s+${name}\\b`).test(source)) return true;
  // ② 转发：`export type { A, B } from './x'` 的列表里
  for (const m of source.matchAll(/export\s+type\s*\{([\s\S]*?)\}/g)) {
    if (m[1].split(',').map((s) => s.trim()).filter(Boolean).includes(name)) return true;
  }
  return false;
}

interface Problem {
  file: string;
  line: number;
  name: string;
  source: string;
  kind: 'export' | 'import';
}

const problems: Problem[] = [];

for (const abs of walk(SRC)) {
  const text = stripComments(readFileSync(abs, 'utf8'));
  const rel = relative(ROOT, abs).replace(/\\/g, '/');

  // ── export { … } from '…'（非 export type）
  for (const m of text.matchAll(/(?:^|\n)\s*export\s+(type\s+)?\{([\s\S]*?)\}\s*from\s*['"]([^'"]+)['"]/g)) {
    if (m[1]) continue;                                  // export type { … } → 正确写法
    const target = resolveTarget(abs, m[3]);
    if (!target) continue;
    const src = stripComments(readFileSync(target, 'utf8'));
    for (const raw of m[2].split(',')) {
      const s = raw.trim();
      if (!s) continue;
      const orig = s.split(/\s+as\s+/)[0].trim();        // re-export 的是源文件里的原名
      if (isTypeInSource(src, orig)) {
        problems.push({ file: rel, line: text.slice(0, m.index).split('\n').length, name: orig, source: m[3], kind: 'export' });
      }
    }
  }

  // ── import { … } from '…'（非 import type、且符号没带内联 type 前缀）
  //    ✅ 这类**不用查**：esbuild 擦除类型注解后会发现该 import 的名字没被用到，
  //    于是自动把它移除 —— 实测 `import { DamageHitContext } from './base'` 不会白屏。
  //    ❌ 会炸的是 **re-export**：`export { X } from './base'` 里 esbuild 不知道 X 是类型，
  //    不敢删（删了就不是 re-export 了），于是保留成运行时导入 → 白屏。
  //    所以下面只扫 export 侧。
}

describe('类型 re-export 卫生（vite dev 白屏防线）', () => {
  it('类型必须用 export type / import type 转发', () => {
    const detail = problems
      .map((p) => `${p.file}:${p.line}  ${p.kind} { ${p.name} } from '${p.source}'  ← 源文件里它是**类型**`)
      .join('\n  ');
    expect(
      problems.length,
      `这些地方把类型当值转发，vite dev 下会白屏（tsc 与 vite build 都发现不了）：\n  ${detail}\n` +
        `改法：export type { … } / import type { … }（或内联 type 前缀）。`,
    ).toBe(0);
  });

  it('这条测试自己不是空跑（至少扫到了文件）', () => {
    expect(walk(SRC).length).toBeGreaterThan(20);
  });
});
