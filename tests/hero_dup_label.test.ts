import { describe, it, expect } from 'vitest';
import { ALL_HEROES } from '../web/heroes';
import { heroTag, heroTagSuffix, isDupNameHero } from '../web/heroes';

describe('重名武将标明 阵营·兵种·赛季（2026-12-16 用户口径）', () => {
  it('重名将貂蝉：汉 h5 与 群 h337 都带阵营·兵种·赛季', () => {
    expect(isDupNameHero('貂蝉')).toBe(true);
    expect(heroTag('h5')).toBe('貂蝉（汉·弓·普通）');
    expect(heroTag('h337')).toBe('貂蝉（群·步·普通）');
    expect(heroTagSuffix('h337')).toBe('群·步·普通');
  });

  it('S2 / S3 / XP / SP 重名将赛季随卡标注', () => {
    expect(heroTag('h479')).toBe('吕布（群·弓·S2）');
    expect(heroTag('h3')).toBe('吕布（汉·骑·普通）');
    expect(heroTagSuffix('h480')).toBe('汉·步·S2');
    expect(heroTagSuffix('h496')).toBe('蜀·弓·S3');
    expect(heroTagSuffix('h807')).toBe('晋·步·XP');
    expect(heroTagSuffix('h102010')).toBe('群·步·SP');
  });

  it('非重名将只给 阵营·兵种（不追加赛季）', () => {
    expect(isDupNameHero('张机')).toBe(false);
    expect(heroTag('h526')).toBe('张机（汉·弓）');
    expect(heroTagSuffix('h526')).toBe('汉·弓');
  });

  it('全库重名判定与 heroes.json 一致：≥2 张同名卡才算重名', () => {
    const cnt = new Map<string, number>();
    for (const h of ALL_HEROES) cnt.set(h.name, (cnt.get(h.name) ?? 0) + 1);
    const dups = [...cnt.entries()].filter(([, n]) => n > 1);
    expect(dups.length).toBeGreaterThan(0);
    for (const [name, n] of dups) expect(isDupNameHero(name), name).toBe(n > 1);
    expect(isDupNameHero('不存在的将')).toBe(false);
  });
});
