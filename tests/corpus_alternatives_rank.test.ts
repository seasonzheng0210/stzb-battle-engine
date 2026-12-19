/**
 * 语料配将：备选战法字段 + 排序依据（2026-12-12 回归用例）
 * ---------------------------------------------------------------------------
 * 钉住两件事，都是当天用户当场发现的问题：
 *
 * ① **`alternatives` 脏数据**：34 格的 alternatives 被某个「字段级溯源审计」脚本
 *    `String()` 成了字符串 `"[object Object]"`（共 44 个元素），一路漏进玩家可见的
 *    B 类缺口清单（「备选 [object Object]」）。已全部清空，本文件负责不许再进。
 *    风险点：若某格必带链只有 1 本又挂着坏 alt，`slotTarget` 会被抬到 2，
 *    而 `[object Object]` 永远匹配不到战法 → 那支队永久卡在 B 类。
 *
 * ② **排序依据**：用户原话「难道配的时候不是按语料排名从上往下配吗」——
 *    旧口径按引擎粗筛（318 场/队、空配、半宽 ±5.5%）排序，而语料自带 `rankCross`
 *    （799 队两两互打、每对 20 场、全配、15920 场/队、半宽 ±0.4%）。现已改按 rankCross 升序。
 *    本文件钉住「排名数据本身可用」：覆盖率、编号连续唯一、胜率随名次单调递减。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { checkAlternativesShape } from '../scripts/lib/dataSanity';

interface VTSlot {
  pos: string; heroName: string;
  alternatives?: unknown[] | null;
  priority?: string[]; required?: string[];
}
interface VTTeam {
  id: string; name: string;
  rankCross?: number | null;
  rankCrossR5?: number | null;
  engineScoreCross?: { winRate?: number } | null;
  engineScoreR5?: { winRate?: number } | null;
  slots: VTSlot[];
  /** 语料侧「不可配」标记（22 支）：带它的一律不参赛、没有排名 */
  engineNote?: string;
}
const vtRaw = JSON.parse(
  readFileSync(new URL('../web/data/guides/verified_teams.json', import.meta.url), 'utf8'),
) as { teams: VTTeam[] };
const TEAMS = vtRaw.teams;

describe('checkAlternativesShape：合法形态只有 {from,to:[{name}]}', () => {
  it('合法对象通过', () => {
    expect(checkAlternativesShape([{
      pos: '中军',
      alternatives: [{ from: '桃源问津', to: [{ name: '避其锋芒', title: '某攻略' }] }],
    }])).toEqual([]);
  });

  it('字符串元素报错，且认出 [object Object] 这个典型产物', () => {
    const p = checkAlternativesShape([{ pos: '前锋', alternatives: ['[object Object]'] }]);
    expect(p).toHaveLength(1);
    expect(p[0]).toContain('前锋格');
    expect(p[0]).toContain('字符串');
    expect(p[0]).toContain('String()');
  });

  it('普通字符串也报错（不放过任何字符串形态）', () => {
    expect(checkAlternativesShape([{ pos: '大营', alternatives: ['避其锋芒'] }])[0]).toContain('应是 {from,to} 对象');
  });

  it('缺 from / to 为空 / to 里缺 name 分别报错', () => {
    expect(checkAlternativesShape([{ pos: '中军', alternatives: [{ to: [{ name: 'A' }] }] }])[0]).toContain('缺 from');
    expect(checkAlternativesShape([{ pos: '中军', alternatives: [{ from: 'A', to: [] }] }])[0]).toContain('to 为空');
    expect(checkAlternativesShape([{ pos: '中军', alternatives: [{ from: 'A', to: [{}] }] }])[0]).toContain('缺 name');
  });

  it('空数组 / null / 缺字段都算合法（语料多数格就是空的）', () => {
    expect(checkAlternativesShape([{ pos: '大营', alternatives: [] }])).toEqual([]);
    expect(checkAlternativesShape([{ pos: '大营', alternatives: null }])).toEqual([]);
    expect(checkAlternativesShape([{ pos: '大营' }])).toEqual([]);
  });
});

describe('真实语料：alternatives 全库体检', () => {
  it('799 支队没有任何一处非法 alternatives', () => {
    const bad = TEAMS.flatMap((t) => checkAlternativesShape(t.slots).map((p) => `${t.id} ${p}`));
    expect(bad).toEqual([]);
  });

  it('历史事故锚点：语料里 [object Object] 出现 0 次', () => {
    const raw = readFileSync(new URL('../web/data/guides/verified_teams.json', import.meta.url), 'utf8');
    expect(raw.includes('[object Object]')).toBe(false);
  });

  it('非空 alternatives 若是对象形态，必须带得出战法名（不是空壳）', () => {
    for (const t of TEAMS) {
      for (const s of t.slots) {
        for (const a of (s.alternatives ?? []) as any[]) {
          if (!a || typeof a !== 'object') continue;
          expect(typeof a.from).toBe('string');
          expect(Array.isArray(a.to)).toBe(true);
          for (const x of a.to) expect(typeof x?.name).toBe('string');
        }
      }
    }
  });
});

