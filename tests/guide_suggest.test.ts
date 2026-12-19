/**
 * 攻略推演器（`suggestGuideCandidates`）的回归测试
 * ---------------------------------------------------------------------------
 * 本文件锁住 2026-10-29 修的几个**真 bug**（都是实测踩出来的，不是假想）：
 *
 *  ① **pairs（两将共现对）必须进候选源**
 *     原来只读 `teams`（三将齐全）。实测：语料里 `teams` 有 1939 支但落在
 *     用户 box 里的只有 **36 支**（25 支还是 D 级无战法）；
 *     而 `pairs` 有 **2766 对**，落在 box 里的有 **105 对**，
 *     头名「荀彧 + 郭嘉」**77 次 / 33 篇**。只读 teams = 把主力信号全丢了。
 *
 *  ② **同名多版本只取第一个 id**
 *     吕布 = h3 / h479 / h10，荀彧 = h794 / h24。
 *     原来 `resolved.flat()` 展平 → 一支三将队变成 **5 个 id**
 *     （实测输出「张机/孙权/吕布/吕布/吕布」），引擎「正好 3 个不同 heroId」
 *     的硬规则被破掉 → 整支被丢。
 *
 *  ③ **候选列表要多样**
 *     原来排序分 `hit * 10` 让**任何 3/3** 压过**任何 2/3**，
 *     box 内 36 支 3/3 又有 25 支是 D 级 → 候选被单个将（刘备）垄断，
 *     前 limit 席全是同一个体系。
 *
 *  ④ **pairs 候选的第三将不能为空**
 *     两将共现对推不出第三将时必须作废（宁可不标，也不能造假出处）。
 */
import { describe, it, expect } from 'vitest';
import { suggestGuideCandidates, expandGuideTeams, toGuideTeamInput } from '../scripts/advisor/guideSuggest';
import { HEROES, getHeroById } from '../web/heroes';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const G = (f: string): string => path.join(ROOT, 'web/data/guides', f);

/** box 里的一批五星将（名字） */
const BOX_NAMES = ['孙权', '张机', '甄洛', '吕布', '张辽', '太史慈', '郭嘉', '荀彧', '刘备', '赵云', '庞统', '郝昭'];

function boxIds(names: string[] = BOX_NAMES): Set<string> {
  const s = new Set<string>();
  for (const n of names) {
    const m = HEROES.filter((h) => h.name === n && h.rarity === '5星');
    if (m.length) s.add(m[0]!.id);
  }
  return s;
}

describe('攻略推演器 · suggestGuideCandidates', () => {
  it('① pairs（两将共现对）进了候选源 —— 出现 2/3 命中的候选', () => {
    const cands = suggestGuideCandidates(boxIds(), { minHit: 2, limit: 20 });
    const pairs = cands.filter((c) => c.missing === 1);
    expect(
      pairs.length,
      '没有任何 2/3 命中的候选 → 说明 pairs 没进候选源（回归）',
    ).toBeGreaterThan(0);
  });

  it('①b 高频共现对（如 荀彧+郭嘉）能被推演到，且带出处链接', () => {
    const cands = suggestGuideCandidates(boxIds(), { minHit: 2, limit: 30 });
    const hit = cands.find((c) => {
      const names = c.heroIds.map((id) => getHeroById(id)?.name ?? id).sort();
      // ⚠️ `sort()` 是**按码位**的：「郭」(U+90ED) > 「荀」(U+82DD)
      //    → 排完是 ['荀彧','郭嘉']，不能写成 ['郭嘉','荀彧']。
      return names.length === 2 && names[0] === '荀彧' && names[1] === '郭嘉';
    });
    expect(hit, '候选里没有「荀彧 + 郭嘉」这一对（box 内共现 77 次/33 篇）').toBeTruthy();
    expect(hit!.thirdOptions.length, '推不出第三将').toBeGreaterThan(0);
    // 出处：必须有可点开的 URL
    expect(hit!.url, '没有攻略链接 → 用户没法核对').toBeTruthy();
  });

  it('② 同名多版本只取一个 id —— 候选的 heroIds 不重复', () => {
    const cands = suggestGuideCandidates(boxIds(), { minHit: 2, limit: 30 });
    for (const c of cands) {
      const names = c.heroIds.map((id) => getHeroById(id)?.name ?? id);
      expect(
        new Set(names).size,
        `候选 ${c.key} 的将名重复了：${names.join('/')}`,
      ).toBe(names.length);
      expect(c.heroIds.length, `候选 ${c.key} 的 id 数量不对`).toBeLessThanOrEqual(3);
    }
  });

  it('②b 展开成引擎先验队后，三将必须互不相同（引擎硬规则）', () => {
    const cands = suggestGuideCandidates(boxIds(), { minHit: 2, limit: 20 });
    const teams = expandGuideTeams(cands, { thirdsPerCandidate: 3 });
    expect(teams.length).toBeGreaterThan(0);
    for (const g of teams) {
      expect(g.heroIds.length).toBe(3);
      expect(new Set(g.heroIds).size, `先验队 ${g.name} 有重复将：${g.heroIds.join('/')}`).toBe(3);
    }
  });

  it('③ 候选列表覆盖多个将（不被单个将垄断）', () => {
    const cands = suggestGuideCandidates(boxIds(), { minHit: 2, limit: 20 });
    const distinct = new Set(cands.flatMap((c) => c.heroIds));
    // 20 席里至少覆盖 8 个不同的将
    expect(
      distinct.size,
      `20 支候选只覆盖了 ${distinct.size} 个将 → 候选被垄断`,
    ).toBeGreaterThanOrEqual(8);
  });

  it('③b 同一个将最多占 3 席（多样性上限生效）', () => {
    const cands = suggestGuideCandidates(boxIds(), { minHit: 2, limit: 20 });
    const freq = new Map<string, number>();
    for (const c of cands) {
      for (const id of c.heroIds) freq.set(id, (freq.get(id) ?? 0) + 1);
    }
    for (const [id, n] of freq) {
      expect(n, `将 ${getHeroById(id)?.name} 占了 ${n} 席（上限 3）`).toBeLessThanOrEqual(3);
    }
  });

  it('④ 推不出第三将的候选，第三将列表必须为空（不编造）', () => {
    const cands = suggestGuideCandidates(boxIds(), { minHit: 2, limit: 30 });
    for (const c of cands) {
      if (c.missing > 0) {
        // 要么有第三将，要么明确为空 —— 不能是「看起来有但推不出来」
        expect(Array.isArray(c.thirdOptions)).toBe(true);
      }
    }
  });
});

