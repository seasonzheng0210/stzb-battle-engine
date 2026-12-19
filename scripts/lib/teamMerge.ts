/**
 * 同队多配法的归并判定（2026-12-12，用户口径）
 * ---------------------------------------------------------------------------
 * 用户思路：把「一支队」的判定单位从「武将组合」升级为「武将组合 × 战法组合」——
 *   同一支队有几种配法，就存几条记录；同一套配法的不同攻略互相补字段；完全重复才去重。
 *
 * 判定规则（已与用户确认）：
 *   ① 战法链顺序敏感 —— `priority` 是「首选/次选」排位链，顺序不同即视为不同配法
 *   ② 战法同、宝物不同 → 合并（宝物是同一套配法的细节差异，不是新配法）
 *   ③ 去重时先补字段、再删低分（纯按分数删会丢字段）
 *   ④ 【2026-12-12 追加】战法**集合相同但排序不同** → 看评分：
 *      · 评分一致（winRate 差值 ≤ 半宽之和，统计上分不出胜负）→ 视为同一套，去重留一条
 *      · 评分不一致 → 淘汰评分低的那条，留高分
 *      · 任一方无评分（新配法还没跑循环赛）→ 标记「待评分」，暂不淘汰、共存保留，
 *        等跑完循环赛有 winRate 后再按上述口径执行
 *      （半宽 = `engineScore.halfWidth`，循环赛 15960 场半宽约 ±0.4%，两条合起来 ±0.8%）
 *
 * 本模块只做「判定 + 归并」，不做搜索/抓取（搜索层单独做，输入是已抽取好的候选记录）。
 * 每支队/每格的字段补全都要求逐字段保留出处（走语料现有的 `suggest.*.source` / `_src`）。
 */

/** 一支队的一个格子：与语料 slot 结构对齐，但字段可缺（搜不全时留 null，不填默认值） */
export interface CandidateSlot {
  pos: string;
  heroName: string;
  /** 该格战法排位链（顺序敏感）。搜不到就 []，不填占位。 */
  skills: string[];
  points?: string | null;
  treasure?: { name?: string | null; affix?: string | null; source?: string | null } | null;
  secondaryTroop?: string | null;
  traits?: string[] | null;
}

/** 一篇攻略抽出来的候选队 */
export interface CandidateTeam {
  heroNames: [string, string, string];
  slots: CandidateSlot[];
  source: { title?: string | null; url?: string | null; how?: string | null };
  rankCross?: number | null;
  confidence?: string | null;
  /** 循环赛评分（缺省 = 还没跑循环赛，无评分可比，见 classify 的「待评分」口径） */
  score?: { winRate: number; halfWidth: number } | null;
}

/** 武将组合键：三将名排序后拼接（「同一支队」的判据） */
export function heroKey(names: readonly string[]): string {
  return [...names].sort().join('·');
}

/** 配法键：武将组合键 + 每格战法链（顺序敏感，「同一套配法」的判据） */
export function buildKey(team: CandidateTeam): string {
  const skillChains = team.slots
    .map((s) => (s.skills ?? []).join('+'))
    .join(' / ');
  return `${heroKey(team.heroNames)}::${skillChains}`;
}

/**
 * 两支队是否「同一套配法」：
 * 武将组合相同 且 每格战法链按顺序完全相同（格与格之间按 pos 对齐）。
 * 战法链不同 → 不同配法；战法链相同 → 同配法（宝物/加点等差异走字段合并，见 mergeField）。
 */
export function isSameBuild(a: CandidateTeam, b: CandidateTeam): boolean {
  if (heroKey(a.heroNames) !== heroKey(b.heroNames)) return false;
  if (a.slots.length !== b.slots.length) return false;
  const byPos = (t: CandidateTeam) =>
    new Map(t.slots.map((s) => [s.pos, s]));
  const ma = byPos(a);
  const mb = byPos(b);
  if (ma.size !== mb.size) return false;
  for (const [pos, sa] of ma) {
    const sb = mb.get(pos);
    if (!sb || sb.heroName !== sa.heroName) return false;
    const ka = (sa.skills ?? []).join('+');
    const kb = (sb.skills ?? []).join('+');
    if (ka !== kb) return false;
  }
  return true;
}

/**
 * 两支队是否「战法集合相同」（忽略每格战法的顺序，只比集合）。
 * 用于识别「战法一样、只是作者把顺序写反了」的情况——这种不再机械判两套，而是走评分比较（见 classify 规则④）。
 * 格与格之间仍按 pos 对齐；每格战法按「无重复集合」比较（顺序无关）。
 */
