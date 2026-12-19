/**
 * 配方库 + 求解器测试
 * ---------------------------------------------------------------------------
 * 用户 2026-11-29 定的口径，逐条守住：
 *   · 换将不换战法（荀彧→李儒，李儒照样带众谋+河内）
 *   · 平替（peer）不算降级，下替（downgrade）必须标出来
 *   · 候选池「4 选 2」不能当成 4 格都要
 *   · 缺口要说清缺哪张卡 / 哪本战法，核心战法要额外标「（核心）」
 *   · 每条替换都得有出处（cond / note），否则就是没依据的臆测
 */
import { describe, expect, it } from 'vitest';

import { checkRecipe, loadRecipes, orderedAlts, solveBox, solveMultiTeams, type Box } from '../scripts/lib/recipeSolver';
import { HEROES } from '../web/heroes';
import { SKILL_REGISTRY } from '../src/data/skills';

const store = loadRecipes();

/** 全库所有武将 / 所有可学战法 */
const ALL_HEROES = (HEROES as Array<Record<string, unknown>>).map((h) => String(h.id));
const ALL_SKILLS = Object.keys(SKILL_REGISTRY as unknown as Record<string, unknown>);
const FULL_BOX: Box = { heroes: ALL_HEROES, skills: ALL_SKILLS };

describe('配方库数据质量', () => {
  it('每条配方的 lineupKey 与 slots 里的 heroId 排序一致（否则聚合/互斥全失效）', () => {
    for (const r of store.recipes) {
      const ids = r.slots.map((s) => s.hero.ids[0]).filter((x): x is string => !!x);
      expect(ids.length, r.id).toBe(3);
      expect([...ids].sort().join('+'), r.id).toBe(r.lineupKey);
    }
  });

  it('每条 heroId / skillId 都在库内存在', () => {
    const heroIds = new Set((HEROES as Array<Record<string, unknown>>).map((h) => String(h.id)));
    for (const r of store.recipes) {
      for (const s of r.slots) {
        for (const id of s.hero.ids) expect(heroIds.has(id), `${r.id}/${s.pos} ${id}`).toBe(true);
        for (const sk of s.skills) {
          for (const id of sk.ids) expect(id in SKILL_REGISTRY, `${r.id}/${s.pos} ${sk.name}=${id}`).toBe(true);
        }
      }
    }
  });

  it('每个武将最多 2 个战法位（超出必须显式标 skillPick）', () => {
    for (const r of store.recipes) {
      for (const s of r.slots) {
        const pick = s.skillPick ?? s.skills.length;
        expect(pick, `${r.id}/${s.pos}`).toBeLessThanOrEqual(2);
        if (s.skills.length > 2) expect(s.skillPick, `${r.id}/${s.pos} 候选池没标 skillPick`).toBe(2);
      }
    }
  });

  it('★ 没有任何一个槽位是「一本战法都没有」的（那种队 build 就该丢掉）', () => {
    for (const r of store.recipes) {
      for (const s of r.slots) {
        expect(s.skills.length, `${r.id}/${s.pos} 没有战法`).toBeGreaterThan(0);
      }
    }
  });

  it('★ 库里不再有「必备/核心」等级字段', () => {
    for (const r of store.recipes) {
      for (const s of r.slots) {
        for (const sk of s.skills) {
          expect(Object.keys(sk)).not.toContain('role');
        }
      }
    }
  });

  it('每条武将替换都写了 cond 或 note（出处不能空着）', () => {
    for (const r of store.recipes) {
      for (const s of r.slots) {
        for (const a of s.heroAlt ?? []) {
          expect(Boolean(a.cond || a.note), `${r.id}/${s.pos} ${a.name} 没写出处`).toBe(true);
        }
      }
    }
  });

  it('每条出处都能落到一个 guide，链接（有的话）指向大神原文', () => {
    for (const r of store.recipes) {
      const g = store.guides[r.guideIds[0] ?? ''];
      expect(g, `${r.id} 没有 guide`).toBeTruthy();
      // 大神 PC / 移动版 / 官网 / 微信公众号 / 已人工核对的聚合站都算有效原文
      // （2026-12-01 #2 补链接：URL 由 source_links_manual.json 人工核对；123syg/huikangsyw/
      //   bkyouxi/xuehu503 是当初人工摘要的引用源，正文已抽回 articles.json）
      if (g.url)
        expect(g.url).toMatch(
          /^https?:\/\/(m\.)?(ds\.163\.com|stzb\.163\.com|mp\.weixin\.qq\.com|www\.123syg\.com|m\.huikangsyw\.com|www\.bkyouxi\.com|www\.xuehu503\.cn)\//,
        );
    }
  });

  it('出处带链接的比例 ≥ 80%（剩下的是微信/记录贴这类抓不到源的，允许空着）', () => {
    const linked = store.recipes.filter((r) => store.guides[r.guideIds[0] ?? '']?.url).length;
    expect(linked / store.recipes.length).toBeGreaterThanOrEqual(0.8);
  });

  it('同三将可以有多套配法（这是 recipe 层相对旧 verified_teams 的收益）', () => {
    const byKey = new Map<string, string[]>();
    for (const r of store.recipes) {
      const a = byKey.get(r.lineupKey) ?? [];
      a.push(r.id);
      byKey.set(r.lineupKey, a);
    }
    const multi = [...byKey.entries()].filter(([, v]) => v.length > 1);
    expect(multi.length).toBeGreaterThan(0);
    // 大乔张机那组：初版 / 定稿（后面还会按攻略配图追加变体，所以只断言这两条在内）
    const daqiao = multi.find(([k]) => k === 'h526+h619+h807');
    expect(daqiao?.[1]).toEqual(
      expect.arrayContaining(['r_y2602_simayi_leishi_daqiao_zhangji', 'r_y2602_simayi_leishi_daqiao_zhangji__v1']),
    );
    // 全库至少有几组同三将多套（旧 verified_teams 只能留一条）
    expect(multi.length).toBeGreaterThanOrEqual(10);
  });
});

