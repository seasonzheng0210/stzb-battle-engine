/**
 * 配将 Agent · **攻略驱动的候选推演器**（2026-10-29 新增）
 * ---------------------------------------------------------------------------
 * 解决的问题（用户原话：「你这自由组合太坑了吧，你得从武将攻略和体系攻略中
 * 去推演。之前 ai 配将对应的那些工具一个都没用到吗」）：
 *
 *   原来的候选来源只有两条：
 *     ① `OFFICIAL_LINEUPS`（lineups.ts，**只有 11 支**）—— 用户 22 将的 box
 *        展开下替后只凑得出 **1 个体系（鬼吕流氓）**；
 *     ② `buildTeams` 自由枚举 —— 于是第 2、3 队变成「郭嘉/许褚/卫瓘」这种
 *        在攻略语料里**共现 0 次**的散装队。
 *
 *   ⚠️ 而仓库里**躺着 270 支攻略抽取队**（`web/data/guides/lineup_candidates.json`，
 *     从 674 篇攻略语料规则抽取，带 grade / 站位 / 战法 / 原文句子）和
 *     **73 支 shortlist**（`lineup_shortlist.json`，同样带证据）——
 *     这两份资产此前**只服务知识库问答，配将链路一次都没读过**。
 *
 * 本模块把它们接进配将：
 *   1. 汇总全部攻略队（去重、归一）
 *   2. 按 box 命中数过滤：**3/3 全中 → 直接钉死；2/3 → 第三将从「与这两将
 *      在攻略里共现过、且 box 内可用」的将里挑**（这就是攻略推演，不是自由组合）
 *   3. 排序：命中数 → 攻略品级 → 攻略战法在 box 内的命中数 → 语料热度
 *   4. 每个候选都带**出处**（攻略标题 + URL + 原句），输出里必须展示
 */
import { readFileSync } from 'node:fs';
import { getHeroById } from '../../web/heroes';
import { SKILL_REGISTRY } from '../../src/data/skills';
import { skillIdByName } from './lineups';

/** 攻略队（归一后的中间形态） */
interface RawGuideTeam {
  heroes: string[];
  count: number;
  docs: number;
  grade: string;
  positions: (string | null)[];
  /** 攻略原配战法（按 大营/中军/前锋） */
  skills: string[][];
  title: string;
  url: string;
  lines: string[];
}

/** 排序用的品级分 */
const GRADE_SCORE: Record<string, number> = { S: 4, A: 3, B: 2, C: 1, D: 0 };

let cache: RawGuideTeam[] | null = null;
/** 武将攻略卡的「常见队友」表：将名 → 队友名 → 攻略共现次数（`web/data/guides/cards.json`） */
let teammateCache: Map<string, Map<string, number>> | null = null;

/**
 * 读 hero 攻略卡的 `fields.commonTeammates`。
 *
 * ★ 这是「从**武将攻略**推演」的正解（2026-10-29）：
 *   阵容共现图只统计**三将齐全**的条目，用户 box 缺的将（张机/张宁/贾诩…）
 *   恰是共现高频第三将，于是 box 内几乎推不出第三将。
 *   而 hero 卡的 `commonTeammates` 是**按武将**统计的攻略画像（137 张卡），
 *   覆盖「这员将常跟谁一队」，不受「三将是否齐全」限制。
 */
function loadTeammateGraph(): Map<string, Map<string, number>> {
  if (teammateCache) return teammateCache;
  const m = new Map<string, Map<string, number>>();
  try {
    const j = JSON.parse(readFileSync('web/data/guides/cards.json', 'utf8')) as {
      cards?: Array<Record<string, unknown>>;
    };
    const cards = j.cards ?? [];
    for (const c of cards) {
      if (c.type !== 'hero') continue;
      const name = String(c.name);
      const fields = (c.fields ?? {}) as Record<string, unknown>;
      const mates = (fields.commonTeammates ?? []) as Array<Record<string, unknown>>;
      const inner = new Map<string, number>();
      for (const t of mates) {
        const tn = String(t.name);
        if (!tn) continue;
        inner.set(tn, Number(t.n ?? 1));
      }
      m.set(name, inner);
    }
  } catch {
    /* 卡库缺失 → 只用阵容共现图 */
  }
  teammateCache = m;
  return m;
}

