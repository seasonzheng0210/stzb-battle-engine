/**
 * 加点文本解析口径（2026-12-07 统一版）
 * 背景：6 个评分脚本各自抄的 pointsOf 按「攻>防>谋>速」取第一个命中就给 45，
 * 天平加点（攻40/谋40）被当成单属性全加。统一口径见 scripts/lib/pointsText.mjs。
 */
import { describe, expect, it } from 'vitest';
import { pointsFromText } from '../scripts/lib/pointsText.mjs';

const balanced = () => ({ attack: 11, defense: 11, strategy: 12, speed: 11 });
const P = (t: string) => pointsFromText(t, balanced);

describe('pointsFromText 口径', () => {
  it('全X → 45', () => {
    expect(P('全谋')).toEqual({ attack: 0, defense: 0, strategy: 45, speed: 0 });
    expect(P('全攻')).toEqual({ attack: 45, defense: 0, strategy: 0, speed: 0 });
    expect(P('加谋略')).toEqual({ attack: 0, defense: 0, strategy: 45, speed: 0 });
  });

  it('天平加点（数字对）→ 各属性按数字收，不再只取第一个命中', () => {
    expect(P('攻40/谋40')).toEqual({ attack: 40, defense: 0, strategy: 40, speed: 0 });
  });

  it('带数字的「全X」守恒 45 预算：15速+全攻 → 速15 + 攻30', () => {
    expect(P('15速+全攻')).toEqual({ attack: 30, defense: 0, strategy: 0, speed: 15 });
  });

  it('半攻半防 → 平分 45', () => {
    expect(P('半攻半防')).toEqual({ attack: 23, defense: 22, strategy: 0, speed: 0 });
  });

  it('「全攻（速度成长高…5~10点）」→ 仍按全攻（括号里的速度提示无数字不生效）', () => {
    expect(P('全攻（速度成长高，弓兵内战几乎最快，可不加或 5~10 点）')).toEqual({
      attack: 45, defense: 0, strategy: 0, speed: 0,
    });
  });

  it('无法理解 → fallback（不编）', () => {
    expect(P('随便加点好了')).toEqual(balanced());
    expect(P('')).toEqual(balanced());
  });
});

/**
 * 第三参 `budget`（2026-12-11 加、12-13 补进 .d.mts 声明）
 * ---------------------------------------------------------------------------
 * 45 点是**45 级白板男将**的预算。满红跑批是 50 级满红男将 100 点 / 女将 125 点，
 * 不传 budget 就会「人还是满红、点还是白板」—— 不报错、结果全废。
 * 之前 `pointsText.d.mts` 只声明了 2 个参数，tsc 会把第 3 参判成多余（score_cross400 报 TS2554），
 * 等于类型层面在阻止调用方传正确预算。这里把「传了就真生效」钉住，防止声明再次落后于实现。
 */
describe('pointsFromText 第三参 budget（满红跑批预算）', () => {
  it('缺省 45（45 级白板男将）', () => {
    expect(P('全谋')).toEqual({ attack: 0, defense: 0, strategy: 45, speed: 0 });
  });

  it('满红 50 级男将 100 点 / 女将 125 点', () => {
    expect(pointsFromText('全谋', balanced, 100)).toEqual({ attack: 0, defense: 0, strategy: 100, speed: 0 });
    expect(pointsFromText('全谋', balanced, 125)).toEqual({ attack: 0, defense: 0, strategy: 125, speed: 0 });
  });

  it('「全X」守恒新预算：15速+全攻 → 速15 + 攻85', () => {
    expect(pointsFromText('15速+全攻', balanced, 100)).toEqual({ attack: 85, defense: 0, strategy: 0, speed: 15 });
  });

  it('平分也按新预算：半攻半防 100 → 50/50', () => {
    expect(pointsFromText('半攻半防', balanced, 100)).toEqual({ attack: 50, defense: 50, strategy: 0, speed: 0 });
  });

  it('数字对不吃预算（原文写死多少就多少）：攻40/谋40 → 40/40', () => {
    expect(pointsFromText('攻40/谋40', balanced, 100)).toEqual({ attack: 40, defense: 0, strategy: 40, speed: 0 });
  });
});