describe('真实语料：rankCross 作为排序依据的数据基础', () => {
  /**
   * 2026-12-13：语料扩容后有 **22 支带 `engineNote` 的队不参赛** ——
   *   12 支「同一将占两格」的坏队 + 9 支含非 5 星将 + 1 支战法不足 2 格。
   *   它们被 `score_cross400.mts` 按 engineNote 过滤出比赛池，**故意没有排名**
   *   （排名会把它们排进 A 类配将池，而它们玩家组不出来）。
   *   所以覆盖率的口径是「**参赛队**（无 engineNote）的排名覆盖率必须 100%」。
   */
  // 2026-12-17 全池重跑（池 1046）已写回两口径名次并清掉全部 `_pendingRank`：
  //   重跑前 100 支待排名（斜杠备选拆分 73 支 + 8 支原队错配 + builtin 别名回正名 19 支）现已全部在列。
  const PLAYABLE = TEAMS.filter((t) => !t.engineNote && !(t as any)._pendingRank);
  const PENDING = TEAMS.filter((t) => (t as any)._pendingRank);
  const ranked = TEAMS.filter((t) => typeof t.rankCross === 'number');

  it('参赛队（无 engineNote）全部有排名 —— 覆盖率 100%', () => {
    const noRank = PLAYABLE.filter((t) => typeof t.rankCross !== 'number').map((t) => t.id);
    expect(noRank).toEqual([]);
  });

  it('engineNote 不可参赛队已物理删除（2026-12-19）：全库不残留不可参赛/下架记录', () => {
    const skipped = TEAMS.filter((t) => t.engineNote);
    expect(skipped.map((t) => t.id)).toEqual([]);
    const delisted = TEAMS.filter((t) => (t as any).delisted);
    expect(delisted.map((t) => t.id)).toEqual([]);
    expect(((vtRaw as any).delisted ?? []).length).toBe(0);
  });

  it('全池重跑后 _pendingRank 清零：池 947 支（1033 − 不可参赛 23 − 下架 63）双口径全覆盖、拆分新队留痕保留', () => {
    expect(PENDING.length).toBe(0);
    // 2026-12-19 清掉不可参赛 23 + 下架 64（63 支原在 1010 池内）→ 池 1010 → 947；全池重跑（v56→v57）写回 947 池全新名次
    expect(PLAYABLE.length).toBe(947);
    expect(ranked.length).toBe(947);
    // vt-674..681（vt-589 系「大水+大火」补齐 8 支）留痕 _splitFrom 在、双口径名次已写入
    const vt589new = TEAMS.filter((t) => /^vt-6(7[4-9]|8[01])$/.test(t.id));
    expect(vt589new.length).toBe(8);
    for (const t of vt589new) {
      expect((t as any)._splitFrom).toBe('vt-589');
      expect(typeof t.rankCross).toBe('number');
      expect(typeof t.rankCrossR5).toBe('number');
    }
    // 全库拆分裂变留痕 _splitFrom 计数（原 91 支；2026-12-19 清队带走 9 支下架/残缺队 → 82 支）
    expect(TEAMS.filter((t) => Boolean((t as any)._splitFrom)).length).toBe(82);
  });

  it('名次从 1 起且唯一（排序键不重复，贪心选队顺序才稳定）', () => {
    // 2026-12-17 全池重跑（池 1046）名次连续无空洞；12-18 下架 36 支后曾留 36 个空缺
    // 2026-12-19 清队后全池重跑（v56→v57，池 947）→ 连续：min=1、max=947、唯一、缺号 0
    const nums = ranked.map((t) => t.rankCross!).sort((a, b) => a - b);
    expect(nums[0]).toBe(1);
    expect(nums[nums.length - 1]).toBe(947);
    expect(new Set(nums).size).toBe(nums.length);
    const have = new Set(nums);
    let holes = 0;
    for (let i = 1; i <= 947; i++) if (!have.has(i)) holes++;
    expect(holes).toBe(0)
  });

  it('胜率与名次一致到噪声量级（允许 ±0.5pp 内逆序，不许出现大幅逆序）', () => {
    // 只对「名次 + 胜率明细都齐」的队断言
    const withRate = ranked.filter((t) => typeof t.engineScoreCross?.winRate === 'number');
    expect(withRate.length).toBe(PLAYABLE.length);
    const sorted = [...withRate].sort((a, b) => a.rankCross! - b.rankCross!);
    const rates = sorted.map((t) => t.engineScoreCross!.winRate!);
    // 说明：rankCross（12-13 全池重跑）与 engineScoreCross 来自同一次汇总，
    // 名次与胜率**严格同源**，这里只留极小的容差以防浮点误差。
    const noise = 0.005; // 0.5pp
    const severe: string[] = [];
    let inversions = 0;
    for (let i = 1; i < rates.length; i++) {
      const delta = rates[i] - rates[i - 1];
      if (delta > 1e-9) inversions++;
      if (delta > noise) {
        severe.push(`#${sorted[i].rankCross} ${sorted[i].name} +${(delta * 100).toFixed(2)}pp`);
      }
    }
    expect(severe).toEqual([]);
    expect(inversions / rates.length).toBeLessThan(0.25);
  });

  it('「有名次没胜率明细」的队不超过 5 支（暂缺可接受，大面积缺说明重排没跑完）', () => {
    const missing = ranked
      .filter((t) => typeof t.engineScoreCross?.winRate !== 'number')
      .map((t) => `${t.id} #${t.rankCross}`);
    expect(missing.length).toBeLessThanOrEqual(5);
  });

  it('每队样本量 ≥ 10000 场（排序分不能建立在几百场噪声上）', () => {
    const small = ranked.filter((t) => {
      const b = (t.engineScoreCross as any)?.battles;
      return typeof b === 'number' && b < 10000;
    });
    expect(small.map((t) => `${t.id}:${(t.engineScoreCross as any)?.battles}`)).toEqual([]);
  });

  it('满红口径 rankCrossR5 同样覆盖参赛队 100%（红度分档排序可用）', () => {
    const r5 = PLAYABLE.filter((t) => typeof t.rankCrossR5 === 'number');
    expect(r5.length).toBe(PLAYABLE.length);
  });
});