/** 读全部攻略队（shortlist + candidates 的 teams + **pairs**，带缓存） */
function loadGuideTeams(): RawGuideTeam[] {
  if (cache) return cache;
  const out: RawGuideTeam[] = [];
  /**
   * 已收录的组合 key → 该 key 的**共现次数**。
   *
   * ⚠️ 用次数而不是布尔值（2026-10-29 修）：
   *   原来 teams 和 pairs 共用一个 `seen: Set`，谁先到谁占位。
   *   实测踩到：`candidates.teams` 里有 3 条**两将**的「荀彧/郭嘉」count=1
   *   （低质量，来自只点两将的攻略条目），把 `pairs` 里
   *   **count=77 / 33 篇**的高质量共现记录挡住了 ——
   *   于是「荀彧+郭嘉」这个 box 内第一共现对，只剩 count=1 的弱信号，
   *   排序时被压到很后面。
   *   现在：**同 key 取 count 更大的那条**（次数 = 攻略语料里的真实热度）。
   */
  const seenCount = new Map<string, number>();
  /** 同 key 但条目类型不同 → 保留两条（teams 带战法/站位，pairs 带共现次数） */
  const seenKind = new Set<string>();
  const files = ['web/data/guides/lineup_shortlist.json', 'web/data/guides/lineup_candidates.json'];
  for (const f of files) {
    let j: {
      teams?: Array<Record<string, unknown>>;
      /** ★ 两将共现对（2766 对）—— 主力信号，见下 */
      pairs?: Array<Record<string, unknown>>;
    };
    try {
      j = JSON.parse(readFileSync(f, 'utf8')) as {
        teams?: Array<Record<string, unknown>>;
        pairs?: Array<Record<string, unknown>>;
      };
    } catch {
      continue;
    }
    for (const t of j.teams ?? []) {
      const names = (t.heroes ?? []) as string[];
      if (names.length < 2) continue;
      const best = (t.best ?? {}) as Record<string, unknown>;
      const grade = String((best.grade as string) ?? (t.grade as string) ?? 'D');
      const skills = ((best.skills ?? t.skills ?? []) as unknown[]).map((row) =>
        Array.isArray(row) ? row.map((x) => String(x)) : [],
      );
      const key = [...names].sort().join('|');
      const cnt = Number(t.count ?? 1);
      const kindKey = `team:${key}`;
      const prev = seenCount.get(kindKey);
      // 同 key 已有更好的（次数更高）→ 丢掉这条
      if (prev !== undefined && prev >= cnt) continue;
      if (prev !== undefined) {
        // 用更好的替换掉已收录的那条
        const idx = out.findIndex((x) => x.heroes.slice().sort().join('|') === key);
        if (idx >= 0) out.splice(idx, 1);
      }
      seenCount.set(kindKey, cnt);
      seenKind.add(kindKey);
      out.push({
        heroes: names.map((n) => String(n)),
        count: cnt,
        docs: Number(t.docs ?? 1),
        grade,
        positions: ((best.positions ?? t.positions ?? []) as unknown[]).map((p) => (p ? String(p) : null)),
        skills,
        title: String((best.title as string) ?? (t.title as string) ?? ''),
        url: String((best.url as string) ?? (t.url as string) ?? ''),
        lines: ((best.lines ?? t.lines ?? []) as unknown[]).slice(0, 3).map((x) => String(x)),
      });
    }
    /**
     * ★★ **pairs（两将共现对）必须也进候选源**（2026-10-29 修一个真缺陷）。
     *
     * 原来只读 `teams`（三将齐全的条目）。实测：
     *   · `lineup_candidates.json` 的 `teams` 有 1939 支，但**落在用户 box 里的
     *     只有 36 支**，其中 25 支还是 D 级（纯共现、无战法）；
     *   · `pairs` 有 **2766 对**，其中 **105 对**落在 box 里，
     *     头名「荀彧 + 郭嘉」**77 次 / 33 篇**，「赵云 + 刘备」73 次 / 40 篇。
     *
     * 攻略原话常常只讲**两将搭配**（「许褚配曹仁」），第三将留给读者补 ——
     * 这正是配将要解的问题。只读 teams 等于把主力信号全丢了。
     *
     * ⚠️ pairs 条目没有战法/站位（`skills` 为空、`positions` 为 null），
     *    它们只提供「这两人确实该一起」的**骨架信号**。
     */
    for (const p of j.pairs ?? []) {
      const names = (p.heroes ?? []) as string[];
      if (names.length !== 2) continue;
      /**
       * ★ **pairs 用独立 key 空间**（2026-10-29）。
       *
       * 原来 pairs 与 teams 共用 `seen`，于是 teams 里那条 count=1 的
       * 「荀彧/郭嘉」把 pairs 里 count=77 的同 key 记录挡掉了。
       * 现在两边分开去重、各自取 count 最高的那条 ——
       * **两将共现的次数就是攻略热度**，是这个候选最值钱的信号，不能被弱条目覆盖。
       */
      const key = [...names].sort().join('|');
      const kindKey = `pair:${key}`;
      const cnt = Number(p.count ?? 1);
      const prev = seenCount.get(kindKey);
      if (prev !== undefined && prev >= cnt) continue;
      if (prev !== undefined) {
        const idx = out.findIndex((x) => x.heroes.length === 2 && x.heroes.slice().sort().join('|') === key);
        if (idx >= 0) out.splice(idx, 1);
      }
      seenCount.set(kindKey, cnt);
      seenKind.add(kindKey);
      /**
       * pairs 的 `best` 也有出处：`{title, url, line}`（提取器留的原文句）。
       * ⚠️ `line` 是**单数**（不是 teams 的 `lines` 数组）—— 这里要包成数组。
       */
      const pb = (p.best ?? {}) as Record<string, unknown>;
      const n = cnt;
      out.push({
        heroes: names.map((x) => String(x)),
        count: n,
        docs: Number(p.docs ?? 1),
        // pairs 没有 grade；但共现次数本身就是可信度 → 用次数映射一个「虚拟品级」
        grade: n >= 10 ? 'A' : n >= 3 ? 'B' : 'C',
        positions: [],
        skills: [],
        title: String((pb.title as string) ?? ''),
        url: String((pb.url as string) ?? ''),
        lines: pb.line ? [String(pb.line)] : [],
      });
    }
  }
  cache = out;
  return out;
}

