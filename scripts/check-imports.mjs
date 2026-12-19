/**
 * 分层边界检查（P1-4）
 * ---------------------------------------------------------------------------
 * 把「谁不能 import 谁」从口头约定变成可执行的脚本 —— 来源
 * `docs/Stronghold复刻版拆解与引擎优化建议.md` §P1-4。
 *
 * 三条规则：
 *   E1  `src/engine/**` 不得 import `web/**`，也不得直接用 DOM 全局
 *       （document / window / localStorage…）——引擎要能被 CLI、测试、服务端复用。
 *   E2  `src/**` 不得 import `web/**`（`AGENTS.md:16`「无任何 UI 依赖」的机器化）。
 *   D1  `src/data/**` 不得 import `src/engine/**`（数据只被引擎读，不能反过来）。
 *
 * 用法：
 *   node scripts/check-imports.mjs            # 打印违规清单（有白名单则按白名单扣减）
 *   node scripts/check-imports.mjs --strict   # 有违规即 exit 1（CI 用）
 *   node scripts/check-imports.mjs --json     # 机器可读输出
 *
 * 现状**先登记成白名单**（见 tests/boundaries.test.ts），让脚本当天就能跑起来看趋势，
 * 再逐条还债；每还掉一条就从白名单里划掉一条，白名单清零后 --strict 退出 0。
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';

const ROOT = process.cwd();
const STRICT = process.argv.includes('--strict');
const AS_JSON = process.argv.includes('--json');

/** 白名单：已知的、暂时接受的技术债。还债后请从这里删掉对应条目。 */
export const ALLOWLIST = [
  // src/rogue/enemy.ts 复用了 web/winRate 里的纯跑批（playOne / simulateWinRate）。
  // 该文件同一份源码里既有纯跑批又有 DOM 面板，还债做法是把跑批提到 src/，面板留下只调用。
  { file: 'src/rogue/enemy.ts', rule: 'E2', to: 'web/winRate', why: '复用了 web/winRate 的纯跑批，待把跑批提到 src/' },
  // src/rogue/loop.ts 的胜负判定来自 web/battleSim（同一类债）。
  { file: 'src/rogue/loop.ts', rule: 'E2', to: 'web/battleSim', why: '胜负判定 judgeOutcome 仍在 web/battleSim，待提到 src/' },
];

const DOM_GLOBALS = ['document', 'window', 'localStorage', 'sessionStorage', 'navigator', 'alert', 'HTMLElement'];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === '.git' || name === 'dist') continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.tsx?$/.test(name)) out.push(p);
  }
  return out;
}

const IMPORT_RE = /^\s*import\s+(?:type\s+)?(?:[\s\S]*?)\s*from\s*['"]([^'"]+)['"]/gm;

/**
 * `import type`（含 `import { type X }`）编译后**完全消失**，不构成运行时依赖。
 * 数据层 `src/data/**` 引 `../engine/types` 取类型定义是正当的 —— 若不豁免，
 * 一开箱就报 6 处假违规，反而把真正的那 1 处（rogue/loop.ts 值引 web/battleSim）淹掉。
 */
const isTypeOnly = (stmt) => /^\s*import\s+type\b/.test(stmt) || /^\s*import\s*\{\s*type\s/.test(stmt);

function check() {
  const files = walk(join(ROOT, 'src'));
  const violations = [];
  const typeOnly = [];

  for (const abs of files) {
    const rel = relative(ROOT, abs).replace(/\\/g, '/');
    const text = readFileSync(abs, 'utf8');
    // 去掉注释再找 DOM 全局（保留行数，避免行号错位）
    const code = text
      .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
      .replace(/(^|\s)\/\/[^\n]*/g, (m) => m.replace(/[^\n]/g, ' '));

    // ── 规则 E1/E2：不能 import web/**
    for (const m of text.matchAll(IMPORT_RE)) {
      const spec = m[1];
      if (!spec.startsWith('.')) continue;
      const target = relative(ROOT, resolve(dirname(abs), spec)).replace(/\\/g, '/');
      const noExt = target.replace(/\.(ts|tsx|js|mjs)$/, '');
      if (noExt.startsWith('web/') || noExt.includes('/web/')) {
        const rule = rel.startsWith('src/engine/') ? 'E1' : 'E2';
        const v = { rule, file: rel, to: noExt, detail: `import '${spec}'` };
        if (isTypeOnly(m[0])) typeOnly.push(v); else violations.push(v);
      }
      // ── 规则 D1：data 不得依赖 engine（**仅值 import**；type-only 豁免）
      if (rel.startsWith('src/data/') && (noExt.startsWith('src/engine/') || noExt.startsWith('engine/'))) {
        if (isTypeOnly(m[0])) typeOnly.push({ rule: 'D1', file: rel, to: noExt, detail: `import type '${spec}'` });
        else violations.push({ rule: 'D1', file: rel, to: noExt, detail: `import '${spec}'` });
      }
    }

    // ── 规则 E1：引擎不得直接摸 DOM
    if (rel.startsWith('src/engine/')) {
      const lines = code.split('\n');
      lines.forEach((line, i) => {
        for (const g of DOM_GLOBALS) {
          if (new RegExp('\\b' + g + '\\b').test(line)) {
            violations.push({ rule: 'E1', file: rel, to: g, detail: `L${i + 1} 用了 DOM 全局 ${g}` });
          }
        }
      });
    }
  }
  return { violations, typeOnly };
}

const { violations, typeOnly } = check();
const isAllowed = (v) => ALLOWLIST.some((a) => a.file === v.file && a.rule === v.rule && v.to.includes(a.to));
const unlisted = violations.filter((v) => !isAllowed(v));
// 每条白名单是否仍在命中 —— 若某条债已还清却还躺在白名单里，测试会提示删掉
const allowlistMatched = ALLOWLIST.map((a) => ({
  ...a,
  matched: violations.some((v) => v.file === a.file && v.rule === a.rule && v.to.includes(a.to)),
}));

if (AS_JSON) {
  console.log(JSON.stringify({
    total: violations.length,
    allowlisted: violations.length - unlisted.length,
    unlisted,
    typeOnly,
    allowlistMatched,
  }, null, 2));
} else {
  console.log(`分层边界检查：共 ${violations.length} 处违规（白名单内 ${violations.length - unlisted.length} 处，未登记 ${unlisted.length} 处）`);
  if (violations.length) {
    console.log('\n全部违规：');
    for (const v of violations) {
      console.log(`  [${v.rule}]${isAllowed(v) ? ' (白名单)' : ' (未登记!)'} ${v.file} → ${v.to}   ${v.detail}`);
    }
  }
  if (typeOnly.length) {
    console.log(`\n已豁免的 type-only 引用 ${typeOnly.length} 处（编译后消失，不算运行时依赖）：`);
    for (const v of typeOnly) console.log(`  [${v.rule}] ${v.file} → ${v.to}   ${v.detail}`);
  }
  const stale = allowlistMatched.filter((a) => !a.matched);
  if (stale.length) console.log(`\nℹ️ 白名单里有 ${stale.length} 条已不再命中（债已还清？请删掉）：`,
    stale.map((a) => `${a.file}→${a.to}`).join(' '));
  if (unlisted.length) console.log('\n⚠️ 有未登记的新违规，请还债或补进白名单。');
}
process.exitCode = STRICT && unlisted.length ? 1 : 0;
