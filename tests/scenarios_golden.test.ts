/**
 * 全战法场景矩阵 · 黄金摘要（P0-3）
 * ---------------------------------------------------------------------------
 * 与 `tests/golden.test.ts` 的关系：
 *   · **golden.test.ts 保留不动**（10 套 fixture 的完整事件流，诊断用）
 *   · 本测试新增一层**摘要级**快照（**438 条战法 × 对抗/木桩 2 组**各一场，只存 digest）
 *
 * 为什么加这层：原来引擎改动导致 golden 失败时，信息只有「614 KB 快照不一致」，
 * 完全看不出是哪条战法、哪个字段变了。现在失败信息长这样：
 *   ```
 *   skill:jiagong  myDamage 1234 → 1250
 *   ```
 *
 * 快照再生成（**只在确认是有意改动时**）：
 *   `rm tests/__snapshots__/scenarios.json && npx vitest run tests/scenarios_golden.test.ts`
 *   —— 之后 `git diff tests/__snapshots__/scenarios.json` 应该只包含你预期的那些行。
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  allScenarioDigests,
  scenarioCount,
  totalScenarioCount,
  SCENARIO_VARIANTS,
  type ScenarioDigest,
} from './scenarios';
import { initHeroDB } from '../src/data/heroes';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SNAP_DIR = join(__dirname, '__snapshots__');
const SNAP_PATH = join(SNAP_DIR, 'scenarios.json');

let CURRENT: ScenarioDigest[];

beforeAll(async () => {
  await initHeroDB();
  CURRENT = allScenarioDigests();
});

/** 逐条比对，失败时输出**具体是哪条战法的哪个字段变了**（而不是"快照不一致"） */
function diffDigests(stored: ScenarioDigest[], current: ScenarioDigest[]): string[] {
  const out: string[] = [];
  const byId = new Map(stored.map((d) => [d.id, d]));
  const seen = new Set<string>();

  for (const cur of current) {
    seen.add(cur.id);
    const old = byId.get(cur.id);
    if (!old) {
      out.push(`${cur.id}：**新增场景**（快照里没有）`);
      continue;
    }
    // 只比标量 + hist（hist 单独展开，方便读出具体事件类型）
    for (const k of ['result', 'rounds', 'myTroops', 'enemyTroops', 'myDamage',
      'enemyDamage', 'myHeal', 'events', 'rngDraws', 'kind', 'error'] as const) {
      const a = (old as unknown as Record<string, unknown>)[k];
      const b = (cur as unknown as Record<string, unknown>)[k];
      if (a !== b) out.push(`${cur.id}  ${k} ${String(a)} → ${String(b)}`);
    }
    const keys = new Set([...Object.keys(old.hist ?? {}), ...Object.keys(cur.hist ?? {})]);
    for (const t of keys) {
      const a = (old.hist ?? {})[t] ?? 0;
      const b = (cur.hist ?? {})[t] ?? 0;
      if (a !== b) out.push(`${cur.id}  hist.${t} ${a} → ${b}`);
    }
  }
  for (const old of stored) {
    if (!seen.has(old.id)) out.push(`${old.id}：**场景消失**（快照里有，现在没有）`);
  }
  return out;
}

describe('全战法场景矩阵 · 黄金摘要', () => {
  it('战法数量与快照一致（防止战法被悄悄删掉）', () => {
    expect(scenarioCount()).toBeGreaterThan(400);
    expect(CURRENT.length).toBe(totalScenarioCount());
    expect(SCENARIO_VARIANTS.length).toBe(2);
  });

  it('矩阵仍有区分力（防止退化成"全是 draw / 全是打满 8 回合"）', () => {
    // 2026-10-25 教训：第一版 fixture 10000 兵，437/438 是 draw、rounds 全是 8，
    // result 与 rounds 两个字段零信息量，安全网等于少只眼睛。这条断言把它钉死。
    const duel = CURRENT.filter((d) => d.variant === 'duel');
    const inert = CURRENT.filter((d) => d.variant === 'inert');

    expect(duel.length).toBe(scenarioCount());
    expect(inert.length).toBe(scenarioCount());

    // 对抗组：必须同时存在「分出胜负」和「打满」两种结局
    const duelWins = duel.filter((d) => d.result === 'win').length;
    expect(duelWins, `对抗组几乎没有胜负差异（win=${duelWins}/${duel.length}）`).toBeGreaterThan(20);

    // 木桩组：打光对手的回合数必须分散（这是最强的强度刻度）
    const roundSet = new Set(inert.map((d) => d.rounds));
    expect(roundSet.size, `木桩组回合数只有 ${roundSet.size} 种取值，区分力不足`).toBeGreaterThanOrEqual(4);

    // 两组都不能是「一堆完全相同的 digest」。
    // ⚠️ 不要用 myDamage 的取值数当指标：多数战法不是伤害型（加攻/治疗/控制），
    //    固定种子下它们跑出来的伤害就是同一条普攻基线 —— 那是正常现象，不是退化。
    //    真正该盯的是**整条 digest 的去重率**（含 rounds / 兵力 / 事件直方图 / 抽签数）。
    for (const [name, group] of [['对抗组', duel], ['木桩组', inert]] as const) {
      const fp = new Set(group.map((d) => JSON.stringify({ ...d, id: 0 })));
      const rate = fp.size / group.length;
      expect(
        rate,
        `${name} 的 digest 去重率只有 ${(rate * 100).toFixed(1)}%（${fp.size}/${group.length}），场景之间没有区分`,
      ).toBeGreaterThan(0.5);

      const drawSet = new Set(group.map((d) => d.rngDraws));
      expect(drawSet.size, `${name} 的 rngDraws 只有 ${drawSet.size} 种取值`).toBeGreaterThanOrEqual(5);
    }
  });

  it('每条战法都不跑崩（result=error 即失败）', () => {
    const broken = CURRENT.filter((d) => d.result === 'error');
    const detail = broken.slice(0, 8).map((d) => `${d.id}: ${d.error}`).join('\n  ');
    expect(broken.length, `这些战法在固定 fixture 下跑崩了：\n  ${detail}`).toBe(0);
  });

  it('每场都有可观测输出（不是空跑）', () => {
    // 防止「战法没挂上/没生效」这类静默失效：事件数必须 > 0
    const empty = CURRENT.filter((d) => d.events === 0);
    expect(empty.map((d) => d.id)).toEqual([]);
  });

  it('digest 与快照逐条一致（失败会指出具体战法与字段）', () => {
    if (!existsSync(SNAP_PATH)) {
      mkdirSync(SNAP_DIR, { recursive: true });
      writeFileSync(SNAP_PATH, JSON.stringify(CURRENT, null, 1), 'utf8');
      expect(true).toBe(true);        // 首次生成
      return;
    }
    const stored = JSON.parse(readFileSync(SNAP_PATH, 'utf8')) as ScenarioDigest[];
    const diffs = diffDigests(stored, CURRENT);
    expect(
      diffs.length,
      `引擎输出变了（${diffs.length} 处）。确认是有意改动后再重生成快照：\n  ` +
        diffs.slice(0, 25).join('\n  ') + (diffs.length > 25 ? `\n  …还有 ${diffs.length - 25} 处` : ''),
    ).toBe(0);
  });
});