/** 一个「攻略驱动」的配将候选 */
export interface GuideCandidate {
  /** 体系标识（攻略里的将名组合） */
  key: string;
  /** box 内命中的将 id（2 或 3 个） */
  heroIds: string[];
  /** 缺几个将（0 = 攻略队能原样成军） */
  missing: number;
  /** 缺的那一格：box 内、且与命中将在攻略里共现过的候选将（按共现次数排） */
  thirdOptions: string[];
  /** 攻略原配战法（名 → id；**未过 box 过滤**，交给引擎混合版处理） */
  guideSkills: string[][];
  positions: (string | null)[];
  /**
   * ★ **逐槽位结构**（2026-10-29 补，修一个隐蔽错位）：
   *
   * `heroIds` 只装**命中**的将（2 或 3 个），而 `guideSkills` / `positions`
   * 是按攻略原文的**全部槽位**存的（3 行，含缺将那格）。两者**下标不对齐** ——
   * 缺将在第 2 格时，`guideSkills[1]` 是那个缺席将的战法，不是第 2 个命中将的。
   * 直接把 `heroIds` 和 `guideSkills` 塞给引擎，战法就全配错人了。
   * 所以这里把「槽位 → {将, 战法, 站位}」显式列出来，由调用方按槽位重组。
   */
  slots: Array<{ name: string; heroId: string | null; skills: string[]; position: string | null }>;
  /** 攻略品级 */
  grade: string;
  /** 排序分 */
  score: number;
  /** 出处：攻略标题 */
  source: string;
  url: string;
  /** 原文证据（最多 3 句） */
  evidence: string[];
  /** 攻略战法在 box 内的命中数（越多越可执行） */
  skillHit: number;
}

/**
 * 按 box 推出**攻略驱动的候选队**。
 *
 * @param boxHeroIds 用户拥有的五星（**已扣掉本局前面队伍用掉的**）
 * @param opts.minHit 最低命中数（默认 2）
 * @param opts.limit 最多返回多少个（默认 8）
 */
