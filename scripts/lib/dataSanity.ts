/**
 * 语料队伍「结构自洽」硬闸（2026-12-12 抽出）
 * ---------------------------------------------------------------------------
 * 起因（用户 2026-12-12：「语料怎么还有坏数据」）：797 支语料里有 43 支**玩家根本组不出来**——
 * 同一武将在队内占两格、同一本战法被两格同时必带、总统率超 10C。
 * 逐支回溯到原文后确认是「攻略转语料」环节把不同段落的配置拼成了一支队
 * （`_register_guide_teams.mjs` 的分组状态机只认 `pos === '大营'` 开新队，无站位时顺次填空位、零校验）。
 * 根因分析见 workspace `坏数据根因与补数可行性_20261212.md`。
 *
 * 这里把「一支队是否自洽」收敛成纯函数，供三处共用同一口径：
 *   · `scripts/corpus_plan.mts` —— 配将判定前置闸（命中即不进 A/B/C，独占 X 类）
 *   · `_register_guide_teams.mjs` —— 注册时拦截（直接内联同一逻辑；该脚本走纯 node，不能 import .ts）
 *   · `tests/corpus_data_sanity.test.ts` —— 回归，含「两处实现逐队结论一致」的漂移守卫
 *
 * ⚠️ 三条判据只看**结构**，不看原文措辞，因此不会误伤「合法的替将变种」
 *    （替将 = 某格换了别的武将，三将仍然互不相同）。
 * ⚠️ 统率取**卡库** cost（heroes.json），不取语料 `slot.cost` —— 后者有 49 条陈旧值
 *    （荀彧 3.5C 而卡库 3C），拿它判会把合法队误杀。
 */

/** 命中类型 */
export type SanityCode =
  /** 队内同一武将占两格（含两格 heroIds 候选有交集） */
  | 'DUP_HERO'
  /** 队内同一本「必带」战法被两格同时要求（priority + required；alternatives 是备选，重叠不算错） */
  | 'DUP_SKILL'
  /** 三将统率之和 > 上限 */
  | 'OVER_COST';

export interface SanityProblem {
  code: SanityCode;
  /** 给玩家/日志看的中文说明 */
  detail: string;
}

/** 语料单格里本闸门用到的字段 */
export interface SanitySlot {
  pos?: string;
  heroIds?: readonly string[] | null;
  priority?: readonly string[] | null;
  required?: readonly string[] | null;
  /**
   * 备选下替（`{from, to}` 或纯名字）。本闸门**显式不看**它 ——
   * 「A 可换 B」是原文常态，跨格重叠不算抢战法。字段在此声明只为让调用方
   * 直接传语料原对象，不必先剥字段。
   */
  alternatives?: readonly unknown[] | null;
}

export interface SanityOptions {
  /** 武将 id → 统率（必须来自卡库，不是语料 slot.cost） */
  costOf: (heroId: string) => number;
  /** 统率上限，缺省 10C */
  maxCost?: number;
}

/**
 * 检查一支队是否自洽。返回空数组 = 通过。
 * 一支队可能同时命中多条，全部返回（便于报告里一次说清）。
 */