export function isSameSkillSet(a: CandidateTeam, b: CandidateTeam): boolean {
  if (heroKey(a.heroNames) !== heroKey(b.heroNames)) return false;
  if (a.slots.length !== b.slots.length) return false;
  const byPos = (t: CandidateTeam) => new Map(t.slots.map((s) => [s.pos, s]));
  const ma = byPos(a);
  const mb = byPos(b);
  if (ma.size !== mb.size) return false;
  for (const [pos, sa] of ma) {
    const sb = mb.get(pos);
    if (!sb || sb.heroName !== sa.heroName) return false;
    const setA = [...new Set(sa.skills ?? [])].sort();
    const setB = [...new Set(sb.skills ?? [])].sort();
    if (setA.join('+') !== setB.join('+')) return false;
  }
  return true;
}

/** 两条评分是否「统计上分不出胜负」：winRate 差值 ≤ 半宽之和（约 ±0.8%）。 */
export function scoresTie(a: { winRate: number; halfWidth: number }, b: { winRate: number; halfWidth: number }): boolean {
  return Math.abs(a.winRate - b.winRate) <= (a.halfWidth + b.halfWidth);
}

/** 某字段是否「空」（空 = 可被另一条记录的同一字段补全） */
function isEmpty(v: unknown): boolean {
  return v == null || v === '' || (Array.isArray(v) && v.length === 0) ||
    (typeof v === 'object' && Object.keys(v as object).length === 0);
}

/**
 * 把 `src` 独有的、非空字段补进 `dst`（同格同字段）。返回补了哪些字段，用于审计。
 * 只补「dst 缺失」的字段；dst 已有值则保留 dst 原值（不覆盖，冲突留给上层人工裁定）。
 */
export function mergeField(dst: CandidateSlot, src: CandidateSlot): string[] {
  const moved: string[] = [];
  const keys: (keyof CandidateSlot)[] = ['points', 'treasure', 'secondaryTroop', 'traits'];
  for (const k of keys) {
    if (isEmpty((dst as any)[k]) && !isEmpty((src as any)[k])) {
      (dst as any)[k] = (src as any)[k];
      moved.push(`${dst.pos}${dst.heroName}.${String(k)}`);
    }
  }
  return moved;
}

/**
 * 分流：给一个已抽取的候选队，判定它相对现有记录该做什么。
 * 返回动作 + 命中到的现有记录（若命中）。
 */
export type MergeAction =
  | { kind: 'new' } // 武将组合没见过 → 新建
  | { kind: 'new-build'; heroOf: CandidateTeam } // 武将同、战法链不同 → 新建配法 + 登记共存
  | { kind: 'merge'; into: CandidateTeam } // 武将同、战法链同 → 字段合并
  | { kind: 'duplicate'; into: CandidateTeam } // 武将同、战法链同、无新字段 → 去重（留高分）
  | { kind: 'tie-drop'; into: CandidateTeam; drop: CandidateTeam } // 战法集合同、顺序不同、评分一致 → 同套去重（into 保留）
  | { kind: 'keep-higher'; into: CandidateTeam; drop: CandidateTeam } // 战法集合同、顺序不同、评分不同 → 淘汰低分
  | { kind: 'pending-score'; against: CandidateTeam }; // 战法集合同、顺序不同、任一方无评分 → 待评分暂共存

export function classify(candidate: CandidateTeam, existing: CandidateTeam[]): MergeAction {
  const sameHeroes = existing.filter((e) => heroKey(e.heroNames) === heroKey(candidate.heroNames));
  if (sameHeroes.length === 0) return { kind: 'new' };

  const sameBuild = sameHeroes.filter((e) => isSameBuild(e, candidate));
  if (sameBuild.length > 0) {
    // 战法链完全相同：看有没有字段可补
    const target = sameBuild[0];
    let hasNew = false;
    for (const cs of candidate.slots) {
      const ts = target.slots.find((s) => s.pos === cs.pos);
      if (!ts) continue;
      for (const k of ['points', 'treasure', 'secondaryTroop', 'traits'] as const) {
        if (!isEmpty((cs as any)[k]) && isEmpty((ts as any)[k])) { hasNew = true; break; }
      }
      if (hasNew) break;
    }
    return hasNew ? { kind: 'merge', into: target } : { kind: 'duplicate', into: target };
  }

  // 战法链不同，但战法集合相同（顺序不同）→ 评分分流（规则④）
  const sameSet = sameHeroes.filter((e) => isSameSkillSet(e, candidate));
  if (sameSet.length > 0) {
    const target = sameSet[0];
    const a = candidate.score;
    const b = target.score;
    // 任一方无评分 → 待评分，暂不淘汰（共存保留，等循环赛后再执行）
    if (!a || !b) return { kind: 'pending-score', against: target };
    // 评分一致 → 同套，去重（保留 target，字段可补走 merge 语义）
    if (scoresTie(a, b)) return { kind: 'tie-drop', into: target, drop: candidate };
    // 评分不同 → 淘汰低分
    return a.winRate > b.winRate
      ? { kind: 'keep-higher', into: candidate, drop: target }
      : { kind: 'keep-higher', into: target, drop: candidate };
  }

  // 武将同、战法集合也不同 → 真·不同配法，新建 + 登记共存
  return { kind: 'new-build', heroOf: sameHeroes[0] };
}
