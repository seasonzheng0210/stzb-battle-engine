/**
 * 分层边界（P1-4）：把 `scripts/check-imports.mjs` 的现状钉进测试
 * ---------------------------------------------------------------------------
 * 为什么要有这个测试（而不只是脚本）：
 *   脚本只能"你主动跑的时候"提醒；进 `npm test` 才能做到**提交即拦截**。
 *   三条断言各有分工：
 *     ① 未登记的违规 = 0    → 新债不可能悄悄溜进来（想赖账得显式改白名单）；
 *     ② 白名单条目全部命中  → 债还完了会提醒把白名单条目删掉，防止白名单烂掉；
 *     ③ 白名单不得变长      → 想新增白名单条目必须**同时改这个数字**，逼你正视这笔债。
 *
 * 规则本身见 `scripts/check-imports.mjs` 文件头（E1 引擎不碰 web/DOM、E2 src 不碰 web、
 * D1 数据层不依赖引擎）。当前白名单 2 条，都是 `src/rogue/**` 复用 `web/**` 的纯跑批 ——
 * 还债路径：把跑批从 `web/winRate.ts`、`web/battleSim.ts` 提到 `src/`，面板留下只调用。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

interface CheckResult {
  total: number;
  allowlisted: number;
  unlisted: { rule: string; file: string; to: string; detail: string }[];
  typeOnly: { rule: string; file: string; to: string; detail: string }[];
  allowlistMatched: { file: string; rule: string; to: string; why: string; matched: boolean }[];
}

function runCheck(): CheckResult {
  const out = execFileSync(process.execPath, [resolve(ROOT, 'scripts/check-imports.mjs'), '--json'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  return JSON.parse(out) as CheckResult;
}

/** ⚠️ 改这个数字 = 承认新增了一笔技术债，请在注释里写明原因与还债计划 */
const ALLOWLIST_MAX = 2;

describe('分层边界（check-imports）', () => {
  const r = runCheck();

  it('没有未登记的新违规（白名单之外一律不许）', () => {
    const detail = r.unlisted.map((v) => `[${v.rule}] ${v.file} → ${v.to}  ${v.detail}`).join('\n  ');
    expect(
      r.unlisted.length,
      `出现未登记的分层违规：\n  ${detail}\n请还债，或确属暂时接受后补进 scripts/check-imports.mjs 的白名单并同步本测试。`,
    ).toBe(0);
  });

  it('白名单条目全部仍在命中（债还完就该把条目删掉）', () => {
    const stale = r.allowlistMatched.filter((a) => !a.matched).map((a) => `${a.file} → ${a.to}`);
    expect(
      stale.length,
      `白名单里这些条目已不再命中（违规已消失），说明债已还清 —— 请把它们从白名单删掉：\n  ${stale.join('\n  ')}`,
    ).toBe(0);
  });

  it(`白名单不得变长（当前上限 ${ALLOWLIST_MAX} 条）`, () => {
    expect(
      r.allowlistMatched.length,
      '白名单变长了 —— 新增技术债必须显式调高本测试的上限，并在注释里写明还债计划。',
    ).toBeLessThanOrEqual(ALLOWLIST_MAX);
  });

  it('引擎不碰 DOM 全局（E1 的运行时部分）', () => {
    // 已登记的违规同样要盯：白名单只豁免「src 引 web」，不豁免引擎摸 DOM。
    const domHits = [...r.unlisted, ...r.allowlistMatched.filter((a) => a.matched)]
      .filter((v) => v.rule === 'E1' && /document|window|localStorage|navigator/.test(v.to));
    expect(domHits.map((v) => `${v.file} → ${v.to}`)).toEqual([]);
  });
});
