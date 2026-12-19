/**
 * 语料队名规范化（单一实现，2026-12-13）
 * ---------------------------------------------------------------------------
 * 背景：语料里两套命名并存 ——
 *   · `vt-` 队（手写/语料直配层）：规范三将名，如「荀彧·贾诩·S2·郭嘉（配法10）」
 *   · `gt-` 队（LLM 解析产物层）：name 直接抄了**攻略标题**，
 *     如「率土之滨曹彰攻略：2026年版本之子·组1」「武将志·吕姬·组2」
 *   玩家在前端看到的是标题而不是队名，两套混在一起很怪。
 *
 * 统一成「三将名（配法N）」：
 *   · 三将名 = 三个 slot 的 heroName 用「·」连
 *   · 同队多套配法时按该 heroId 组合的第几套加「（配法N）」
 *   · **原攻略标题不丢** —— 仍在 `sources[0].title` 里，溯源照旧
 *
 * 赛季前缀（S2·吕布 / XP·周瑜）由 `heroDisplayName` 负责，在 `corpus_plan.mts` 装载时加；
 * 这里的落盘版本用**卡表净名**（不含赛季前缀），保证文件本身自洽、可离线读。
 */

export interface NamedSlot {
  pos: string;
  heroName: string;
  heroIds?: string[];
}

export interface NamedTeam {
  id: string;
  name: string;
  slots: NamedSlot[];
  sources?: Array<{ title?: string }>;
}

/**
 * 规范化一队的 name（就地修改）。
 * @param seq 该 heroId 组合在语料中已出现的套数序号（1 起）
 */
export function normalizeTeamName(t: NamedTeam, seq: number): void {
  const heroPart = (t.slots ?? [])
    .map((s) => String(s.heroName ?? '').replace(/[（(][^）)]*[）)]/g, '').trim())
    .filter(Boolean)
    .join('·');
  if (!heroPart) return;
  t.name = seq > 1 ? `${heroPart}（配法${seq}）` : heroPart;
}

/**
 * 批量规范化：按 heroId 组合分组，组内按出现顺序编号。
 * @param onlyPrefix 只规范化这些前缀的队（如 ['gt-']）；不传则全部规范化
 * @returns 被改动的队数
 */
export function normalizeCorpusNames(teams: NamedTeam[], onlyPrefix?: string[]): number {
  const comboSeq = new Map<string, number>();
  let changed = 0;
  for (const t of teams) {
    const ids = (t.slots ?? []).map((s) => String(s.heroIds?.[0] ?? '')).filter(Boolean);
    if (ids.length !== 3) continue;
    const key = [...ids].sort().join('·');
    const seq = (comboSeq.get(key) ?? 0) + 1;
    comboSeq.set(key, seq);
    if (onlyPrefix && !onlyPrefix.some((p) => t.id.startsWith(p))) continue;
    const before = t.name;
    normalizeTeamName(t, seq);
    if (t.name !== before) changed += 1;
  }
  return changed;
}
