/**
 * 状态分派穷尽性（P2-7 第一步）
 * ---------------------------------------------------------------------------
 * 背景：状态类型有 65 个（`types.ts` 的 `StatusType` 联合），判定逻辑散落在
 * switch / if 里。此前**新增一个状态类型而忘了写处理分支，会静默落进 default**，
 * 没有任何编译期或运行期的拦截 —— 这类漏写往往要等某个战法实测才暴露。
 *
 * 本测试守四条：
 *   ① `StatusType` 联合 与 `Status` 判别联合的变体集合**双向一致**
 *      （新增 StatusType 却忘了加 Status 变体 → 红；反之亦然）
 *   ② 有益性判定表的键集合 == `StatusType` 全集（TS 已保证编译期，这里再兜一层运行时）
 *   ③ 明确列为有害的 12 个类型（DEBUFF_TYPES）判定必须为 false
 *   ④ 条件型判定的方向性（属性按 amount 正负、增减伤按方向、恢复按 rate 正负）
 *
 * 判定表见 `src/engine/action/benefit.ts`：类型写成
 * `{ [T in StatusType]: (s: Extract<Status, { type: T }>) => boolean }`
 * → **缺键编译不过，多键也编译不过**。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STATUS_CATALOG } from '../src/engine/action';
// DEBUFF_TYPES 在拆分前是 action.ts 的**模块私有**常量（`const`，无 export），
// 拆分后为跨文件可用补了 export，但 index 的 re-export 名单刻意不收它
// （对外导出面要与拆分前逐名字一致）—— 所以从 base 拿，不从目录入口拿。
import { DEBUFF_TYPES } from '../src/engine/action/base';
import type { Status, StatusType } from '../src/engine/types';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const typesSrc = readFileSync(resolve(ROOT, 'src/engine/types.ts'), 'utf8');

/** 从 types.ts 源码解析 `StatusType` 联合的全部成员 */
function parseStatusTypes(): string[] {
  const start = typesSrc.indexOf('export type StatusType =');
  const end = typesSrc.indexOf('\nexport ', start + 20);
  return [...typesSrc.slice(start, end).matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
}

/** 从 types.ts 源码解析 `Status` 判别联合里各变体的 type */
function parseStatusVariants(): string[] {
  const start = typesSrc.indexOf('export type Status =');
  const end = typesSrc.indexOf('\nexport ', start + 20);
  return [...typesSrc.slice(start, end).matchAll(/type:\s*'([a-z_]+)'/g)].map((m) => m[1]);
}

const STATUS_TYPES = parseStatusTypes();
const VARIANTS = parseStatusVariants();

/** 造一个最小可判定的状态对象（字段只填判定用得到的那几个） */
const mk = (type: string, extra: Record<string, unknown>): Status =>
  ({ type, remaining: 1, appliedRound: 1, sourceSkillType: 'active', sourceSkillId: 'x', ...extra }) as unknown as Status;

describe('状态分派穷尽性（P2-7）', () => {
  it('StatusType 联合 与 Status 变体集合双向一致', () => {
    const a = [...new Set(STATUS_TYPES)].sort();
    const b = [...new Set(VARIANTS)].sort();
    expect(a.length, 'StatusType 联合解析出来的成员数异常').toBeGreaterThan(50);
    expect(
      a.filter((t) => !b.includes(t)),
      '这些 StatusType 在 Status 判别联合里没有对应变体（新增类型时漏加变体）：',
    ).toEqual([]);
    expect(
      b.filter((t) => !a.includes(t)),
      '这些 Status 变体的 type 不在 StatusType 联合里（拼错或漏登记）：',
    ).toEqual([]);
  });

  it('有益性判定表的键 == StatusType 全集（不多不少）', () => {
    const tableKeys = Object.keys(STATUS_CATALOG).sort();
    const expected = [...new Set(STATUS_TYPES)].sort();
    expect(
      tableKeys.filter((k) => !expected.includes(k)),
      '判定表里有多余的键（类型已不在 StatusType 联合里）：',
    ).toEqual([]);
    expect(
      expected.filter((k) => !tableKeys.includes(k)),
      '这些 StatusType 在判定表里没有登记（TS 应当已报错，这里是运行时兜底）：',
    ).toEqual([]);
  });

  it('明确的有害类型一律判定为 false', () => {
    const wrong = DEBUFF_TYPES.filter((t) => STATUS_CATALOG[t as StatusType].beneficial(mk(t, {}) as never));
    expect(wrong, '这些有害类型被判定成了有益（会被「看破/索敌」误清）：').toEqual([]);
  });

  it('条件型判定的方向性正确', () => {
    // 属性类：正数有益、负数有害
    for (const t of ['attack_buff', 'defense_buff', 'strategy_buff', 'speed_buff', 'morale_boost'] as const) {
      expect(STATUS_CATALOG[t].beneficial(mk(t, { amount: 10 }) as never), `${t} amount=10`).toBe(true);
      expect(STATUS_CATALOG[t].beneficial(mk(t, { amount: -10 }) as never), `${t} amount=-10`).toBe(false);
    }
    // 减伤 / 受到恢复提升：rate > 0 有益
    expect(STATUS_CATALOG.damage_reduce.beneficial(mk('damage_reduce', { rate: 0.3 }) as never)).toBe(true);
    expect(STATUS_CATALOG.damage_reduce.beneficial(mk('damage_reduce', { rate: -0.3 }) as never)).toBe(false);
    expect(STATUS_CATALOG.heal_boost.beneficial(mk('heal_boost', { rate: 0.3 }) as never)).toBe(true);
    expect(STATUS_CATALOG.heal_boost.beneficial(mk('heal_boost', { rate: -0.3 }) as never)).toBe(false);
    // 增减伤：caused 正值 = 增伤（有益）；taken 负值 = 减伤（有益）
    expect(STATUS_CATALOG.damage_boost.beneficial(mk('damage_boost', { rate: 0.3, direction: 'caused' }) as never)).toBe(true);
    expect(STATUS_CATALOG.damage_boost.beneficial(mk('damage_boost', { rate: -0.3, direction: 'taken' }) as never)).toBe(true);
    expect(STATUS_CATALOG.damage_boost.beneficial(mk('damage_boost', { rate: 0.3, direction: 'taken' }) as never)).toBe(false);
    expect(STATUS_CATALOG.damage_boost.beneficial(mk('damage_boost', { rate: -0.3, direction: 'caused' }) as never)).toBe(false);
  });

  it('恒为有益的类型确实恒真、恒假类型确实恒假', () => {
    const alwaysTrue = ['trigger_boost', 'insight', 'evasion', 'combo', 'split', 'counter', 'control_spread'];
    const alwaysFalse = ['confusion', 'cowardice', 'hesitation', 'sorcery', 'burning', 'panic', 'unrest', 'curse', 'ignite', 'taunt'];
    for (const t of alwaysTrue) expect(STATUS_CATALOG[t as StatusType].beneficial(mk(t, {}) as never), t).toBe(true);
    for (const t of alwaysFalse) expect(STATUS_CATALOG[t as StatusType].beneficial(mk(t, {}) as never), t).toBe(false);
  });
});
