/**
 * 诊断输出的黄金摘要（P2-8）
 * ---------------------------------------------------------------------------
 * 来源：`docs/Stronghold复刻版拆解与引擎优化建议.md` §P2-8 ——
 * 「能进 digest 的都进 digest，让变化永远可见」。
 *
 * 为什么要这层：`diagnosis.ts` 有 20 例行为测试（tests/diagnosis.test.ts），
 * 但**归因口径本身没有黄金锁定**。而 `AGENTS.md:10` 那条纪律（只用既有事件流、
 * 不加埋点、不改引擎、不重跑）正是让归因长期可信的前提 —— 谁要是无声改了
 * 「伤害归到哪个来源」「控制覆盖率怎么算」，现有测试一条都不会红。
 *
 * 做法：对每套 fixture 跑 `diagnoseBattle`，存两样东西
 *   · **结构指纹**（sha1，不存全文 —— 全文太大且不可读）
 *   · **若干关键标量**（伤害/来源数/效果覆盖数/控制回合…）—— 失败时能读出「哪个变了」
 *
 * 再生成（**只在确认是有意改动时**）：
 *   `rm tests/__snapshots__/diagnosis.json && npx vitest run tests/diagnosis_snapshot.test.ts`
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runBattle } from '../src/engine/combat';
import { diagnoseBattle } from '../src/engine/diagnosis';
import { buildAllFixtures } from './fixtures';
import { initHeroDB } from '../src/data/heroes';
import type { BattleConfig } from '../src/engine/types';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SNAP_PATH = join(__dirname, '__snapshots__', 'diagnosis.json');

interface DiagnosisDigest {
  id: string;
  /** 完整诊断对象的 sha1（前 16 位）—— 任何归因口径变化都会改它 */
  sha1: string;
  /** 字段数（防止整个对象悄悄变空） */
  bytes: number;
  myDamage: number;
  enemyDamage: number;
  mySources: number;
  myEffects: number;
  myEffectSources: number;
  myControlActedRounds: number;
  myMainSkills: number;
  myOrderGaps: number;
}

let CURRENT: DiagnosisDigest[] = [];

beforeAll(async () => {
  await initHeroDB();
  const fixtures = buildAllFixtures();
  CURRENT = Object.entries(fixtures)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, cfg]) => {
      const report = runBattle(cfg as BattleConfig);
      const d = diagnoseBattle(report) as unknown as {
        my: {
          totalDamage: number;
          damageBySource: unknown[];
          effects: unknown[];
          effectBySource: unknown[];
          control: { actedRounds: number };
          mainSkills: unknown[];
          orderGaps: unknown[];
        };
        enemy: { totalDamage: number };
      };
      const json = JSON.stringify(d);
      return {
        id: name,
        sha1: createHash('sha1').update(json).digest('hex').slice(0, 16),
        bytes: json.length,
        myDamage: Math.round(d.my.totalDamage),
        enemyDamage: Math.round(d.enemy.totalDamage),
        mySources: d.my.damageBySource.length,
        myEffects: d.my.effects.length,
        myEffectSources: d.my.effectBySource.length,
        myControlActedRounds: d.my.control.actedRounds,
        myMainSkills: d.my.mainSkills.length,
        myOrderGaps: d.my.orderGaps.length,
      };
    });
});

function diff(stored: DiagnosisDigest[], cur: DiagnosisDigest[]): string[] {
  const out: string[] = [];
  const byId = new Map(stored.map((s) => [s.id, s]));
  const seen = new Set<string>();
  for (const c of cur) {
    seen.add(c.id);
    const old = byId.get(c.id);
    if (!old) { out.push(`${c.id}：**新增**（快照里没有）`); continue; }
    if (old.sha1 !== c.sha1) {
      // 指纹变了 → 列出哪个标量跟着变，读得懂
      out.push(`${c.id}：归因指纹变了 ${old.sha1} → ${c.sha1}`);
      for (const k of ['bytes', 'myDamage', 'enemyDamage', 'mySources', 'myEffects',
        'myEffectSources', 'myControlActedRounds', 'myMainSkills', 'myOrderGaps'] as const) {
        if (old[k] !== c[k]) out.push(`    ${k} ${old[k]} → ${c[k]}`);
      }
    }
  }
  for (const s of stored) if (!seen.has(s.id)) out.push(`${s.id}：**消失**（快照里有，现在没有）`);
  return out;
}

describe('诊断输出的黄金摘要', () => {
  it('每套 fixture 都能产出诊断（不是空对象）', () => {
    expect(CURRENT.length).toBeGreaterThan(0);
    const empty = CURRENT.filter((c) => c.bytes < 50 || c.myDamage === 0);
    expect(empty.map((c) => c.id), '这些 fixture 的诊断是空的').toEqual([]);
  });

  it('诊断指纹与快照一致（归因口径被无声改动会立刻红）', () => {
    if (!existsSync(SNAP_PATH)) {
      mkdirSync(dirname(SNAP_PATH), { recursive: true });
      writeFileSync(SNAP_PATH, JSON.stringify(CURRENT, null, 1), 'utf8');
      expect(true).toBe(true);
      return;
    }
    const stored = JSON.parse(readFileSync(SNAP_PATH, 'utf8')) as DiagnosisDigest[];
    const diffs = diff(stored, CURRENT);
    expect(
      diffs.length,
      `诊断输出变了（${diffs.length} 处）。确认是有意改动后再重生成快照：\n  ${diffs.slice(0, 20).join('\n  ')}`,
    ).toBe(0);
  });
});
