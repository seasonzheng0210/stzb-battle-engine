/**
 * 语料格 ↔ 武将卡：阵营/兵种对齐（2026-12-12 抽出）
 * ---------------------------------------------------------------------------
 * 起因（真踩过的 bug）：`scripts/corpus_plan.mts` 曾把语料 `slot.troop`（中文「骑/步/弓」）
 * 与 `web/data/heroes.json` 的 `troopType`（英文 `cavalry/infantry/archer`）**直接原文比较**，
 * 两边词表完全不相交 → 每一格都判「缺将」→ 任何号档输出恒为「A 0 ｜ C 缺 797」，
 * 网页端调的是同一条脚本，一起废（2026-12-05 引入，12-12 修）。
 *
 * 这里把口径收敛成一个纯函数，配 `tests/corpus_slot_align.test.ts` 回归用例：
 *   · 兵种值先经 `troopChar()` 归一（英文官方键 → 中文单字；已是中文/未知值原样返回）
 *   · 阵营字段两库同名同值，直接比
 *   · 语料格缺省某字段 = 该维度不约束
 *
 * ⚠️ `TROOP_CHAR` 与 `web/heroes.ts` 里的同名常量必须一致（前者给 Node 脚本用，后者给浏览器用），
 *    回归用例里有一条专门钉住这份漂移。
 */

/** 兵种 → 单字（与 web/heroes.ts 的 TROOP_CHAR 保持一致） */
export const TROOP_CHAR: Record<string, string> = { cavalry: '骑', infantry: '步', archer: '弓' };

/** 兵种值归一：英文官方键 → 中文单字；已是中文（或库外未知值）原样返回 */
export function troopChar(v: unknown): string {
  const s = String(v ?? '');
  return TROOP_CHAR[s] ?? s;
}

/** 语料 slot 里参与对齐的两个字段 */
export interface SlotSpec {
  faction?: string | null;
  troop?: string | null;
}

/** 武将卡上参与对齐的两个字段（heroes.json 原始记录即可直接传） */
export interface HeroTags {
  faction?: unknown;
  troopType?: unknown;
}

/**
 * 语料格标注（阵营·兵种）与该武将卡是否对齐。
 * 卡不存在 → false（宁可报缺将，也不能拿空记录当命中）。
 */
export function heroMatchesSlot(spec: SlotSpec, hero: HeroTags | null | undefined): boolean {
  if (!hero) return false;
  if (spec.faction && String(hero.faction ?? '') !== spec.faction) return false;
  if (spec.troop && troopChar(hero.troopType) !== troopChar(spec.troop)) return false;
  return true;
}