export function suggestGuideCandidates(
  boxHeroIds: Set<string>,
  opts: { minHit?: number; limit?: number; maxPerHero?: number } = {},
): GuideCandidate[] {
  const minHit = opts.minHit ?? 2;
  const limit = opts.limit ?? 8;
  const boxNames = new Set<string>();
  const idByNameLocal = new Map<string, string[]>();
  for (const id of boxHeroIds) {
    const h = getHeroById(id) as unknown as { name?: string } | undefined;
    const n = h?.name;
    if (!n) continue;
    boxNames.add(n);
    if (!idByNameLocal.has(n)) idByNameLocal.set(n, []);
    idByNameLocal.get(n)!.push(id);
  }

  const teams = loadGuideTeams();
  /**
   * 「两将共现 → 第三将」的攻略图：key = 排序后的两名，value = 第三名 → 共现次数。
   *
   * ★ 两种边都要（2026-10-29）：
   *   ① **三将齐全**的条目（teams）：A|B|C 同时出现 → A|B 的第三将是 C
   *   ② **两将共现对**（pairs）：A|B 共现但第三将未知 → 这条边本身说明
   *      「A 和 B 该一起」，权重用共现次数。
   * 之前只建 ①，而 pairs 恰恰是攻略的主力信号（2766 对 vs teams 1939 支，
   * 但**落在 box 里的只有 36 支 teams，pairs 却有 105 对**）。
   */
  const cooccur = new Map<string, Map<string, number>>();
  const pairEdge = new Map<string, number>();
  for (const t of teams) {
    if (t.heroes.length === 2) {
      // 两将共现边：记「这两人该一起」的强度
      const k2 = [...t.heroes].sort().join('|');
      pairEdge.set(k2, (pairEdge.get(k2) ?? 0) + t.count);
      continue;
    }
    if (t.heroes.length !== 3) continue;
    for (let i = 0; i < 3; i += 1) {
      for (let j = i + 1; j < 3; j += 1) {
        const third = t.heroes[3 - i - j];
        const key = [t.heroes[i], t.heroes[j]].sort().join('|');
        if (!cooccur.has(key)) cooccur.set(key, new Map());
        const m = cooccur.get(key)!;
        m.set(third, (m.get(third) ?? 0) + t.count);
      }
    }
  }

  const out: GuideCandidate[] = [];
  for (const t of teams) {
    const names = t.heroes.length >= 3 ? t.heroes.slice(0, 3) : t.heroes.slice(0, 2);
    /**
     * 命中：攻略里的每个将名，在 box 里有没有对应 id。
     *
     * ⚠️ **同名多版本必须只取第一个 id**（2026-10-29 实测踩到）：
     *   `idByNameLocal` 是「将名 → 该名全部 id」（吕布 = h3/h479/h10…），
     *   原来直接 `resolved.flat()` 展平 → 一支三将队变成 **5 个 id**
     *   （实测输出「张机/孙权/吕布/吕布/吕布」）。
     *   后果：① `hitIds.length` 判断失真；② 引擎的「正好 3 个不同 heroId」硬规则
     *   被这支队破掉 → 整支被丢；③ 显示层出现重复将名。
     *
     * 口径与引擎 `resolveLineup` 一致：**取第一个可用 id**（候选数组顺序即优先级）。
     */
    const resolved: Array<string | null> = names.map((n) => idByNameLocal.get(n)?.[0] ?? null);
    const hit = resolved.reduce((a, id) => a + (id ? 1 : 0), 0);
    /**
     * ★ 攻略库里有大量**只点了两将**的条目（`lineup_candidates.json` 的共现对，
     *   如「孙权/关银屏」「郝昭/关银屏」）—— 这是**故意**的：攻略常常只讲两将搭配，
     *   第三将让读者自己补。所以两将全中就等于「命中 2/3」，第三将走共现图。
     *   ⚠️ 别把它当 3/3：第一版就是这么错的，`forcedTeams` 只塞 2 个 id → 组不出队。
     */
    const isPair = names.length === 2;
    if (isPair ? hit < 2 : hit < minHit) continue;
    const missing = isPair ? 1 : 3 - hit;

    const hitIds = resolved.filter((x): x is string => Boolean(x));
    if (hitIds.length < 2) continue;

    // 第三将：与命中将在攻略里共现过、且在 box 内（按攻略共现次数降序）
    const thirdOptions: string[] = [];
    if (missing > 0) {
      const seenId = new Set<string>(hitIds);
      const weight = new Map<string, number>();
      const bump = (id: string, w: number): void => {
        weight.set(id, (weight.get(id) ?? 0) + w);
      };
      // ① 阵容共现图（三将齐全的攻略条目）
      for (const a of hitIds) {
        for (const b of hitIds) {
          if (a === b) continue;
          const na = (getHeroById(a) as unknown as { name?: string })?.name ?? '';
          const nb = (getHeroById(b) as unknown as { name?: string })?.name ?? '';
          if (!na || !nb) continue;
          const m = cooccur.get([na, nb].sort().join('|'));
          if (!m) continue;
          for (const [thirdName, c] of m) {
            const id = idByNameLocal.get(thirdName)?.[0];
            if (id) bump(id, c * 2);
          }
        }
      }
      // ② **武将攻略卡的常见队友**（按武将统计，不受三将齐全限制）
      const tg = loadTeammateGraph();
      for (const id of hitIds) {
        const n = (getHeroById(id) as unknown as { name?: string })?.name ?? '';
        const mates = tg.get(n);
        if (!mates) continue;
        for (const [mateName, c] of mates) {
          const mid = idByNameLocal.get(mateName)?.[0];
          if (mid) bump(mid, c);
        }
      }
      thirdOptions.push(
        ...[...weight.entries()]
          .filter(([id]) => !seenId.has(id))
          .sort((x, y) => y[1] - x[1])
          .map(([id]) => id),
      );
    }

    const guideSkills: string[][] = t.skills.map((row) =>
      row.map((nm) => skillIdByName(nm) ?? '').filter(Boolean),
    );
    const skillHit = guideSkills.flat().length;

    /**
     * 排序分。
     *
     * ⚠️ **pairs 与 teams 必须用不同的量纲**（2026-10-29 修）：
     *   原来 `hit * 10` 让**任何 3/3 命中**压过**任何 2/3 命中** ——
     *   但 box 内 36 支 3/3 里 25 支是 D 级（纯共现、无战法），
     *   而「荀彧+郭嘉」77 次/33 篇这种**高频两将共现**的信号强度远超它们。
     *   实测后果：候选列表被刘备系（box 内共现最广）垄断，前 14 席全是 3/3 刘备队。
     *
     * 现在的量纲：
     *   · **命中数**只给 3/3 一点优势（+6），不再是压倒性优势
     *   · **共现次数**用 `log2` 计入（上限 6）—— 「荀彧+郭嘉」77 次拿满，
     *     D 级共现队 1 次只拿 0.3
     *   · **攻略战法命中数**额外加权（有原文战法 = 攻略质量更高）
     *   · **第三将候选数**小幅加权（推演空间大）
     */
    const score =
      hit * 6 +
      (GRADE_SCORE[t.grade] ?? 0) * 2 +
      Math.min(6, Math.log2(1 + t.count)) +
      Math.min(4, skillHit * 1.5) +
      Math.min(3, thirdOptions.length * 0.5);

    out.push({
      key: names.join('/'),
      heroIds: hitIds,
      missing,
      thirdOptions,
      guideSkills,
      positions: t.positions,
      // 逐槽位（下标与 `guideSkills` / `positions` 对齐）
      slots: names.map((n, i) => ({
        name: n,
        heroId: resolved[i] ?? null,
        skills: guideSkills[i] ?? [],
        position: t.positions?.[i] ? String(t.positions[i]) : null,
      })),
      grade: t.grade,
      score,
      source: t.title,
      url: t.url,
      evidence: t.lines,
      skillHit,
    });
  }

  out.sort((a, b) => b.score - a.score);
  /**
   * 去重 + **多样性约束**（2026-10-29）。
   *
   * 原来只按「命中将集合」去重。加上 pairs 之后暴露了新问题：
   * box 内 105 对高频共现，排序分被「共现次数」主导后，前 limit 席
   * 会被**最热的那几对**（荀彧+郭嘉、赵云+刘备…）占满 ——
   * 它们各自的第三将不同，但两将对是一样的，实质上是重复信号。
   *
   * 所以加一条：**同一对命中将最多贡献 1 个候选**（去重已覆盖），
   * 并且 **同一个命中将最多出现在 3 席里** —— 保证候选列表覆盖更多体系。
   * 超出的低分候选被丢弃，但**不静默**：调用方能从 `guideCoverage` 看到被砍了什么。
   */
  const seenKey = new Set<string>();
  const heroUse = new Map<string, number>();
  const MAX_PER_HERO = opts.maxPerHero ?? 3;
  const dedup: GuideCandidate[] = [];
  for (const c of out) {
    const ids = c.heroIds.filter(Boolean);
    const k = [...ids].sort().join('|');
    if (seenKey.has(k)) continue;
    // 多样性：命中将已经被用满 3 席 → 这支跳过（换个将覆盖更多体系）
    if (ids.some((id) => (heroUse.get(id) ?? 0) >= MAX_PER_HERO)) continue;
    seenKey.add(k);
    for (const id of ids) heroUse.set(id, (heroUse.get(id) ?? 0) + 1);
    dedup.push(c);
    if (dedup.length >= limit) break;
  }
  return dedup;
}

