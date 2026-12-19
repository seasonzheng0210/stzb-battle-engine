/**
 * 攻略原文「阵容块」切分（2026-12-12 回归用例）
 * ---------------------------------------------------------------------------
 * 钉住的事故：`_out_cbg/guide_reg/<id>.json` 把一篇攻略的所有槽位**平铺成一个数组**，
 * 阵容块边界在那一步就丢了；下游注册器只能按「大营开新队、否则顺次填空位」猜，
 * 猜错就把两套阵容拼成一队 → 42 支玩家组不出来的坏数据。
 *
 * 这里钉三件事：
 *   ① 两种排版惯例都要切得开（标位三连 / 无名三连）
 *   ② 说明行不许被当成配置行（「混乱：无法普攻！」与配置行同形，曾整个块误判）
 *   ③ 真实原文回放：gt-044 那篇（荀彧占两格的标本）必须切出 12 块，
 *      且「二赛季郭狗配置如下」那块的三将 = 荀彧 / 郭嘉 / 法正（登记里丢掉的法正）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseTeamBlocks, findBlockForHeroes } from '../scripts/lib/guideBlocks';

describe('块切分 ① 两种排版惯例', () => {
  it('标位三连（前锋/中军/大营 顺序任意）', () => {
    const text = [
      '二赛季小魏骑阵容',
      '前锋 郭嘉:始计+伐谋',
      '中军 小郭:锋矢+占必',
      '大营 荀彧:楚歌+深谋',
    ].join('\n');
    const b = parseTeamBlocks(text);
    expect(b).toHaveLength(1);
    expect(b[0].slots.map((s) => s.pos)).toEqual(['前锋', '中军', '大营']);
    expect(b[0].slots.map((s) => s.hero)).toEqual(['郭嘉', '小郭', '荀彧']);
    expect(b[0].heading).toBe('二赛季小魏骑阵容');
  });

  it('无名三连（原文以「XX配置如下」开场，三行只写将+战法）', () => {
    const text = [
      '二赛季郭狗配置如下',
      '荀彧:楚歌，深谋，轻骑，疾行，乱阵，加谋',
      '郭嘉:大火，避其，轻骑，疾行，乱阵，加谋',
      '法正:锋矢，占必，轻骑，疾行，难测，加速',
    ].join('\n');
    const b = parseTeamBlocks(text);
    expect(b).toHaveLength(1);
    expect(b[0].slots.map((s) => s.hero)).toEqual(['荀彧', '郭嘉', '法正']);
    expect(b[0].slots[0].skills.slice(0, 3)).toEqual(['楚歌', '深谋', '轻骑']);
    expect(b[0].slots.every((s) => s.pos === null)).toBe(true);
  });
});

describe('块切分 ② 说明行不许误判为配置行', () => {
  it('「混乱：无法普攻！」这类效果解释与配置行同形，必须拒掉', () => {
    const text = ['关于郭嘉战法的几个效果解读', '混乱:无法普攻！', '暴走:敌我不分！', '怯战:不能普攻！'].join('\n');
    expect(parseTeamBlocks(text)).toHaveLength(0);
  });

  it('两套阵容隔得太远（超 maxSpan）不拼成一块', () => {
    const far = 'x'.repeat(600);
    const text = ['大营 荀彧:楚歌+深谋', '中军 郭嘉:大火+避其', '前锋 法正:锋矢+占必', far, '大营 灵帝:道行+兼弱', '中军 吕蒙:河内+反计', '前锋 郭嘉:大赏+神兵'].join('\n');
    const b = parseTeamBlocks(text);
    expect(b).toHaveLength(2);
    expect(b.every((x) => x.slots.length === 3)).toBe(true);
  });

  it('纯散文（没有配置行）→ 空数组，交给调用方回退旧逻辑', () => {
    expect(parseTeamBlocks('这队很强，随便打都能赢。配将思路就是堆谋略，注意别带错了。')).toHaveLength(0);
    expect(parseTeamBlocks('')).toHaveLength(0);
  });
});

describe('块切分 ③ 真实原文回放（gt-044 标本）', () => {
  const raw = JSON.parse(readFileSync(new URL('../web/data/guides/ds_articles.json', import.meta.url), 'utf8'));
  const text: string | undefined = raw.articles?.['5cc3ff2d66636f3117c18554']?.text;

  it('该篇必须切出 12 套独立阵容（登记器把它们拼成了一支队）', () => {
    expect(text, 'ds_articles 里应有这篇原文').toBeTruthy();
    const blocks = parseTeamBlocks(text!);
    expect(blocks).toHaveLength(12);
  });

  it('「二赛季郭狗配置如下」那块的三将是 荀彧/郭嘉/法正 —— 法正在登记里被丢了', () => {
    const blocks = parseTeamBlocks(text!);
    const hit = findBlockForHeroes(blocks, ['荀彧', '郭嘉', '法正']);
    expect(hit, '按三将应能定位到郭狗块').toBeTruthy();
    expect(hit!.heading).toContain('郭狗');
    expect(hit!.slots.map((s) => s.hero)).toEqual(['荀彧', '郭嘉', '法正']);
  });

  it('块偏移可回原文取证（evidence 必须是原文子串）', () => {
    const blocks = parseTeamBlocks(text!);
    for (const b of blocks) {
      expect(text!.slice(b.start, b.end)).toBe(b.evidence);
      expect(b.start).toBeLessThan(b.end);
    }
  });
});

describe('findBlockForHeroes', () => {
  const blocks = [{ index: 0, start: 0, end: 10, heading: '', evidence: '',
    slots: [
      { pos: '大营' as const, hero: '荀彧', skills: [], raw: '' },
      { pos: '中军' as const, hero: '郭嘉', skills: [], raw: '' },
      { pos: '前锋' as const, hero: '法正', skills: [], raw: '' },
    ] }];

  it('三将齐全 → 命中', () => {
    expect(findBlockForHeroes(blocks, ['法正', '荀彧', '郭嘉'])).toBeTruthy();
  });

  it('三将不满 / 有空值 → 不命中（宁可不修，也不猜）', () => {
    expect(findBlockForHeroes(blocks, ['荀彧', '郭嘉'])).toBeNull();
    expect(findBlockForHeroes(blocks, ['荀彧', '郭嘉', ''])).toBeNull();
    expect(findBlockForHeroes(blocks, ['荀彧', '郭嘉', '吕布'])).toBeNull();
  });

  it('别名/括注能容忍（「祝融」对「祝融夫人」）', () => {
    const b2 = [{ ...blocks[0], slots: [
      { pos: '大营' as const, hero: '祝融', skills: [], raw: '' },
      { pos: '中军' as const, hero: '华雄', skills: [], raw: '' },
      { pos: '前锋' as const, hero: '木鹿大王', skills: [], raw: '' },
    ] }];
    expect(findBlockForHeroes(b2, ['祝融夫人', '华雄', '木鹿大王'])).toBeTruthy();
  });
});
