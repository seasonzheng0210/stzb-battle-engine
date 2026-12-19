/**
 * 字段出处守卫（2026-12-06）
 * ---------------------------------------------------------------------------
 * 起因：`scripts/_hot_rebuild.mts`（**已删**）用「第一个合法值」把加点/兵种/特性/宝物补满，
 * 这些值挂着原文的出处标签进了语料，被后续所有机制当成事实（"攻40/谋40"就是这么来的）。
 * 原 `tests/hot_presets.test.ts` 的文件头写着「不许编造」，却没有任何一条断言查出处 —— 原则写在注释里、代码不执行。
 *
 * 这里把原则变成断言：
 *   ① 写入守卫本身的行为（没 src 必须拒绝）
 *   ② 语料：加点不允许带数值指纹（谋40/攻90…，那是预设 freePoints 的写法）除非带 pointsSource
 *   ③ 语料：不允许再出现 `攻40/谋40` 这个已知合成值
 *
 * 用户 2026-12-12：「我不需要什么预设不预设，整个语料库都是两两互打，引擎只是一个评分工具」
 * —— 热门预设整层（`web/hotPresets.ts` / `web/data/hot_presets.json` / `scripts/_hot_rebuild.mts`）
 * 与针对它的两条预设断言（原 ②③）已一并删除，本文件只剩写入守卫 + 语料侧断言。
 */
import { describe, expect, it } from 'vitest';
import { setField, trySetField, clearField, unsourcedFields } from '../scripts/lib/fieldGuard.mjs';
import vtJson from '../web/data/guides/verified_teams.json';

/** 槽位形状（JSON 数据是松散的，这里只声明断言用到的字段） */
interface SlotLike extends Record<string, any> {
  pos?: string;
  heroName?: string;
  points?: string;
  pointsSource?: string;
  pointsCleared?: unknown;
  freePoints?: { attack?: number; strategy?: number };
  treasure?: { treasureId?: number; affix?: { name?: string } };
}
interface SlotRow extends SlotLike {
  team: string;
  name: string;
}

const VT = vtJson as { teams: Array<{ id: string; name: string; slots: SlotLike[] }> };

describe('写入守卫 fieldGuard', () => {
  it('没出处不许写（setField 抛错）', () => {
    const o: Record<string, any> = {};
    expect(() => setField(o, 'points', '全谋', '')).toThrow(/缺少出处/);
    expect(() => setField(o, 'points', '全谋', null as any)).toThrow(/缺少出处/);
    expect(o.points).toBeUndefined();
  });

  it('有出处才写，并记在 _src', () => {
    const o: Record<string, any> = {};
    setField(o, 'points', '全谋', '引证·寒风摧胆魏智详细解析');
    expect(o.points).toBe('全谋');
    expect(o._src.points).toBe('引证·寒风摧胆魏智详细解析');
  });

  it('trySetField 没出处就跳过（诚实留空），不抛错', () => {
    const o: Record<string, any> = {};
    expect(trySetField(o, 'points', '全谋', undefined)).toBe(false);
    expect(o.points).toBeUndefined();
    expect(trySetField(o, 'points', '全谋', '用户指定')).toBe(true);
  });

  it('clearField 删除并留痕（值可回填）', () => {
    const o: Record<string, any> = { points: '攻40/谋40' };
    clearField(o, 'points', '预设泄漏（无出处）', { leakFrom: ['hot-b-x'] });
    expect(o.points).toBeUndefined();
    expect(o._cleared[0]).toMatchObject({ field: 'points', value: '攻40/谋40', reason: '预设泄漏（无出处）' });
  });

  it('unsourcedFields 能揪出无出处的字段', () => {
    expect(unsourcedFields({ points: '全谋' })).toEqual(['points']);
    expect(unsourcedFields({ points: '全谋', pointsSource: '引证·X' })).toEqual([]);
    expect(unsourcedFields({ points: '全谋', _src: { points: '引证·X' } })).toEqual([]);
  });
});

describe('语料 verified_teams · 出处', () => {
  const allSlots: SlotRow[] = VT.teams.flatMap((t) =>
    t.slots.map((s) => ({ ...s, team: t.id, name: t.name })),
  );

  it('加点不允许带数值指纹（谋40 / 攻90 是预设 freePoints 的写法），除非带 pointsSource', () => {
    const bad = allSlots
      .filter((s) => s.points && /[攻防谋速]\s*\d+/.test(String(s.points)) && !s.pointsSource)
      .map((s) => `${s.team} ${s.heroName} ${s.points}`);
    expect(bad).toEqual([]);
  });

  it('不允许再出现「攻40/谋40」这个已知合成值', () => {
    const bad = allSlots.filter((s) => s.points === '攻40/谋40').map((s) => `${s.team} ${s.heroName}`);
    expect(bad).toEqual([]);
  });

  it('被清空的加点必须留痕（pointsCleared），且**无出处的回填**一律禁止', () => {
    // 2026-12-06 放宽：清空后若又被**明确指定**（带 pointsSource，如「用户指定」/引证）
    // 写回，属于合法覆盖；真正要守的是"清空了又被合成值悄悄写回来"。
    const bad = allSlots
      .filter((s) => s.pointsCleared && s.points !== undefined && !s.pointsSource)
      .map((s) => `${s.team} ${s.heroName} ${s.points}`);
    expect(bad, 'pointsCleared 存在但 points 被无出处写回').toEqual([]);
  });
});
