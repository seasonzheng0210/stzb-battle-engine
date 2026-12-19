/**
 * 合并候选池（第一步，只统计不落地）
 * ---------------------------------------------------------------------------
 * 用户 2026-11-29 新范式：不再让引擎"想队伍"，改成**已验证队伍库 + 按评分顺位照配**。
 * 库要 80+ 支，每支详细到：战法（必备/顺位/平替）、兵种、特性、宝物。
 *
 * 本地已沉淀两批，字段互补：
 *   · ~~`web/data/hot_presets.json`（43 支）~~ —— **已删**（用户 2026-12-12：不需要预设概念），
 *     原本从这里补二级兵种/特性/宝物；这些字段现已固化在 verified_teams.json 里，重跑不再由它贡献
 *   · `scripts/advisor/lineups.ts` OFFICIAL_LINEUPS（125 条）—— 带 system + **攻略出处** + 战法候选链 + 加点口径
 * 本脚本按「三将 heroId 集合」对齐，输出合并后的完整度统计，判断还要不要联网补抓。
 */
import { readFileSync, writeFileSync } from 'node:fs';

import { HEROES } from '../web/heroes';
import { TREASURES_BY_ID } from '../src/data/treasures';
import { SKILL_REGISTRY } from '../src/data/skills';
import { OFFICIAL_LINEUPS } from './advisor/lineups';
import { trySetField } from './lib/fieldGuard.mjs';

/**
 * 标准体系名（26 个，以 `systems.json` 为准）。
 * 投票只计标准名 —— 语料里的「控制（双封 + 多段控制）」「稳定穿肉」这类是**描述**不是体系名，
 * 让它们参与投票会把「程昱魏智」投成「控制」（已踩过）。
 */
