import { describe, it, expect } from 'vitest';
import { resolveHero } from '../scripts/lib/heroResolve';

describe('resolveHero 武将名归一', () => {
  it('净名唯一直接命中', () => {
    expect(resolveHero('沙摩柯').heroId).toBe('h524');
    expect(resolveHero('吕蒙').heroId).toBe('h35');
  });

  it('别名表精确匹配（鬼吕/弓诸葛等）', () => {
    const r = resolveHero('弓诸葛(诸葛亮·弓)');
    expect(r.heroId).toBeTruthy();
    expect(r.heroName).toContain('诸葛');
  });

  it('带括号阵营消歧：荀彧(魏) → 魏骑 h24，而非汉步 h794', () => {
    const r = resolveHero('荀彧(魏)');
    expect(r.heroId).toBe('h24');
  });

  it('骑吕布 → 骑兵卡 h3（汉骑），排除未上线的 h10（群骑）', () => {
    const r = resolveHero('骑吕布');
    expect(r.heroId).toBe('h3');
  });

  it('群貂蝉 → 群阵营 h337（前缀阵营消歧）', () => {
    const r = resolveHero('群貂蝉');
    expect(r.heroId).toBe('h337');
  });

  it('同名双卡频次接近 → 不猜，标 unresolved', () => {
    // 荀彧(80:13=6.2x)、孙坚(8:4=2x) 仍在 10:1 门槛下 → unresolved
    expect(resolveHero('荀彧').heroId).toBeNull();
    expect(resolveHero('孙坚').heroId).toBeNull();
  });

  it('同名双卡频次碾压(≥10 且 ≥10 倍) → 跟语料主流卡（貂蝉 62:6 → h337）', () => {
    // 2026-12-16 完成 19 槽 群貂蝉 错配修复后，语料 h337=62 / h5=6（10.3 倍）→ 触发「频次碾压默认」
    expect(resolveHero('貂蝉').heroId).toBe('h337');
  });

  it('组合名/二选一 → unresolved（不静默取第一个）', () => {
    expect(resolveHero('关兴&张苞').heroId).toBeNull();
    expect(resolveHero('张奂/关兴&张苞').heroId).toBeNull();
  });

  it('SP/XP 前缀卡响应净名', () => {
    const r = resolveHero('XP陆逊');
    expect(r.heroId).toBeTruthy();
    expect(r.heroName).toContain('陆逊');
  });

  it('名称+阵营前缀带括注/斜线（「群貂蝉(网红)」「群貂蝉/妲己」）→ h337（2026-12-16 回归）', () => {
    expect(resolveHero('群貂蝉(网红)').heroId).toBe('h337');
    expect(resolveHero('群貂蝉/妲己').heroId).toBe('h337');
  });

  it('同名异将前缀消歧回归：群董卓h9 / 汉孙坚h805 / 魏司马懿h472 / 群吕布h479', () => {
    expect(resolveHero('群董卓').heroId).toBe('h9');
    expect(resolveHero('汉孙坚').heroId).toBe('h805');
    expect(resolveHero('魏司马懿').heroId).toBe('h472');
    expect(resolveHero('群吕布').heroId).toBe('h479');
  });

  it('空串 → unresolved', () => {
    expect(resolveHero('').heroId).toBeNull();
  });
});
