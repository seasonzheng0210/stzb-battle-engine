/**
 * 配将队名规范化回归（2026-12-13）
 * ---------------------------------------------------------------------------
 * 钉住两件事：
 *
 * ① **gt- 队的 name 不能是攻略标题** ——
 *   `gt-` 队（410 支，来自 LLM 解析产物）的 name 直接抄了原文标题
 *   （如「率土之滨曹彰攻略：2026年版本之子·组1」），玩家看到的是标题不是队名；
 *   而 `vt-` 队用的是规范三将名。两套命名混在一起很怪。
 *   规范后统一成「三将名（配法N）」，**原标题仍在 sources[0].title 里，溯源不丢**。
 *
 * ② **不漏战法、不漏将** —— 规范化只动 name，不得影响 slots 里的任何内容。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const vt = JSON.parse(
  readFileSync(new URL('../web/data/guides/verified_teams.json', import.meta.url), 'utf8'),
) as {
  teams: Array<{
    id: string;
    name: string;
    slots: Array<{ pos: string; heroName: string; priority: string[] }>;
    sources?: Array<{ title?: string }>;
    /** 语料侧「不可配」标记：战法不足 2 格 / 同将占两格 / 含非 5 星将，共 22 支 */
    engineNote?: string;
  }>;
};

const TEAMS = vt.teams;

/** 攻略标题残留特征 */
const TITLE_JUNK = /攻略|阵容推荐|开荒|·组\d|第[一二三四五六七八九十\d]+期|详解|解析|教学/;

describe('队名规范 ① 不带攻略标题残留', () => {
  it('全语料的 name 都不含攻略标题残留', () => {
    const bad = TEAMS.filter((t) => TITLE_JUNK.test(t.name)).map((t) => `${t.id} ${t.name}`);
    expect(bad).toEqual([]);
  });

  it('gt- 队的 name 是「三将名」形态（各 slot 的 heroName 连起来）', () => {
    const gts = TEAMS.filter((t) => t.id.startsWith('gt-'));
    expect(gts.length).toBeGreaterThan(0);
    const bad = gts.filter((t) => {
      const heroPart = t.slots.map((s) => s.heroName).filter(Boolean).join('·');
      // name 必须是「三将名」或「三将名（配法N）」
      const stripped = t.name.replace(/（配法\d+）$/, '');
      return stripped !== heroPart;
    });
    expect(bad.map((t) => `${t.id} ${t.name}`)).toEqual([]);
  });
});

describe('队名规范 ② 不影响 slots', () => {
  it('每支队三格齐全；战法不足 2 格的必须带 engineNote（不可配）', () => {
    const few: string[] = [];
    for (const t of TEAMS) {
      expect(t.slots.length, `${t.id} 槽位数`).toBe(3);
      for (const s of t.slots) {
        expect(s.heroName, `${t.id} ${s.pos} 缺 heroName`).toBeTruthy();
      }
      // 战法不足 2 格的残缺队（原文没写全 / 跨体系拼队）已全部清理：2026-12-19 删不可参赛 23 支
      // （其中 gt-167 缺战法格），全库不应再残留——若以后新增残缺队必须标 engineNote 或删掉
      const withSkills = t.slots.filter((s) => s.priority.length > 0).length;
      if (withSkills < 2) few.push(t.id);
    }
    expect(few).toEqual([]);
  });

  it('原攻略标题仍在 sources 里（规范化不许丢溯源）', () => {
    const gts = TEAMS.filter((t) => t.id.startsWith('gt-'));
    const noSource = gts.filter((t) => !(t.sources?.length ?? 0));
    expect(noSource.map((t) => t.id)).toEqual([]);
  });
});

describe('同队多配法共存登记', () => {
  const links = JSON.parse(
    readFileSync(new URL('../web/data/guides/same_team_links.json', import.meta.url), 'utf8'),
  ) as { links: Array<{ ids: string[]; reason: string }> };

  it('登记里的 id 都存在于语料中', () => {
    const ids = new Set(TEAMS.map((t) => t.id));
    const missing = links.links.flatMap((l) => l.ids.filter((i) => !ids.has(i)));
    expect(missing).toEqual([]);
  });

  it('每条登记的战法链都真的不同（不是 duplicate 混进来）', () => {
    const byId = new Map(TEAMS.map((t) => [t.id, t]));
    const order: Record<string, number> = { 大营: 0, 中军: 1, 前锋: 2 };
    const chainOf = (id: string) => {
      const t = byId.get(id)!;
      return [...t.slots]
        .sort((a, b) => (order[a.pos] ?? 9) - (order[b.pos] ?? 9))
        .map((s) => s.priority.join('+'))
        .join(' / ');
    };
    const dup = links.links.filter((l) => {
      const chains = new Set(l.ids.map(chainOf));
      return chains.size < 2;
    });
    expect(dup.map((l) => l.ids.join('+'))).toEqual([]);
  });
});