const STANDARD_SYSTEMS: Set<string> = new Set<string>([]); // 体系概念 2026-12-04 作废，空集保留仅为兼容
const baseSystem = (raw: string): string => raw.replace(/[（(].*$/, '').replace(/体系$/, '').trim();

const heroById = new Map<string, Record<string, unknown>>(
  (HEROES as Array<Record<string, unknown>>).map((h) => [String(h.id), h]),
);
const heroName = (id: string): string => String(heroById.get(id)?.name ?? id);
const skillName = (id: string): string => String((SKILL_REGISTRY as unknown as Record<string, { name?: string }>)[id]?.name ?? id);
const treasureName = (id: number | string): string => {
  const t = (TREASURES_BY_ID as unknown as Record<string, { name?: string }>)[String(id)];
  return String(t?.name ?? id);
};

interface Slot {
  pos: '大营' | '中军' | '前锋';
  heroIds: string[];
  heroName: string;
  faction: string;
  troop: string;
  skills: string[][]; // 每格候选（攻略顺序）
  points: string;
  /** 预设里的数值加点（比「全攻」这种文本更精确，评分要用） */
  pointAlloc?: { attack: number; defense: number; strategy: number; speed: number };
  secondaryTroop?: string;
  secondaryTraits?: string[];
  treasure?: { name: string; affix?: string };
}
interface Cand {
  key: string;
  name: string;
  system: string;
  sources: string[];
  slots: Slot[];
  fromPreset: boolean;
  fromLineup: boolean;
  aliases: string[];
  notes: string[];
  systemVotes: Map<string, number>;
}

const POS = ['大营', '中军', '前锋'] as const;

const out = new Map<string, Cand>();
const keyOf = (ids: string[]): string => [...ids].sort().join('+');

// ① 热门预设（**已下架**：用户 2026-12-12「我不需要什么预设不预设」→ hot_presets.json 已删）
// 这份数据原本是语料构建的第一来源（补二级兵种 / 特性 / 宝物）。现在优雅降级为空：
// 已生成的 verified_teams.json 里那些字段都已固化，重跑本脚本不会再由热预贡献，
// 其余来源（攻略队、人工补充）照旧。
const presets: {
  entries: Array<{
    id: string;
    name: string;
    slots: Array<{
      heroId: string;
      extraSkillIds?: string[];
      freePoints?: Record<string, number>;
      secondaryTroop?: string;
      secondaryTraits?: string[];
      treasure?: { treasureId: number; affix?: { name: string; value: number } };
    }>;
    _from?: string;
    _skillNote?: string;
  }>;
} = { entries: [] };

for (const e of presets.entries) {
  if (e.slots.length !== 3) continue;
  const ids = e.slots.map((s) => s.heroId);
  const key = keyOf(ids);
  const slots: Slot[] = e.slots.map((s, i) => {
    const h = heroById.get(s.heroId) ?? {};
    const fp = s.freePoints ?? {};
    const POINT_CN: Record<string, string> = { attack: '攻', strategy: '谋', speed: '速', defense: '防' };
    const allocNums = {
      attack: Number(fp.attack ?? 0),
      defense: Number(fp.defense ?? 0),
      strategy: Number(fp.strategy ?? 0),
      speed: Number(fp.speed ?? 0),
    };
    // 各项可能并列（程昱魏智 就是 攻40/谋40），拼成「攻40/谋40」而不是只留最大的那项
    const pointText = Object.entries(allocNums)
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `${POINT_CN[k] ?? k}${v}`)
      .join('/');
    /**
     * ★ 预设导入必须带出处（2026-12-06 守卫）。
     *   历史教训：`_hot_rebuild.mts` 用「第一个合法值」把加点/兵种/特性/宝物补满，
     *   这些值经这里落进语料后被当成攻略原文值（"攻40/谋40"就是这么来的）。
     *   现在：预设槽位没有 `_src.<字段>` 就不进语料（诚实留空），绝不再"先写上以后再补"。
     */
    const pSrc = ((s as unknown as { _src?: Record<string, string> })._src ?? {}) as Record<string, string>;
    const slot: Slot & Record<string, unknown> = {
      pos: POS[i]!,
      heroIds: [s.heroId],
      heroName: String(h.name ?? s.heroId),
      faction: String(h.faction ?? ''),
      troop: String(h.troopType ?? ''),
      skills: (s.extraSkillIds ?? []).map((id) => [id]),
      points: '',
    };
    if (pointText && trySetField(slot, 'points', pointText, pSrc.points)) {
      if (Object.values(allocNums).some((v) => v > 0)) slot.pointAlloc = allocNums;
    }
    if (s.secondaryTroop) trySetField(slot, 'secondaryTroop', s.secondaryTroop, pSrc.secondaryTroop);
    if (s.secondaryTraits?.length) trySetField(slot, 'secondaryTraits', s.secondaryTraits, pSrc.secondaryTraits);
    if (s.treasure) {
      trySetField(
        slot,
        'treasure',
        {
          name: treasureName(s.treasure.treasureId),
          ...(s.treasure.affix ? { affix: `${s.treasure.affix.name}${s.treasure.affix.value}` } : {}),
        },
        pSrc.treasure,
      );
    }
    return slot;
  });
  out.set(key, {
    key,
    name: e.name,
    system: '',
    sources: e._from ? [e._from] : [],
    slots,
    fromPreset: true,
    fromLineup: false,
    aliases: [],
    notes: [],
    systemVotes: new Map(),
  });
}

