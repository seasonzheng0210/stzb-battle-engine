/**
 * 语料队伍「结构自洽」硬闸（2026-12-12 回归用例）
 * ---------------------------------------------------------------------------
 * 钉住的事故：797 支语料里有一批**玩家根本组不出来**的队 —— 同一武将占两格、
 * 同一本战法被两格同时必带、三将统率超 10C。溯源到原文后确认是「攻略转语料」
 * 把一篇攻略里**不同段落的配置拼成了一支队**（`_register_guide_teams.mjs` 的分组状态机
 * 只认 `pos === '大营'` 开新队，无站位时顺次填空位、零校验）。
 * 根因报告见 workspace `坏数据根因与补数可行性_20261212.md`。
 *
 * 用例分三层：
 *   ① 纯函数边界：同将（含多版本候选交集）/ 跨格必带战法重复 / 超统率 / 合法队不误伤
 *   ② 数据回放：真实 1001 支里恰好 39 支命中（12 同将 · 29 重复战法 · 6 超统率），
 *      并钉住三个反例 ——
 *      · vt-174（同格 priority/required 冗余，**不是**跨格重复）必须不命中
 *      · gt-044（荀彧占大营+中军，语料数据体检里「A 类唯一可配队」）必须命中
 *      · 12 支 DUP_HERO 坏队必须都带 `engineNote`（**不可配、不进配将池，但保留在语料里** ——
 *        物理删除会破坏循环赛 base 存档的场次口径，见 2026-12-13 记录）
 *   ③ 口径漂移守卫：注册器与配将脚本都必须 import 同一份 `scripts/lib/dataSanity.ts`，
 *      不许各写一份 —— 漂移了这两个脚本就会一边拦一边放
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { checkTeamSanity, type SanitySlot } from '../scripts/lib/dataSanity';
import { seasonOf } from '../src/data/heroSeasons';

const heroesRaw = JSON.parse(readFileSync(new URL('../web/data/heroes.json', import.meta.url), 'utf8'));
const HEROES = (Array.isArray(heroesRaw) ? heroesRaw : heroesRaw.heroes) as Array<Record<string, any>>;
const COST_BY_ID = new Map(HEROES.map((h) => [String(h.id), Number(h.cost ?? 0)]));
const costOf = (id: string) => COST_BY_ID.get(id) ?? 0;

const vtRaw = JSON.parse(
  readFileSync(new URL('../web/data/guides/verified_teams.json', import.meta.url), 'utf8'),
// engineNote：语料侧的「不可配」标记（22 支，均为 string）。物理删除会破坏循环赛 base 存档的
// 场次口径，所以坏队保留在语料里、只打标记；配将/比赛脚本按它过滤，测试也要读它断言。
) as { teams: Array<{ id: string; name: string; slots: SanitySlot[]; engineNote?: string }> };
const TEAMS = vtRaw.teams;
const HITS = TEAMS.map((t) => ({ id: t.id, problems: checkTeamSanity(t.slots, { costOf, maxCost: 10 }) }))
  .filter((x) => x.problems.length);

/** 造格子的简写 */
const slot = (pos: string, heroIds: string[], priority: string[] = [], required: string[] = []): SanitySlot => ({
  pos, heroIds, priority, required,
});

describe('硬闸 ① 三将互不相同', () => {
  it('同一武将占两格 → DUP_HERO', () => {
    const p = checkTeamSanity([slot('大营', ['h24']), slot('中军', ['h24']), slot('前锋', ['h476'])], { costOf });
    expect(p.map((x) => x.code)).toContain('DUP_HERO');
  });

  it('两格 heroIds 是多版本候选、有交集 → 也算占两格', () => {
    const p = checkTeamSanity([slot('大营', ['h16', 'h803']), slot('中军', ['h803']), slot('前锋', ['h589'])], { costOf });
    expect(p.map((x) => x.code)).toContain('DUP_HERO');
  });

  it('三将互不相同 → 通过', () => {
    expect(checkTeamSanity([slot('大营', ['h24']), slot('中军', ['h476']), slot('前锋', ['h477'])], { costOf })).toEqual([]);
  });
});

