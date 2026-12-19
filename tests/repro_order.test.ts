/**
 * 跨场顺序独立性（P0-3 ②：正序 / 逆序 / 交错）
 * ---------------------------------------------------------------------------
 * 现有 `golden.test.ts` 有一条「同配置跑两次结果一致」——但那是**同序**跑两遍，
 * 抓不到**跨场状态泄漏**。
 *
 * 这个风险不是假想的：引擎里有模块级可变状态
 *   · `SKILL_REGISTRY`（全局战法表）
 *   · `initHeroDB()`（一次性初始化）
 *   · 各类 `*-source.ts` 的来源计数 / 状态机
 * 所以一旦有人在模块顶层加了「累加型」缓存，同序跑两遍看不出来，
 * 换个顺序就会暴露。
 *
 * 做法：拿同一批 fixture，按 **正序 / 逆序 / 交错** 三种顺序各跑一遍，
 * 比对**每一套 fixture 的 digest** 在三种顺序下是否完全相同。
 * （digest 定义见 `scenarios.ts`：结果/回合/兵力/伤害/事件直方图/RNG 抽签数）
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { buildAllFixtures } from './fixtures';
import { digestOfConfig } from './scenarios';
import { initHeroDB } from '../src/data/heroes';
import type { BattleConfig } from '../src/engine/types';

let FIXTURES: Record<string, BattleConfig>;

beforeAll(async () => {
  await initHeroDB();
  FIXTURES = buildAllFixtures();
});

type RunOrder = 'forward' | 'reverse' | 'interleaved';

/** 按指定顺序跑完全部 fixture，返回 name → digest 的字符串指纹 */
function digestAll(order: RunOrder): Map<string, string> {
  const names = Object.keys(FIXTURES);
  let seq: string[];
  if (order === 'forward') {
    seq = names;
  } else if (order === 'reverse') {
    seq = [...names].reverse();
  } else {
    // 交错：正序与逆序的名字轮流取（保证中间穿插别的战斗）
    const fwd = names;
    const rev = [...names].reverse();
    seq = [];
    for (let i = 0; i < names.length; i += 1) {
      seq.push(fwd[i]!);
      seq.push(rev[i]!);
    }
  }

  const out = new Map<string, string>();
  for (const name of seq) {
    const cfg = FIXTURES[name]!;
    const d = digestOfConfig(cfg, name, 'fixture');
    out.set(name, JSON.stringify(d));
  }
  return out;
}

describe('跨场顺序独立性（正序 / 逆序 / 交错）', () => {
  it('同一套 fixture 在三种顺序下 digest 完全一致（无跨场状态泄漏）', () => {
    const fwd = digestAll('forward');
    const rev = digestAll('reverse');
    const mix = digestAll('interleaved');

    const problems: string[] = [];
    for (const name of Object.keys(FIXTURES)) {
      const a = fwd.get(name);
      const b = rev.get(name);
      const c = mix.get(name);
      if (a !== b) problems.push(`${name}：正序 ≠ 逆序`);
      if (a !== c) problems.push(`${name}：正序 ≠ 交错`);
    }
    expect(
      problems.length,
      `跨场状态泄漏（顺序会影响结果）：\n  ${problems.slice(0, 10).join('\n  ')}`,
    ).toBe(0);
  });

  it('重复跑同一套 fixture 多次，digest 稳定（同序幂等）', () => {
    const name = Object.keys(FIXTURES)[0]!;
    const cfg = FIXTURES[name]!;
    const once = JSON.stringify(digestOfConfig(cfg, name, 'fixture'));
    for (let i = 0; i < 3; i += 1) {
      expect(JSON.stringify(digestOfConfig(cfg, name, 'fixture'))).toBe(once);
    }
  });
});