// ② 攻略先验（同三将组合就并进去补字段）
let merged = 0;
let added = 0;
for (const l of OFFICIAL_LINEUPS) {
  if (l.system === '开荒') continue; // 产品口径：开荒不算体系
  const ids = l.slots.map((s) => s.heroIds[0] ?? '');
  if (ids.length !== 3 || ids.some((x) => !x)) continue;
  const key = keyOf(ids);
  const exist = out.get(key);
  if (exist) {
    merged += 1;
    // 体系标签用**投票**：同一三将组合可能出现在多条攻略里（「控制」「魏智」都写过），
    // 取出现最多的那个；只取第一条会让「程昱魏智」被标成「控制」（踩过）。
    const base = baseSystem(l.system ?? '');
    if (STANDARD_SYSTEMS.has(base)) exist.systemVotes.set(base, (exist.systemVotes.get(base) ?? 0) + 1);
    if (l.source && !exist.sources.includes(l.source)) exist.sources.push(l.source);
    for (const n of l.notes ?? []) if (!exist.notes.includes(n)) exist.notes.push(n);
    exist.fromLineup = true;
    /**
     * ★ **位次以攻略原文为准**（2026-11-29 加）。
     *   三将相同不代表站位相同：预设写「庞统·司马懿·刘备」，攻略写「庞统·刘备·司马懿」，
     *   中军/前锋是反的。整槽对象一起搬（兵种/特性/宝物都挂在武将身上），只重算 pos 文本。
     *   攻略位次里有对不上的 heroId（同名的另一版本）就整套放弃，不半搬。
     */
    const guideOrder = l.slots.map((s) => s.heroIds[0] ?? '');
    if (guideOrder.every(Boolean) && guideOrder.some((hid, i) => !exist.slots[i]?.heroIds.includes(hid))) {
      const reordered = guideOrder.map((hid) => exist.slots.find((s) => s.heroIds.includes(hid)));
      if (reordered.every(Boolean) && new Set(reordered).size === 3) {
        exist.slots = reordered.map((s, i) => ({ ...s!, pos: POS[i]! }));
      }
    }
    /**
     * 补战法候选链（攻略给的是原文候选链，信息更全）。
     *
     * ★★ 两个坑（2026-11-29 实证《26年2月：司马懿配队大全》时发现）：
     *
     *  ① **不能按 index 对位**。`key` 是三将 heroId **排序后**拼的（无序），
     *     但预设与攻略的位次可能相反：预设「庞统·司马懿·刘备」，攻略「庞统·刘备·司马懿」。
     *     按 `l.slots[i]` 硬贴 ⇒ 刘备的战法进了司马懿的槽，整队战法串位
     *     （现场：司马懿吃了刘备的【垒实迎击】【敛众定气】，刘备吃了【妖术】）。
     *     必须**按 heroId 找同一位**。
     *
     *  ② **攻略优先于预设**。用户 2026-11-29 口径：「带什么战法要按攻略固定」。
     *     预设是二手整理（且有的格子里塞了**自带战法**，如庞统【火烧连营】），
     *     旧逻辑比「行数更多才替换」，行数相同就留着预设 ⇒ 攻略原文被压掉。
     *     现在：只要攻略这一格给了**非空**战法，就无条件采用攻略。
     *     攻略那格是 `[]`（原文没写）才保留预设值。
     */
    for (const gs of l.slots) {
      const hid = gs.heroIds[0] ?? '';
      const target = hid ? exist.slots.find((s) => s.heroIds.includes(hid)) : undefined;
      if (!target) continue; // 位次对不上（同三将但将不同）→ 宁可不补，也不串位
      const fromGuide = gs.skills ?? [];
      const guideHasSkill = fromGuide.some((r) => r.filter(Boolean).length > 0);
      if (guideHasSkill) target.skills = fromGuide.map((r) => r.slice());
      if (!target.points && !target.pointAlloc && gs.points) target.points = String(gs.points);
    }
    if (l.name && l.name !== exist.name && !exist.aliases.includes(l.name)) exist.aliases.push(l.name);
    continue;
  }
  const slots: Slot[] = l.slots.map((s, i) => {
    const hid = s.heroIds[0] ?? '';
    const h = heroById.get(hid) ?? {};
    return {
      pos: POS[i]!,
      heroIds: s.heroIds.slice(),
      heroName: String(h.name ?? s.name),
      faction: String(h.faction ?? ''),
      troop: String(h.troopType ?? ''),
      skills: s.skills.map((row) => row.slice()),
      points: s.points ? String(s.points) : '',
    };
  });
  out.set(key, {
    key,
    name: l.name,
    system: l.system ?? '',
    sources: l.source ? [l.source] : [],
    slots,
    fromPreset: false,
    fromLineup: true,
    aliases: [],
    notes: [...(l.notes ?? [])],
    systemVotes: new Map(STANDARD_SYSTEMS.has(baseSystem(l.system ?? '')) ? [[baseSystem(l.system ?? ''), 1]] : []),
  });
  added += 1;
}

// ③ 手工补充（联网抓到的**新变种**：`web/data/guides/verified_teams_extra.json`）
//    单独一张表，是为了让重建脚本（step1/step2）不会把手工条目冲掉。
try {
  const extra = JSON.parse(readFileSync('web/data/guides/verified_teams_extra.json', 'utf8')) as {
    teams: Array<{
      name: string;
      system: string;
      source: string;
      slots: Array<{
        pos: '大营' | '中军' | '前锋';
        heroName: string;
        heroIds: string[];
        skills: string[][];
        points?: string;
        treasure?: { name: string; affix?: string };
      }>;
    }>;
  };
  for (const e of extra.teams) {
    const ids = e.slots.map((x) => x.heroIds[0]);
    if (ids.length !== 3 || ids.some((x) => !x)) continue;
    const key = keyOf(ids as string[]);
    if (out.has(key)) continue;
    const slots: Slot[] = e.slots.map((x, i) => {
      const hid = x.heroIds[0]!;
      const h = heroById.get(hid) ?? {};
      return {
        pos: POS[i]!,
        heroIds: x.heroIds.slice(),
        heroName: String(h.name ?? x.heroName),
        faction: String(h.faction ?? ''),
        troop: String(h.troopType ?? ''),
        skills: x.skills.map((r) => r.slice()),
        points: x.points ?? '',
        ...(x.treasure ? { treasure: x.treasure } : {}),
      };
    });
    out.set(key, {
      key,
      name: e.name,
      system: e.system,
      sources: [e.source],
      slots,
      fromPreset: false,
      fromLineup: false,
      aliases: [],
      notes: [],
      systemVotes: new Map(),
    });
  }
} catch {
  /* 没有补充表就跳过 */
}