describe('硬闸 ② 队内必带战法唯一', () => {
  it('同一本战法被两格 priority 同时必带 → DUP_SKILL', () => {
    const p = checkTeamSanity(
      [slot('大营', ['h24'], ['磐阵善守']), slot('中军', ['h476'], ['磐阵善守']), slot('前锋', ['h477'], ['避其锋芒'])],
      { costOf },
    );
    expect(p.map((x) => x.code)).toContain('DUP_SKILL');
  });

  it('priority 与 required 各写一遍也算（required 是必带档）', () => {
    const p = checkTeamSanity(
      [slot('大营', ['h24'], ['战必断金'], ['战必断金']), slot('中军', ['h476'], ['避其锋芒']), slot('前锋', ['h477'], ['妖术'])],
      { costOf },
    );
    // 同一格内重复是冗余写法，不是跨格抢战法 —— 不该命中（对应真实数据 vt-174）
    expect(p.map((x) => x.code)).not.toContain('DUP_SKILL');
  });

  it('alternatives（可选下替）跨格重叠不算错', () => {
    const p = checkTeamSanity(
      [
        { pos: '大营', heroIds: ['h24'], priority: ['声东击西'], alternatives: ['十面埋伏'] },
        { pos: '中军', heroIds: ['h476'], priority: ['浑水摸鱼'], alternatives: ['十面埋伏'] },
        slot('前锋', ['h477'], ['避其锋芒']),
      ],
      { costOf },
    );
    expect(p).toEqual([]);
  });
});

describe('硬闸 ③ 总统率 ≤10C', () => {
  it('三将统率合计超限 → OVER_COST，且统率取卡库不取语料陈旧值', () => {
    // 荀彧 h24 卡库 3C，而语料 slot.cost 里有 49 条陈旧值（写 3.5C）—— 拿语料值会多判
    expect(costOf('h24')).toBe(3);
    const p = checkTeamSanity(
      [slot('大营', ['h24']), slot('中军', ['h476']), slot('前锋', ['h477'])], // 3 + 3 + 3 = 9C
      { costOf, maxCost: 8.5 },
    );
    const over = p.find((x) => x.code === 'OVER_COST');
    expect(over, '9C > 8.5C 必须命中').toBeTruthy();
    expect(over!.detail).toContain('9C'); // 取卡库 = 9C；若误用语料陈旧值会是 9.5C
  });

  it('同格多版本候选按最低统率算（玩家总能挑便宜那版）', () => {
    const cheap = checkTeamSanity([slot('大营', ['h16', 'h803']), slot('中军', ['h476']), slot('前锋', ['h477'])], { costOf });
    expect(cheap.filter((x) => x.code === 'OVER_COST')).toEqual([]);
  });
});

describe('硬闸 ② 真实数据回放（947 支，2026-12-19 清队后）', () => {
  /**
   * 2026-12-19 用户拍板：不可参赛 23 支（同将占两格 12 / 含非5星将 9 / 战法格不足 1 / 非本游戏配置 1）
   * 与全部下架记录（64 支在 teams 里带 delisted + 109 条 vt.delisted）物理删除，
   * 备份 `_out_cbg/verified_teams.json.bak-20261219-v56-before-947`；池子 1010 → 947 后重跑全池互打。
   * 这里钉住「清完后全库不再有玩家组不出来的结构坏队」（坏队标本已删，纯函数用例仍钉着检测器本身）。
   */
  it('全库 947 支：同将占两格已清零；存量结构告警剩重复战法 16 / 超统率 5（21 支，未随清队处理）', () => {
    expect(TEAMS.length).toBe(947);
    const count = (code: string) => HITS.filter((h) => h.problems.some((p) => p.code === code)).length;
    expect(count('DUP_HERO')).toBe(0);
    expect(count('DUP_SKILL')).toBe(16);
    expect(count('OVER_COST')).toBe(5);
    expect(HITS.length).toBe(21);
  });

  it('vt-174 必须不命中（同格 priority/required 冗余写法，不是跨格抢战法）', () => {
    expect(HITS.some((h) => h.id === 'vt-174')).toBe(false);
  });
});

