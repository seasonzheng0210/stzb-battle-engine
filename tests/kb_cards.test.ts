/**
 * 攻略知识库（P1：卡化 + 检索）锁定用例
 * ---------------------------------------------------------------------------
 * 钉三件事：
 *   1. cards.json 的各层卡都在、每张卡都带可追溯证据（没有 evidence 的卡不许进库）
 *   2. 检索 top1 对玩家真实问法正确（含别名归一、XP 前缀降权）
 *   3. 卡是派生物——提醒改数据要改提取器（`npm run kb:build` 会覆盖手改）
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { KnowledgeBase, loadKb, tokenize } from '../scripts/guides/kb_search.mjs';

const CARDS = path.join(process.cwd(), 'web/data/guides/cards.json');
/**
 * 2026-11-10 知识体系更新：在原「体系/武将/队伍/战法」四层之上补了
 *   `mechanic`（L0 机制卡，同类不叠加 / 始计洞察 / 指挥判定等）与 `scene`（场景剧本卡）。
 * 卡型白名单必须跟着扩，否则每张新卡都会在下面的完整性用例里被误判为非法 type。
 */
const CARD_TYPES = ['hero', 'lineup', 'skill', 'mechanic', 'scene'];

describe('攻略知识库 · 卡化', () => {
  it('cards.json 存在且各层卡齐全', () => {
    expect(fs.existsSync(CARDS)).toBe(true);
    const db = loadKb();
    expect(db.total).toBe(db.cards.length);
    expect(db.byType.hero).toBeGreaterThanOrEqual(100);
    expect(db.byType.lineup).toBeGreaterThanOrEqual(80);
    expect(db.byType.skill).toBeGreaterThanOrEqual(200);
    expect(db.cards.filter((c) => c.type === 'mechanic').length).toBeGreaterThanOrEqual(10);
    expect(db.cards.filter((c) => c.type === 'scene').length).toBeGreaterThanOrEqual(1);
  });

  it('每张卡都有 id/type/name/text 与至少一条可点开的证据', () => {
    const db = loadKb();
    for (const c of db.cards) {
      expect(c.id, 'id').toBeTruthy();
      expect(CARD_TYPES).toContain(c.type);
      expect(c.name, `name of ${c.id}`).toBeTruthy();
      expect(c.text.length, `text of ${c.id}`).toBeGreaterThan(20);
      const f = c.fields as Record<string, any>;
      if (f?.authority === 'engine') {
        // L0「引擎词典卡」（mechanic:engine-减益/增益/中性）来源是 src/engine/statusCatalog.ts，
        // 不是攻略语料，天然没有可点开的 URL evidence。用 engineFile + statuses 承担可追溯性。
        expect(f.engineFile, `engineFile of ${c.id}`).toBeTruthy();
        expect((f.statuses as any[]).length, `statuses of ${c.id}`).toBeGreaterThan(0);
        expect(f.count, `count of ${c.id}`).toBe((f.statuses as any[]).length);
      } else {
        // 语料派生卡：没有 evidence 的卡不许进库
        expect(c.evidence.length, `evidence of ${c.id}`).toBeGreaterThan(0);
        for (const e of c.evidence) {
          expect(e.snippet, `snippet of ${c.id}`).toBeTruthy();
          expect(e.url, `url of ${c.id}`).toMatch(/^https?:\/\//);
        }
      }
    }
  });

  it('队伍卡带三将与站位', () => {
    const db = loadKb();
    const lu = db.cards.find((c) => c.id === 'lineup:sancao')!;
    expect(lu).toBeTruthy();
    expect((lu.fields.slots as Array<{ position: string }>).length).toBe(3);
    expect((lu.fields.slots as Array<{ position: string }>).map((s) => s.position)).toEqual(['大营', '中军', '前锋']);
  });

  it('武将卡覆盖到关羽（语料提过但没进过候选阵容的将也要有卡）', () => {
    const db = loadKb();
    const gy = db.cards.find((c) => c.id === 'hero:关羽')!;
    expect(gy).toBeTruthy();
    expect((gy.fields.commonSkills as any[]).length).toBeGreaterThan(0);
  });
});

describe('攻略知识库 · 检索', () => {
  const kb = new KnowledgeBase(loadKb());
  const top1 = (q: string) => kb.search(q, { top: 1 }).hits[0]?.card?.id;

  it('武将问法命中武将卡（不被同名的体系卡抢走）', () => {
    expect(top1('关羽带什么战法')).toBe('hero:关羽');
    expect(top1('张机常带什么战法')).toBe('hero:张机');
  });

  it('战法名命中战法卡', () => {
    expect(top1('始计给谁带')).toBe('skill:shiji');
    expect(top1('谋定后动')).toBe('skill:mouding_houdong');
  });

  it('队伍名命中队伍卡', () => {
    expect(top1('三曹阵容怎么配')).toBe('lineup:sancao');
  });

  it('玩家黑话走别名归一', () => {
    expect(top1('关妹怎么配队')).toBe('hero:关银屏');
    expect(top1('大狗厉害吗')).toBe('hero:荀彧');
  });

  it('说「孙权」时不被 XP孙权 抢走；说「XP孙权」时不给普通孙权', () => {
    expect(top1('孙权跟谁搭')).toBe('hero:孙权');
    expect(top1('XP孙权带什么')).toBe('hero:XP孙权');
  });

  it('中文分词：单字与 bigram 都要出（保证「刀」这种单字查询可召回）', () => {
    const t = tokenize('法刀');
    expect(t).toContain('法');
    expect(t).toContain('法刀');
  });

  it('查不到的东西不硬凑（返回空而不是瞎给一条）', () => {
    const r = kb.search('今天晚上吃什么外卖', { top: 3 });
    // 允许有低分命中，但不该出现「名字直接等于查询」级别的强命中
    expect(r.hits.every((h) => h.score < 20)).toBe(true);
  });
});

describe('攻略知识库 · 未上线卡与同名多版本（2026-10-28）', () => {
  const OFFICIAL = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), 'scripts/_official_hero.json'), 'utf8'),
  ) as Array<{ hero_id: number; is_release: number; name: string }>;
  /** 官方 `is_release=0` = 未对玩家开放（NPC 专用），映射规则 h{hero_id-100000} */
  const npcOnly = new Set(
    OFFICIAL.filter((o) => Number(o.is_release) === 0).map((o) => `h${Number(o.hero_id) - 100000}`),
  );

  it('卡库里不许出现未上线的 NPC 卡', () => {
    const db = loadKb();
    const offenders: string[] = [];
    for (const c of db.cards) {
      for (const id of (c.fields?.heroIds as string[] | undefined) ?? []) {
        if (npcOnly.has(id)) offenders.push(`${c.id} → ${id}`);
      }
    }
    // 实测全库唯一 is_release=0 的就是 h10（吕布 群·骑·4C·天下无双，用户说的「神吕布」）
    expect(offenders, offenders.join('；')).toEqual([]);
    expect(npcOnly.has('h10')).toBe(true);
  });

  it('同名多版本逐条列清阵营/兵种/统率/主战法，不给单一 mainSkill', () => {
    const db = loadKb();
    const lvbu = db.cards.find((c) => c.id === 'hero:吕布')!;
    expect(lvbu).toBeTruthy();
    expect(lvbu.fields.heroIds).toEqual(['h3', 'h479']);
    // 有多个版本时 mainSkill 必须留空 —— 写「天下无双」会把鬼吕（辕门射戟）讲错
    expect(lvbu.fields.mainSkill).toBe('');
    const vs = lvbu.fields.variants as Array<{ id: string; faction: string; troop: string; cost: number; mainSkill: string }>;
    expect(vs.map((v) => v.id)).toEqual(['h3', 'h479']);
    expect(vs.find((v) => v.id === 'h479')).toMatchObject({ faction: '群', troop: '弓', mainSkill: '辕门射戟' });
    expect(lvbu.text).toContain('同名 2 个版本');
    expect(lvbu.text).toContain('辕门射戟');
  });
});