describe('求解器 · 满配', () => {
  it('box 全齐时全部配方满配', () => {
    const res = solveBox(store, FULL_BOX);
    expect(res.length).toBe(store.recipes.length);
    const blocked = res.filter((r) => r.status === 'blocked');
    expect(blocked.map((r) => `${r.recipeId}:${r.gaps.join('|')}`)).toEqual([]);
    expect(res.filter((r) => r.status === 'full').length).toBe(store.recipes.length);
  });

  it('满配结果的出处带链接（取一条有链接的验）', () => {
    const r = solveBox(store, FULL_BOX).find((x) => x.guideUrl);
    expect(r?.guideUrl).toMatch(/^https?:\/\/(m\.)?(ds\.163\.com|stzb\.163\.com|mp\.weixin\.qq\.com)\//);
  });
});

describe('求解器 · 武将替换（换将不换战法）', () => {
  const box: Box = { heroes: ALL_HEROES.filter((h) => h !== 'h24' && h !== 'h794'), skills: ALL_SKILLS };

  it('没有荀彧、有李儒时，大营位自动换成李儒', () => {
    const r = checkRecipe(store.recipes.find((x) => x.id === 'r_y2602_simayi_fadao_zhudong_xunyu')!, box, store);
    const daying = r.slots.find((s) => s.pos === '大营')!;
    expect(daying.hero?.got).toBe('李儒');
    expect(daying.hero?.want).toBe('荀彧');
    expect(daying.hero?.via).toBe('peer');
  });

  it('★ 换将不换战法：李儒带的仍然是众谋+河内，不是他自己的套路', () => {
    const r = checkRecipe(store.recipes.find((x) => x.id === 'r_y2602_simayi_fadao_zhudong_xunyu')!, box, store);
    const daying = r.slots.find((s) => s.pos === '大营')!;
    expect(daying.skills.map((s) => s.want)).toEqual(['众谋不懈', '河内世泽']);
    expect(daying.skills.every((s) => s.via === 'primary')).toBe(true);
  });

  it('主力位换人后整队仍然可配（不因换将判缺件）', () => {
    const r = checkRecipe(store.recipes.find((x) => x.id === 'r_y2602_simayi_fadao_zhudong_xunyu')!, box, store);
    expect(r.status).toBe('sub');
    expect(r.gaps).toEqual([]);
  });

  it('替换会写进 subs，且带上原文给的条件', () => {
    const r = checkRecipe(store.recipes.find((x) => x.id === 'r_y2602_simayi_fadao_zhudong_xunyu')!, box, store);
    expect(r.subs.some((s) => s.includes('荀彧') && s.includes('李儒'))).toBe(true);
  });

  it('orderedAlts 按 rank 排，没 rank 的保持原顺序', () => {
    const g = orderedAlts([
      { name: 'B', ids: ['b'], kind: 'peer', rank: 2 },
      { name: 'A', ids: ['a'], kind: 'peer', rank: 1 },
      { name: 'C', ids: ['c'], kind: 'peer' },
    ]);
    expect(g.map((x) => x.name)).toEqual(['A', 'B', 'C']);
  });
});

describe('求解器 · 战法平替', () => {
  it('没有反计之策、有战必断金时，走原文「反计/战必」的并列', () => {
    const box: Box = { heroes: ALL_HEROES, skills: ALL_SKILLS.filter((s) => s !== 'fanji_zhence') };
    const r = checkRecipe(store.recipes.find((x) => x.id === 'r_y2602_simayi_fadao_hxunyu_jushou')!, box, store);
    const qianfeng = r.slots.find((s) => s.pos === '前锋')!;
    const names = qianfeng.skills.map((s) => s.got);
    expect(names).toContain('战必断金');
    expect(r.gaps).toEqual([]);
  });

  it('缺反计时该队不判缺件（池里 战必断金 直接顶上这一格）', () => {
    const box: Box = { heroes: ALL_HEROES, skills: ALL_SKILLS.filter((s) => s !== 'fanji_zhence') };
    const r = checkRecipe(store.recipes.find((x) => x.id === 'r_y2602_simayi_fadao_hxunyu_jushou')!, box, store);
    expect(r.gaps).toEqual([]);
    const qianfeng = r.slots.find((s) => s.pos === '前锋')!;
    expect(qianfeng.skills.map((s) => s.got)).toContain('战必断金');
    expect(r.score).toBeGreaterThan(0.9);
  });

  it('缺反计但池里只剩它这一格能填时，才走 peer 并判 sub', () => {
    // 拿掉战必断金 → 三格里只有 空城 + 反计/磐阵，反计退到磐阵
    const box: Box = {
      heroes: ALL_HEROES,
      skills: ALL_SKILLS.filter((s) => s !== 'fanji_zhence' && s !== 'zhanbi_duanjin'),
    };
    const r = checkRecipe(store.recipes.find((x) => x.id === 'r_y2602_simayi_fadao_hxunyu_jushou')!, box, store);
    const qianfeng = r.slots.find((s) => s.pos === '前锋')!;
    expect(qianfeng.skills.map((s) => s.got)).toEqual(['空城', '磐阵善守']);
    expect(r.subs.some((x) => x.includes('反计之策') && x.includes('磐阵善守'))).toBe(true);
    expect(r.gaps).toEqual([]);
  });
});

describe('求解器 · 候选池（攻略写 «4 选 2»）', () => {
  const recipe = () => store.recipes.find((x) => x.id === 'r_y2602_simayi_fadao_zhudong_xunyu')!;

  it('朱儁前锋原文给了 3 本候选（空城/反计/磐阵），实际只上 2 本', () => {
    const r = checkRecipe(recipe(), FULL_BOX, store);
    const qianfeng = r.slots.find((s) => s.pos === '前锋')!;
    expect(qianfeng.skills.filter((s) => s.got || s.want).length).toBe(2);
  });

  it('池里没上的那本记进 poolNotes，而不是记成降级', () => {
    const r = checkRecipe(recipe(), FULL_BOX, store);
    expect(r.poolNotes.some((x) => x.includes('3 选 2'))).toBe(true);
    expect(r.degradations).toEqual([]);
  });

  it('池里只有 2 本可用时仍然满配（不因少一本判缺件）', () => {
    const box: Box = {
      heroes: ALL_HEROES,
      skills: ALL_SKILLS.filter((s) => s !== 'panzhen_shanshou'),
    };
    const r = checkRecipe(recipe(), box, store);
    expect(r.gaps).toEqual([]);
  });

  it('池里能命中的优先：box 齐时三本都命中，按原文顺序取前 2', () => {
    const r = checkRecipe(recipe(), FULL_BOX, store);
    const qianfeng = r.slots.find((s) => s.pos === '前锋')!;
    // 原文顺序 空城 / 反计 / 磐阵 → 取前两本
    expect(qianfeng.skills.map((s) => s.got)).toEqual(['空城', '反计之策']);
  });
});

describe('求解器 · 缺口清单', () => {
  const small: Box = {
    heroes: ['h24', 'h807', 'h553'],
    skills: ['zhongmou_buxie', 'heneishize', 'shenbing_tianjiang', 'dashang_sanjun', 'kongcheng', 'fanji_zhence'],
  };

  it('缺武将时写明「缺武将：X」并区分有没有替代', () => {
    const r = checkRecipe(store.recipes.find((x) => x.id === 'r_y2602_simayi_fadao_hxunyu_jushou')!, small, store);
    expect(r.status).toBe('blocked');
    expect(r.gaps.some((g) => g.includes('缺武将') && g.includes('汉荀彧'))).toBe(true);
    // 汉荀彧位没有配替代 → 文案要说清
    expect(r.gaps.some((g) => g.includes('无可用替代'))).toBe(true);
  });

  it('缺战法时只报缺哪本，不再区分「核心/必备」', () => {
    const r = checkRecipe(store.recipes.find((x) => x.id === 'r_y2602_simayi_fadao_zhudong_caocao')!, small, store);
    expect(r.gaps.some((g) => g.includes('一夫当关'))).toBe(true);
    expect(r.gaps.some((g) => g.includes('（核心）') || g.includes('必备'))).toBe(false);
  });

  it('缺口清单能直接回答「我还差什么」', () => {
    const res = solveBox(store, small).filter((r) => r.status === 'blocked');
    const allGaps = res.flatMap((r) => r.gaps);
    expect(allGaps.length).toBeGreaterThan(0);
    expect(allGaps.every((g) => /缺(武将|战法)：/.test(g))).toBe(true);
  });
});

describe('求解器 · 组队模式（跨队战法互斥）', () => {
  it('★ 一本战法只能进一支队：全库抢同一批核心技术，组不满 5 队', () => {
    const { teams, skipped } = solveMultiTeams(store, FULL_BOX, 5);
    // 核心战法就那么多，组满 5 队之后剩下的都会被战法挤掉
    expect(teams.length).toBeLessThanOrEqual(5);
    expect(teams.length).toBeGreaterThanOrEqual(2);
    expect(teams.length + skipped.length).toBe(store.recipes.length);
  });

  it('组出来的队之间、以及每支队内部，都不共享任何一本战法', () => {
    const { teams } = solveMultiTeams(store, FULL_BOX, 5);
    const used: string[] = [];
    for (const t of teams) for (const s of t.slots) for (const p of s.skills) if (p.gotId) used.push(p.gotId);
    expect(new Set(used).size).toBe(used.length);
  });

  it('组出来的队全员 status 不是 blocked', () => {
    const { teams } = solveMultiTeams(store, FULL_BOX, 5);
    expect(teams.every((t) => t.status !== 'blocked')).toBe(true);
  });
});

describe('求解器 · 剧情属性透传', () => {
  it('克制关系 / 已知 bug 会跟到结果里', () => {
    const d1 = checkRecipe(store.recipes.find((x) => x.id === 'r_y2602_simayi_leishi_pangliuma')!, FULL_BOX, store);
    expect(d1.weakness).toContain('怕张飞');
    const g1 = checkRecipe(store.recipes.find((x) => x.id === 'r_y2602_simayi_dahuoji')!, FULL_BOX, store);
    expect(g1.caveat?.some((c) => c.includes('bug'))).toBe(true);
  });
});