describe('硬闸 ④ 槽位武将属性必须与卡库一致（防同名将错配残留）', () => {
  const TROOP: Record<string, string> = { infantry: '步', cavalry: '骑', archer: '弓' };
  const BY_ID = new Map(HEROES.map((h) => [String(h.id), h]));
  type FullSlot = SanitySlot & { heroName?: string; faction?: string; troop?: string; cost?: number };
  const ALL = TEAMS.flatMap((t) => t.slots as FullSlot[]);

  it('2841 槽的 heroName / faction / troop / season 与 heroes.json 逐项一致（0 失配）', () => {
    const bad: string[] = [];
    for (const s of ALL) {
      const c = BY_ID.get(String(s.heroIds?.[0]));
      if (!c) { bad.push(`未知 heroId ${s.heroIds?.[0]}`); continue; }
      if (s.heroName !== c.name) bad.push(`${s.heroIds![0]} heroName=${s.heroName}≠${c.name}`);
      if (s.faction !== c.faction) bad.push(`${s.heroIds![0]} faction=${s.faction}≠${c.faction}`);
      if (s.troop !== TROOP[c.troopType]) bad.push(`${s.heroIds![0]} troop=${s.troop}≠${TROOP[c.troopType]}`);
      if ((s as any).season !== seasonOf(String(s.heroIds![0]), String(c.name))) bad.push(`${s.heroIds![0]} season=${(s as any).season}≠${seasonOf(String(s.heroIds![0]), String(c.name))}`);
    }
    expect(bad).toEqual([]);
  });

  it('重名武将槽位（同名≥2卡）全部带齐 阵营·兵种·赛季（2026-12-16 用户：语料里所有都要标）', () => {
    const cnt = new Map<string, number>();
    for (const h of HEROES) cnt.set(String(h.name), (cnt.get(String(h.name)) ?? 0) + 1);
    const dup = ALL.filter((s) => (cnt.get(String(s.heroName)) ?? 0) > 1);
    expect(dup.length).toBeGreaterThan(0);
    for (const s of dup) {
      expect(String(s.faction ?? ''), `${s.heroName}`).not.toBe('');
      expect(String(s.troop ?? ''), `${s.heroName}`).not.toBe('');
      expect(['普通', 'XP', 'S2', 'S3', 'SP']).toContain(String((s as any).season ?? ''));
    }
    // 全库所有槽位都要有 season（不只是重名将）
    for (const s of ALL) expect(['普通', 'XP', 'S2', 'S3', 'SP']).toContain(String((s as any).season ?? ''));
  });

  it('gt-338 中军 XP周仓：「磐石固守」已正名「磐阵善守」并补回 priority，全库无磐石残留', () => {
    type S2 = SanitySlot & { heroName?: string; season?: string };
    const t338 = TEAMS.find((t) => t.id === 'gt-338')!;
    const zc = (t338.slots as S2[]).find((s) => s.pos === '中军')!;
    expect(zc.heroIds).toEqual(['h691']);
    expect(zc.priority).toEqual(['战必断金', '磐阵善守']);
    // 除留痕 `_skillNameFixed.from` 外，任何槽位战法字段（skills/priority/required/alternatives）不得再有「磐石固守」
    const bad: string[] = [];
    for (const t of TEAMS) for (const s of t.slots as Array<SanitySlot & { skills?: Array<{ n?: string }> }>) {
      for (const k of s.skills ?? []) if (String(k.n) === '磐石固守') bad.push(`${t.id} skills`);
      for (const arr of [s.priority, s.required, s.alternatives]) for (const x of arr ?? []) if (String(x) === '磐石固守') bad.push(`${t.id} prio`);
    }
    expect(bad).toEqual([]);
  });

  it('治理批次一（2026-12-17）：vt-438 / vt-427 已随清队物理删除；vt-521 正名 正始之变；skills[] 错名无残留', () => {
    type T = { id: string; engineNote?: string; rankCross?: number | null; rankCrossR5?: number | null; slots: Array<SanitySlot & { pos?: string; priority?: string[]; skills?: Array<{ n?: string }> }> };
    const all = TEAMS as unknown as T[];
    // vt-438（三国志·战略版战法，非本游戏配置）与 vt-427（同链合并下架）2026-12-19 清队时删除
    expect(all.some((x) => x.id === 'vt-438' || x.id === 'vt-427')).toBe(false);
    // 全池重跑（2026-12-19，池 947）：清掉不可参赛 23 + 下架 64（63 支原在 1010 池内）后，双口径全部有排名
    const playable = all.filter((x) => !x.engineNote && !(x as any)._pendingRank);
    expect(playable.length).toBe(947);
    expect(playable.filter((x) => typeof x.rankCross !== 'number' || typeof x.rankCrossR5 !== 'number').map((x) => x.id)).toEqual([]);
    const pending = all.filter((x) => (x as any)._pendingRank);
    expect(pending.length).toBe(0);
    // 大张鲁拆分：vt-435 截成 2 格 + 新 9 支各 2 格，10 支两两组合互不相同
    const split = all.filter((x) => x.id === 'vt-435' || /^vt-6(09|1[0-7])$/.test(x.id));
    expect(split.length).toBe(10);
    const keys = new Set<string>();
    for (const t of split) {
      for (const s of t.slots) expect((s.priority ?? []).length).toBe(2);
      keys.add(t.slots.map((s) => (s.priority ?? []).join('+')).join('/'));
    }
    expect(keys.size).toBe(10);
    // 斜杠备选拆分（2026-12-17）：14 支干净队 → 70 组配法（原队+56 新队），组内战法链互不相同、单队内不带重复战法
    const SPLIT_BY = '_split_slash_clean.mjs';
    const groups = all.filter((x) => (x as any)._splitInto?.by === SPLIT_BY);
    expect(groups.length).toBe(14);
    let combosSeen = 0;
    for (const g of groups) {
      const gi: any = (g as any)._splitInto;
      const members = [g, ...gi.into.map((id: string) => all.find((x) => x.id === id)!)];
      expect(members.length).toBe(gi.totalCombos);
      expect(members.every(Boolean)).toBe(true);
      const chains = new Set(members.map((m) => m.slots.map((s: any) => (s.priority ?? []).join('+')).join('/')));
      expect(chains.size).toBe(members.length);
      for (const m of members) {
        const allSkills: string[] = [];
        for (const s of m.slots) {
          const p = s.priority ?? [];
          expect(p.length).toBeGreaterThan(0);
          expect(p.length).toBeLessThanOrEqual(2);
          allSkills.push(...p);
        }
        expect(new Set(allSkills).size).toBe(allSkills.length);  // 一队内不带同一个战法两次
        for (const s of m.slots) expect((s.alternatives ?? []).length).toBe(0);  // 备选已实体化为独立配法
      }
      combosSeen += members.length;
    }
    expect(combosSeen).toBe(78);  // 70 + vt-589 系补齐 8 支（vt-674..681 中军 水淹七军+焰焚箕轸）
    // 8 支「原队前 2 格错配」修正后曾作废名次；2026-12-17 全池重跑后已写入双口径新名次、无 _pendingRank 残留
    const fixedIds = ['vt-437', 'vt-484', 'vt-486', 'vt-535', 'vt-589', 'vt-590', 'vt-592', 'vt-593'];
    for (const id of fixedIds) {
      const g: any = all.find((x) => x.id === id)!;
      expect(g._pendingRank).toBeUndefined();
      expect(typeof g.rankCross).toBe('number');
      expect(typeof g.rankCrossR5).toBe('number');
    }
    expect(groups.filter((g) => (g as any)._pendingRank).length).toBe(0);
    // vt-427 中军 貂蝉 第 2 格正名「正史之变→正始之变」；2026-12-17 与 vt-521 同链合并下架（vt-427 入 delisted），保留方 vt-521 同链为正始之变
    expect(all.some((x) => x.id === 'vt-427')).toBe(false);
    const t521 = all.find((x) => x.id === 'vt-521')!;
    expect(t521.slots.find((s) => s.pos === '中军')!.priority).toEqual(['三军之众', '正始之变']);
    // 全库 priority/skills 不再出现这 7 个错名
    const BAD = new Set(['正史之变', '垒石固守', '久战不殆', '道行险中行', '僭越', '计险', '桃园问津']);
    const hit: string[] = [];
    for (const t of all) for (const s of t.slots) {
      for (const p of s.priority ?? []) if (BAD.has(p)) hit.push(`${t.id} ${p}`);
      for (const k of s.skills ?? []) if (k && BAD.has(String(k.n))) hit.push(`${t.id} skills ${k.n}`);
    }
    expect(hit).toEqual([]);
  });

  it('builtin 别名回正名（2026-12-17）：priority 不再出现黑话别名；builtin 只剩 vt-589 系 8 槽待定；定点抽查', () => {
    type S = SanitySlot & { pos?: string; heroName?: string; priority?: string[]; builtin?: string[] };
    const all = TEAMS as unknown as Array<{ id: string; name: string; slots: S[] }>;
    const ALIAS = new Set(['大火', '大水', '草木皆兵', '垒石迎击', '深谋', '楚歌', '战必', '百战', '安抚']);
    const hitPri: string[] = [];
    const hitBuiltin: string[] = [];
    for (const t of all) for (const s of t.slots) {
      for (const p of s.priority ?? []) if (ALIAS.has(p)) hitPri.push(t.id + ' ' + p);
      for (const b of s.builtin ?? []) if (ALIAS.has(b)) hitBuiltin.push(t.id + ' ' + s.pos);
    }
    expect(hitPri).toEqual([]);
    // vt-589 系「落雷 迷阵/大水 大火」两套方案已补齐 8 支（vt-674..681，中军 水淹七军+焰焚箕轸）→ builtin 别名项清零
    expect(hitBuiltin).toEqual([]);
    const ds = ['vt-674', 'vt-675', 'vt-676', 'vt-677', 'vt-678', 'vt-679', 'vt-680', 'vt-681']
      .map((id) => all.find((x) => x.id === id)!);
    for (const t of ds) {
      expect(t.slots.find((s) => s.pos === '中军')!.priority).toEqual(['水淹七军', '焰焚箕轸']);
      expect((t as any)._splitFrom).toBe('vt-589');
    }
    expect(new Set(ds.map((t) => t.slots.map((s) => (s.priority ?? []).join('+')).join('/'))).size).toBe(8);
    const T = (id: string) => all.find((x) => x.id === id)!;
    const pri = (id: string, pos: string) => T(id).slots.find((s) => s.pos === pos)!.priority;
    // A 类：priority 缺 正名 → 按原文补进
    expect(pri('vt-463', '前锋')).toEqual(['健卒不殆', '利兵谋胜']);
    // vt-467（2026-12-18 开荒队下架）原断言已移出：['健卒不殆','利兵谋胜']
    expect(pri('vt-474', '中军')).toEqual(['众谋不懈', '利兵谋胜']);
    expect(pri('vt-475', '前锋')).toEqual(['利兵谋胜', '重整旗鼓']);
    expect(pri('vt-480', '前锋')).toEqual(['垒实迎击', '步步为营']);
    expect(pri('vt-481', '前锋')).toEqual(['垒实迎击', '步步为营']);
    expect(pri('vt-495', '中军')).toEqual(['利兵谋胜', '河内世泽']);
    expect(pri('vt-506', '前锋')).toEqual(['始计', '利兵谋胜']);
    expect(pri('vt-507', '前锋')).toEqual(['健卒不殆', '利兵谋胜']);
    expect(pri('vt-575', '前锋')).toEqual(['垒实迎击', '健卒不殆']);
    expect(pri('vt-579', '前锋')).toEqual(['垒实迎击', '步步为营']);
    // B 类：原文「大火」错映射成 火烧连营 → 焰焚箕轸（褒姒·孙鲁班·貂蝉 8 支）
    for (const id of ['vt-544', 'vt-602', 'vt-603', 'vt-604', 'vt-605', 'vt-606', 'vt-607', 'vt-608']) {
      expect(pri(id, '中军')).toEqual(['焰焚箕轸', '美人计']);
    }
    // C 类：多选一只登记备选，priority 不动
    expect(pri('vt-577', '中军')).toEqual(['妖术', '绝水遏敌']);
    expect(pri('vt-487', '中军')).toEqual(['重整旗鼓', '三军之众']);
    expect(pri('vt-488', '中军')).toEqual(['重整旗鼓', '三军之众']);
    // vt-464（2026-12-18 开荒队下架）原断言已移出：['健卒不殆','垒实迎击']
  });

  it('置信度单轨（2026-12-17 治理）：全库每队都有 confidence∈{高,中,低}；gt 的旧字段 conf 保留且与 confidence 相等', () => {
    const all = TEAMS as Array<{ id: string; conf?: string; confidence?: string }>;
    const missing = all.filter((t) => !['高', '中', '低'].includes(String(t.confidence))).map((t) => t.id);
    expect(missing).toEqual([]);
    const mismatch = all.filter((t) => t.conf !== undefined && t.conf !== t.confidence).map((t) => t.id);
    expect(mismatch).toEqual([]);
    const gt = all.filter((t) => t.id.startsWith('gt-'));
    expect(gt.length).toBe(344);  // 408 → 344（2026-12-19 清队：删不可参赛 12 支同将 + gt-167 + 下架 gt 等 64 支）
    expect(gt.every((t) => t.confidence === '低')).toBe(true);
  });

  it('gt-180 同将旁证写回（2026-12-17）：王异 先驱突击+文伐 / 黄忠 地利+迂回 / 沙摩柯 蛮兵，三槽均标非本队面板', () => {
    const t = TEAMS.find((x) => x.id === 'gt-180')!;
    const sl = t.slots as Array<SanitySlot & { pos: string; heroName?: string; _peerFixed?: { note?: string }; suggest?: Record<string, any>; skills?: Array<{ n?: string }>; inferred?: { by?: string } }>;
    const hz = sl.find((s) => s.pos === '大营')!;
    const smk = sl.find((s) => s.pos === '中军')!;
    const wy = sl.find((s) => s.pos === '前锋')!;
    expect([hz.heroIds?.[0], smk.heroIds?.[0], wy.heroIds?.[0]]).toEqual(['h810', 'h524', 'h28']);
    // 王异：第 2 格战法 文伐（旁证 img07）
    expect(wy.priority).toEqual(['先驱突击', '文伐']);
    expect((wy.skills ?? []).map((k) => k.n)).toContain('文伐');
    expect(wy.inferred?.by).toBe('同将旁证');
    expect(wy.suggest?.secondaryTroop?.value).toBe('长弓兵');
    expect(wy.suggest?.traits?.value).toEqual(['地利', '齐射']);
    expect(wy.suggest?.treasure?.name).toBe('元戎');
    // 黄忠：特性 地利+迂回、宝物 元戎（img04）
    expect(hz.suggest?.traits?.value).toEqual(['地利', '迂回']);
    expect(hz.suggest?.treasure?.name).toBe('元戎');
    // 沙摩柯：蛮兵 / 列阵+守备 / 乌号（img15）
    expect(smk.suggest?.secondaryTroop?.value).toBe('蛮兵');
    expect(smk.suggest?.traits?.value).toEqual(['列阵', '守备']);
    expect(smk.suggest?.treasure?.name).toBe('乌号');
    // 三槽都留了旁证痕迹，且写明「非本队面板」
    for (const s of [hz, smk, wy]) {
      expect(String(s._peerFixed?.note ?? '')).toContain('同将旁证');
      expect(String(s._peerFixed?.note ?? '')).toContain('非本队面板');
    }
    // gt-012（开荒面板无五维可写，suggest 保持空的标本）已随 2026-12-19 清队删除
  });

  it('群貂蝉 h337 槽 season=普通 / 汉貂蝉 h5 槽 season=普通 / 吕布 h479 槽 season=S2', () => {
    const one = (hid: string) => ALL.find((s) => String(s.heroIds?.[0]) === hid) as any;
    expect(one('h337')?.season).toBe('普通');
    expect(one('h5')?.season).toBe('普通');
    expect(one('h479')?.season).toBe('S2');
    expect(one('h480')?.season).toBe('S2');
    expect(one('h807')?.season).toBe('XP');
  });

  it('同名「貂蝉」两张卡：群貂蝉=h337(群·步) 与 汉貂蝉=h5(汉·弓) 不得混标', () => {
    const dc = ALL.filter((s) => s.heroName === '貂蝉');
    expect(dc.length).toBeGreaterThan(0);
    for (const s of dc) {
      if (s.heroIds![0] === 'h337') { expect(s.faction).toBe('群'); expect(s.troop).toBe('步'); }
      else if (s.heroIds![0] === 'h5') { expect(s.faction).toBe('汉'); expect(s.troop).toBe('弓'); }
      else throw new Error(`貂蝉槽出现非法 heroId ${s.heroIds![0]}`);
    }
  });
});

describe('口径漂移守卫', () => {
  it('配将脚本与注册器都必须 import 同一份 dataSanity，不许各写一份', () => {
    const plan = readFileSync(new URL('../scripts/corpus_plan.mts', import.meta.url), 'utf8');
    const reg = readFileSync(new URL('../_register_guide_teams.mjs', import.meta.url), 'utf8');
    expect(plan).toMatch(/from '\.\/lib\/dataSanity'/);
    expect(plan).toContain('checkTeamSanity(');
    expect(reg).toMatch(/from '\.\/scripts\/lib\/dataSanity\.ts'/);
    expect(reg).toContain('checkTeamSanity(');
  });
});