/**
 * 攻略候选 → 引擎可吃的 `GuideTeamInput`（**按槽位重组**）。
 *
 * ★★ 为什么不能直接 `heroIds: c.heroIds, skills: c.guideSkills`（2026-10-29 实测踩到）：
 *   `c.heroIds` 只装**命中**的将（2 或 3 个），而 `c.guideSkills` 按攻略原文**全部槽位**存
 *   （缺将那格也在）。缺将在第 2 格时 `guideSkills[1]` 是缺席将的战法，
 *   下标一对不上，战法就全配错人了。所以必须走 `c.slots` 逐槽位重组。
 *
 * 站位：攻略写了站位就按 大营/中军/前锋 排；没写（只点两将的共现对）就保持原文顺序，
 * 第三将追加在末尾，交引擎 `assignPositions` 定。
 *
 * ⚠️ `GuideTeamInput` 的类型定义在 `engine.ts` 里 —— 这里用**结构类型**声明，
 *    避免 `guideSuggest.ts → engine.ts` 的循环 import（engine 已经 import 了这个模块）。
 */
export interface GuideTeamLike {
  heroIds: string[];
  skills: string[][];
  name: string;
  system: string;
  source: string;
  evidence?: string[];
}

export function toGuideTeamInput(c: GuideCandidate, third: string | null): GuideTeamLike | null {
  const slots = c.slots.map((s) => ({ ...s }));
  if (slots.length < 3) {
    if (!third) return null;
    slots.push({ name: '', heroId: third, skills: [], position: null });
  }
  for (const s of slots) {
    if (!s.heroId) {
      if (!third) return null;
      s.heroId = third;
    }
  }
  const RANK: Record<string, number> = { 大营: 0, 中军: 1, 前锋: 2 };
  const ordered = slots.every((s) => s.position && s.position in RANK)
    ? [...slots].sort((a, b) => RANK[a.position!]! - RANK[b.position!]!)
    : slots;
  const heroIds = ordered.map((s) => s.heroId!).filter(Boolean);
  if (heroIds.length !== 3 || new Set(heroIds).size !== 3) return null;
  return {
    heroIds,
    skills: ordered.map((s) => s.skills.slice(0, 2)),
    name: c.key,
    system: c.source,
    source: c.url,
    evidence: c.evidence,
  };
}