export function checkTeamSanity(slots: readonly SanitySlot[], opts: SanityOptions): SanityProblem[] {
  const maxCost = opts.maxCost ?? 10;
  const problems: SanityProblem[] = [];

  // ① 同一武将占两格：两格 heroIds 候选集有交集即算（语料格的 heroIds 是「该格可用版本」，
  //    有交集 = 玩家能用同一张卡填两格）。纯按 heroIds[0] 比会漏掉多版本格。
  const seen = new Map<string, number>();
  for (let i = 0; i < slots.length; i++) {
    const ids = [...new Set((slots[i].heroIds ?? []).map(String))];
    const clash = ids.find((id) => seen.has(id));
    if (clash) {
      const first = seen.get(clash)!;
      problems.push({
        code: 'DUP_HERO',
        detail: `${slots[first].pos ?? `第${first + 1}格`} 与 ${slots[i].pos ?? `第${i + 1}格`} 是同一武将（${clash}）`,
      });
    }
    for (const id of ids) if (!seen.has(id)) seen.set(id, i);
  }

  // ② 同一本必带战法跨格重复：alt 是「可选下替」，跨格重叠属正常（原文常写「A 可换 B」）。
  const skillOwner = new Map<string, string>();
  for (const s of slots) {
    const hard: string[] = [
      ...((s.priority ?? []) as readonly string[]),
      ...((s.required ?? []) as readonly string[]),
    ].filter((n) => typeof n === 'string' && n.trim());
    for (const name of new Set(hard)) {
      const prev = skillOwner.get(name);
      if (prev !== undefined && prev !== (s.pos ?? '')) {
        problems.push({ code: 'DUP_SKILL', detail: `【${name}】被 ${prev} 与 ${s.pos ?? '?'} 两格同时必带` });
      } else if (prev === undefined) {
        skillOwner.set(name, s.pos ?? '?');
      }
    }
  }

  // ③ 总统率超限（取卡库统率；同格多版本取最低那版 —— 玩家总能选便宜的那版）
  let cost = 0;
  for (const s of slots) {
    const ids = (s.heroIds ?? []).map(String);
    if (!ids.length) continue;
    cost += Math.min(...ids.map((id) => opts.costOf(id)));
  }
  if (cost > maxCost + 1e-6) {
    problems.push({ code: 'OVER_COST', detail: `三将统率合计 ${round1(cost)}C > ${maxCost}C` });
  }

  return problems;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * `alternatives`（备选战法）字段合法性校验 —— 2026-12-12 加。
 * ---------------------------------------------------------------------------
 * 起因：语料里 34 格的 alternatives 存成了字符串 `"[object Object]"`（共 44 个元素），
 * 是某个「字段级溯源审计」脚本把 `{from, to:[{name,...}]}` 对象 `String()` 了一次的产物。
 * 后果：脏字符串一路漏进玩家可见的 B 类缺口清单（「备选 [object Object]」）。
 * 更远的风险：若某格必带链只有 1 本又挂着这条坏 alt，`slotTarget` 会被抬到 2，
 * 而 `[object Object]` 永远匹配不到战法 → 那支队**永久卡在 B 类**。
 *
 * 合法形态（唯一）：`{ from: string, to: [{ name: string, ... }] }`。字符串一律非法。
 * 供两处共用：`_register_guide_teams.mjs`（写盘前拒绝）、`scripts/corpus_plan.mts`（读入时告警）。
 */
export function checkAlternativesShape(slots: readonly SanitySlot[]): string[] {
  const problems: string[] = [];
  for (const s of slots) {
    const tag = `${s.pos ?? '?'}格`;
    for (const a of (s.alternatives ?? []) as readonly unknown[]) {
      if (typeof a === 'string') {
        problems.push(
          `${tag}：alternatives 里是字符串「${a}」——应是 {from,to} 对象` +
          (a === '[object Object]' ? '（对象被 String() 转坏的典型产物）' : ''),
        );
        continue;
      }
      if (!a || typeof a !== 'object') {
        problems.push(`${tag}：alternatives 元素既不是对象也不是字符串（${String(a)}）`);
        continue;
      }
      const o = a as { from?: unknown; to?: unknown };
      if (typeof o.from !== 'string' || !o.from.trim()) problems.push(`${tag}：alternatives 缺 from（原战法名）`);
      const to = Array.isArray(o.to) ? o.to : [];
      if (!to.length) problems.push(`${tag}：alternatives 的 to 为空（from=${String(o.from)}）`);
      for (const t of to) {
        const n = (t as { name?: unknown } | null)?.name;
        if (typeof n !== 'string' || !n.trim()) problems.push(`${tag}：alternatives.to 里缺 name（from=${String(o.from)}）`);
      }
    }
  }
  return problems;
}
