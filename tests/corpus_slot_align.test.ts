/**
 * 语料配将：格内「阵营 / 兵种」对齐（2026-12-12 回归用例）
 * ---------------------------------------------------------------------------
 * 钉住的是 `scripts/corpus_plan.mts` 里一个把整条链路跑成空结果的 bug：
 * 语料 `verified_teams.json` 的 `slot.troop` 存中文单字（骑/步/弓），
 * 武将库 `heroes.json` 的 `troopType` 存英文官方键（cavalry/infantry/archer），
 * 2026-12-05 起代码直接 `String(h.troopType) !== s.troop` 原文比较 —— 两边词表不相交，
 * 于是**每一格都判缺将**，任何号档都输出「A 0 ｜ C 缺 797」，网页端调同一条脚本一起废。
 *
 * 用例分三层：
 *   ① 纯函数边界：归一、阵营不符、兵种不符、空卡
 *   ② 数据契约：两库词表确实不相交（原文比较必假）—— 将来若某天两库统一口径，
 *      这条会红，提醒把归一逻辑和本文件一起改掉，而不是留着一段「碰巧还能跑」的代码
 *   ③ 真实数据回放：797 支语料队、每格官方 `heroIds[0]` 都必须对齐自己那格标注
 *      （回退成原文比较时这条立刻红：0/797）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { TROOP_CHAR, heroMatchesSlot, troopChar } from '../scripts/lib/slotAlign';
import { TROOP_CHAR as WEB_TROOP_CHAR } from '../web/heroes';

const heroesRaw = JSON.parse(readFileSync(new URL('../web/data/heroes.json', import.meta.url), 'utf8'));
const HEROES = (Array.isArray(heroesRaw) ? heroesRaw : heroesRaw.heroes) as Array<Record<string, any>>;
const BY_ID = new Map(HEROES.map((h) => [String(h.id), h]));

interface VTSlot {
  pos: string; heroName: string; heroIds: string[];
  faction?: string; troop?: string;
}
const vtRaw = JSON.parse(
  readFileSync(new URL('../web/data/guides/verified_teams.json', import.meta.url), 'utf8'),
) as { teams: Array<{ id: string; name: string; slots: VTSlot[] }> };
const TEAMS = vtRaw.teams;

describe('兵种归一', () => {
  it('英文官方键 → 中文单字', () => {
    expect(troopChar('cavalry')).toBe('骑');
    expect(troopChar('infantry')).toBe('步');
    expect(troopChar('archer')).toBe('弓');
  });

  it('已是中文 / 未知值 / 空值：原样返回（不猜、不兜底成某个兵种）', () => {
    expect(troopChar('步')).toBe('步');
    expect(troopChar('')).toBe('');
    expect(troopChar(undefined)).toBe('');
    expect(troopChar('siege')).toBe('siege');
  });

  it('与浏览器端 web/heroes.ts 的 TROOP_CHAR 完全一致（防两份口径漂移）', () => {
    expect(TROOP_CHAR).toEqual(WEB_TROOP_CHAR);
  });
});

describe('格对齐：回归 bug 本身', () => {
  it('语料「蜀·步」+ 刘备 h16（troopType=infantry）→ 必须命中', () => {
    const liubei = BY_ID.get('h16')!;
    expect(liubei.name).toBe('刘备');
    expect(liubei.troopType).toBe('infantry');
    expect(heroMatchesSlot({ faction: '蜀', troop: '步' }, liubei)).toBe(true);
  });

  it('原文比较必然为假 —— 这就是 bug 的根因（数据契约）', () => {
    const liubei = BY_ID.get('h16')!;
    // 旧写法：String(h.troopType) !== s.troop
    expect(String(liubei.troopType) === '步').toBe(false);
  });

  it('两库词表不相交（若将来统一口径，这条会红：请同步改 slotAlign 与本用例）', () => {
    const corpusTroops = new Set(TEAMS.flatMap((t) => t.slots.map((s) => s.troop)).filter(Boolean));
    const heroTroops = new Set(HEROES.map((h) => String(h.troopType ?? '')).filter(Boolean));
    expect([...corpusTroops].sort()).toEqual(['弓', '步', '骑']);
    expect([...heroTroops].sort()).toEqual(['archer', 'cavalry', 'infantry']);
    expect([...corpusTroops].filter((x) => heroTroops.has(x!))).toEqual([]);
  });
});

describe('格对齐：边界', () => {
  it('阵营不符 → 不命中（肉步要 蜀·步，号里的 h803 是 汉·步刘备）', () => {
    const h803 = BY_ID.get('h803')!;
    expect(h803.name).toBe('刘备');
    expect(h803.troopType).toBe('infantry');
    expect(heroMatchesSlot({ faction: '蜀', troop: '步' }, h803)).toBe(false);
  });

  it('兵种不符 → 不命中（同阵营、不同兵种）', () => {
    const zhangliao = BY_ID.get('h27')!; // 魏·cavalry
    expect(heroMatchesSlot({ faction: '魏', troop: '骑' }, zhangliao)).toBe(true);
    expect(heroMatchesSlot({ faction: '魏', troop: '步' }, zhangliao)).toBe(false);
  });

  it('语料格缺省某字段 = 该维度不约束', () => {
    const lvbu = BY_ID.get('h479')!; // 群·archer
    expect(heroMatchesSlot({}, lvbu)).toBe(true);
    expect(heroMatchesSlot({ troop: '弓' }, lvbu)).toBe(true);
    expect(heroMatchesSlot({ faction: '群' }, lvbu)).toBe(true);
  });

  it('卡不存在 → 不命中（不能拿空记录当命中）', () => {
    expect(heroMatchesSlot({ faction: '魏', troop: '步' }, undefined)).toBe(false);
    expect(heroMatchesSlot({ faction: '魏', troop: '步' }, null)).toBe(false);
  });
});

describe('格对齐：真实数据全量回放', () => {
  it('797 支语料队、每格官方 heroIds[0] 都对齐该格标注', () => {
    const bad: string[] = [];
    let slots = 0;
    for (const t of TEAMS) {
      for (const s of t.slots) {
        slots += 1;
        const hid = String(s.heroIds?.[0] ?? '');
        const h = BY_ID.get(hid);
        if (!h) { bad.push(`${t.id}/${s.pos}: 库里没有 ${hid}`); continue; }
        if (!heroMatchesSlot(s, h)) {
          bad.push(`${t.id}/${s.pos} ${s.heroName}: 语料要 ${s.faction}·${s.troop}，卡是 ${h.faction}·${h.troopType}`);
        }
      }
    }
    expect(TEAMS.length).toBeGreaterThan(700);
    expect(slots).toBeGreaterThan(2000);
    expect(bad).toEqual([]);
  });
});