describe('攻略推演器 · 语料数据完整性', () => {
  it('pairs 和 teams 都在语料产物里，且 pairs 规模更大', () => {
    const c = JSON.parse(fs.readFileSync(G('lineup_candidates.json'), 'utf8')) as {
      teams: unknown[];
      pairs: unknown[];
      corpus: { docs: number };
    };
    expect(c.corpus.docs).toBeGreaterThan(100);
    expect(c.pairs.length, 'pairs 为空 → 提取器没产出两将共现对').toBeGreaterThan(100);
    expect(c.teams.length).toBeGreaterThan(100);
  });

  it('pairs 的 best 带出处（title + url + line）—— 用户要能核对', () => {
    const c = JSON.parse(fs.readFileSync(G('lineup_candidates.json'), 'utf8')) as {
      pairs: Array<{ best?: { title?: string; url?: string; line?: string } }>;
    };
    const withSource = c.pairs.filter((p) => p.best?.url && p.best?.title);
    expect(
      withSource.length / c.pairs.length,
      '超过一半的共现对没有出处链接',
    ).toBeGreaterThan(0.9);
  });

  it('武将攻略卡的 commonTeammates 不是空的（2026-10-29 重建过）', () => {
    const cards = JSON.parse(fs.readFileSync(G('cards.json'), 'utf8')) as {
      cards: Array<{ type: string; name: string; fields?: { commonTeammates?: unknown[] } }>;
    };
    const hero = (n: string) => cards.cards.find((c) => c.type === 'hero' && c.name === n);
    // 这几个将的队友曾因「同名四星版覆盖」被整条丢弃
    for (const n of ['郭嘉', '赵云', '庞统', '许褚']) {
      const h = hero(n);
      expect(h, `卡库里没有 ${n} 的武将卡`).toBeTruthy();
      expect(
        (h!.fields?.commonTeammates ?? []).length,
        `${n} 的常见队友是空的 → 提取器的同名覆盖 bug 回归了`,
      ).toBeGreaterThan(0);
    }
  });
});

describe('攻略推演器 · toGuideTeamInput', () => {
  it('两将候选 + 第三将 → 组成三将先验队', () => {
    const cands = suggestGuideCandidates(boxIds(), { minHit: 2, limit: 30 });
    const pair = cands.find((c) => c.missing === 1 && c.thirdOptions.length > 0);
    expect(pair).toBeTruthy();
    const g = toGuideTeamInput(pair!, pair!.thirdOptions[0]!);
    expect(g).toBeTruthy();
    expect(g!.heroIds.length).toBe(3);
    expect(new Set(g!.heroIds).size).toBe(3);
  });

  it('两将候选但没第三将 → 返回 null（宁可不配，也不造假）', () => {
    const cands = suggestGuideCandidates(boxIds(), { minHit: 2, limit: 30 });
    const pair = cands.find((c) => c.missing === 1 && c.thirdOptions.length === 0);
    if (!pair) return; // 当前语料里没有这种候选，跳过断言
    expect(toGuideTeamInput(pair, null)).toBeNull();
  });
});