for (const c of out.values()) {
  if (c.systemVotes.size) {
    const best = [...c.systemVotes.entries()].sort((a, b) => b[1] - a[1])[0]!;
    c.system = best[0];
  }
}
const all = [...out.values()];

// ── 统计 ──
/**
 * 人工补的出处（`web/data/guides/team_sources_manual.json`）：key = 三将 heroId 排序拼接，
 * value = [{ title, url }]。用于预设那批**一条出处都没有**的队（用户：队伍也要有出处）。
 */
{
  const p = 'web/data/guides/team_sources_manual.json';
  let manual: Record<string, Array<{ title: string; url?: string }>> = {};
  try {
    manual = JSON.parse(readFileSync(p, 'utf8')) as typeof manual;
  } catch {
    manual = {};
  }
  let applied = 0;
  for (const c of out.values()) {
    const add = manual[c.key];
    if (!add?.length) continue;
    for (const s of add) {
      if (s.title && !c.sources.includes(s.title)) c.sources.push(s.title);
    }
    applied++;
  }
  if (applied) console.log(`人工补出处：${applied} 支`);
}

const cover = (pred: (c: Cand) => boolean): string => `${all.filter(pred).length}/${all.length}`;
const slotsWith2Skills = (c: Cand): boolean => c.slots.every((s) => s.skills.filter((r) => r.length).length >= 2);
const hasTroop = (c: Cand): boolean => c.slots.every((s) => s.secondaryTroop);
const hasTraits = (c: Cand): boolean => c.slots.every((s) => (s.secondaryTraits?.length ?? 0) >= 2);
const hasTreasure = (c: Cand): boolean => c.slots.every((s) => s.treasure);
const hasSystem = (c: Cand): boolean => Boolean(c.system);

console.log(`预设 ${presets.entries.length} 支，攻略先验 ${OFFICIAL_LINEUPS.length} 条（剔除开荒后参与）`);
console.log(`合并到已有 ${merged} 条，新增 ${added} 条 → 候选池 ${all.length} 支\n`);
console.log('字段完整度：');
console.log(`  两本战法都有   ${cover(slotsWith2Skills)}`);
console.log(`  二级兵种       ${cover(hasTroop)}`);
console.log(`  两条特性       ${cover(hasTraits)}`);
console.log(`  三件宝物       ${cover(hasTreasure)}`);
console.log(`  体系标签       ${cover(hasSystem)}`);
console.log(`  有攻略出处     ${cover((c) => c.sources.length > 0)}`);

const both = all.filter((c) => hasTroop(c) && hasTraits(c) && hasTreasure(c) && slotsWith2Skills(c));
console.log(`\n★ 全维度齐（战法+兵种+特性+宝物）：${both.length} 支`);

writeFileSync(
  'scripts/_verified_candidates.json',
  JSON.stringify(
    all.map((c) => ({
      key: c.key,
      name: c.name,
      system: c.system,
      sources: c.sources,
      aliases: c.aliases,
      notes: c.notes,
      fromPreset: c.fromPreset,
      fromLineup: c.fromLineup,
      slots: c.slots.map((s) => ({
        pos: s.pos,
        heroName: s.heroName,
        heroIds: s.heroIds,
        faction: s.faction,
        troop: s.troop,
        skills: s.skills.map((r) => r.map(skillName)),
        points: s.points,
        secondaryTroop: s.secondaryTroop,
        secondaryTraits: s.secondaryTraits,
        treasure: s.treasure,
      })),
    })),
    null,
    1,
  ),
  'utf8',
);
console.log('\n候选池已写 scripts/_verified_candidates.json（供下一步结构化）');