/**
 * 把一批攻略候选展开成引擎可吃的先验队列表。
 *
 * 每个第三将候选各造一支（`thirdOptions` 排第二的常常才是能打的那个 ——
 * 排第一的常因战法不在 box 里而成不了型）。
 */
export function expandGuideTeams(
  cands: GuideCandidate[],
  opts: { thirdsPerCandidate?: number } = {},
): GuideTeamLike[] {
  const n = opts.thirdsPerCandidate ?? 3;
  const out: GuideTeamLike[] = [];
  for (const c of cands) {
    const thirds = (c.missing > 0 ? c.thirdOptions.slice(0, n) : [null]) as Array<string | null>;
    for (const t of thirds) {
      const g = toGuideTeamInput(c, t);
      if (g) out.push(g);
    }
  }
  return out;
}

/** 供 CLI/诊断用：把候选渲染成可读文本 */
export function renderGuideCandidate(c: GuideCandidate): string {
  const names = c.heroIds.map((id) => (id ? (getHeroById(id) as { name?: string })?.name ?? id : '（缺）'));
  const thirds = c.thirdOptions
    .map((id) => (getHeroById(id) as { name?: string })?.name ?? id)
    .slice(0, 6)
    .join('、');
  const sk = c.guideSkills
    .map((row) => (row.length ? row.join('+') : '—'))
    .join(' | ');
  return (
    `${c.key}（grade ${c.grade}·命中 ${3 - c.missing}/3·分 ${c.score.toFixed(1)}）\n` +
    `    将：${names.join(' / ')}${c.missing > 0 ? `　第三将候选：${thirds || '（box 内无共现）'}` : ''}\n` +
    `    攻略战法：${sk}\n` +
    `    出处：${c.source}${c.url ? `  ${c.url}` : ''}`
  );
}

export const __testables = { loadGuideTeams };
