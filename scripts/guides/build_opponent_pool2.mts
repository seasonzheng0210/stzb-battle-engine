/**
 * 对手池 v2 构建：原 8 队固定集 + 配方库按体系抽代表队
 * ---------------------------------------------------------------------------
 * 用户 2026-12-03：「这个评分可以再升级优化，打的队伍太少了」。
 * 原池只有 8 队（且集中在太史慈/张春华/祝融几个将），横比区分度不足。
 *
 * 选队规则（每队必须能完整配置，否则跳过）：
 *   · 分体系挑选：每个体系取「上一轮引擎排名最靠前」的 1~2 队（去重 lineupKey）
 *   · 保留原 8 队（制作人固定集，不删不改）
 *   · 目标 40 队总量：覆盖面优先（物理/法系/控制/肉/快攻都进池）
 *
 * 输出：web/data/opponent_benchmark_v2.json
 *   { version, baseVersion, entries: [{ id, note, group, cfg }] }
 *   group = 该对手所属体系（用于分体系胜率统计）
 */
import { readFileSync, writeFileSync } from 'node:fs';

import { HEROES } from '../../web/heroes';
import { allocatePoints, makeCfg } from '../advisor/scoring';
import { parseIntent } from '../advisor/intent';
import { pointsFromText } from '../lib/pointsText.mjs';

const PER_SYSTEM = 2; // 每体系最多取几队
const TARGET_EXTRA = 32; // 新增数量目标

const heroById = new Map<string, Record<string, unknown>>(
  (HEROES as Array<Record<string, unknown>>).map((h) => [String(h.id), h]),
);

const POINT_KEYS: Record<string, 'attack' | 'defense' | 'strategy' | 'speed'> = {
  攻: 'attack', 防: 'defense', 谋: 'strategy', 速: 'speed',
};
function pointsOf(text: string, heroId: string) {
  return pointsFromText(text, () => allocatePoints(heroId, parseIntent('均衡通用队'), 45, 0));
}

type RSlot = { pos: string; hero: { name: string; ids: string[] }; skills: Array<{ ids: string[] }>; points?: string };
type Recipe = { id: string; name: string; alias?: string; system: string; lineupKey: string; slots: RSlot[] };

const doc = JSON.parse(readFileSync('web/data/teams/recipes.json', 'utf8')) as { recipes?: Recipe[] } & { recipes: Recipe[] };
const recipes = (Array.isArray(doc) ? (doc as unknown as Recipe[]) : doc.recipes) ?? [];
const ranks = JSON.parse(readFileSync('web/data/teams/recipe_ranks.json', 'utf8')) as {
  ranked: Array<{ id: string; rank: number }>;
};
const priorRank = new Map(ranks.ranked.map((r) => [r.id, r.rank]));
const base = JSON.parse(readFileSync('web/data/opponent_benchmark.json', 'utf8')) as {
  version: string;
  entries: Array<{ id: string; note: string; cfg: unknown }>;
};

/** 配方 → 引擎 cfg（两本携带战法；主战法引擎自动带） */
function cfgOf(r: Recipe) {
  const slots = r.slots.map((s) => {
    const hid = s.hero.ids[0] ?? '';
    const h = heroById.get(hid);
    if (!h) return null;
    const skillIds = [s.skills?.[0]?.ids?.[0], s.skills?.[1]?.ids?.[0]].filter((x): x is string => Boolean(x));
    if (skillIds.length < 2) return null; // 战法不全的不进对手池
    const p = pointsOf(s.points ?? '', hid);
    return {
      heroId: hid,
      level: 45,
      redness: 0,
      troopType: String(h.troopType ?? 'infantry'),
      skillIds,
      addAttack: p.attack,
      addDefense: p.defense,
      addStrategy: p.strategy,
      addSpeed: p.speed,
      traits: [] as string[],
      treasure: null,
    };
  });
  if (slots.some((s) => !s)) return null;
  return makeCfg(slots as never);
}

// 分体系挑队：每体系按上一轮引擎排名取前 PER_SYSTEM 队
const bySystem = new Map<string, Recipe[]>();
for (const r of recipes) {
  const arr = bySystem.get(r.system) ?? [];
  arr.push(r);
  bySystem.set(r.system, arr);
}
const pick = new Map<string, Recipe>();
for (const [sys, arr] of bySystem) {
  const sorted = [...arr].sort((a, b) => (priorRank.get(a.id) ?? 9999) - (priorRank.get(b.id) ?? 9999));
  let n = 0;
  for (const r of sorted) {
    if (n >= PER_SYSTEM) break;
    if (pick.has(r.lineupKey)) continue;
    if (!cfgOf(r)) continue;
    pick.set(r.lineupKey, r);
    n += 1;
  }
}

// 全局补足：按上一轮排名继续补（体系覆盖够了为止）
if (pick.size < TARGET_EXTRA) {
  const rest = recipes
    .filter((r) => !pick.has(r.lineupKey))
    .sort((a, b) => (priorRank.get(a.id) ?? 9999) - (priorRank.get(b.id) ?? 9999));
  for (const r of rest) {
    if (pick.size >= TARGET_EXTRA) break;
    if (!cfgOf(r)) continue;
    pick.set(r.lineupKey, r);
  }
}

const newEntries = [];
for (const r of pick.values()) {
  const cfg = cfgOf(r);
  if (!cfg) continue;
  newEntries.push({
    id: `r2-${r.id.replace(/^r_/, '')}`,
    note: `敌方·${r.alias ?? r.name}`,
    group: r.system,
    sourceRecipe: r.id,
    cfg,
  });
}

const out = {
  version: '2026-12-03.1',
  baseVersion: base.version,
  note: '原固定 8 队 + 配方库分体系代表队（每体系按引擎排名取前 2，去重三将组合）；group=对手体系，便于分体系胜率统计',
  entries: [
    ...base.entries.map((e) => ({ ...e, group: '原固定集' })),
    ...newEntries,
  ],
};
writeFileSync('web/data/opponent_benchmark_v2.json', JSON.stringify(out, null, 1), 'utf8');

const groups: Record<string, number> = {};
for (const e of out.entries) groups[e.group] = (groups[e.group] ?? 0) + 1;
console.log(`对手池 v2：${out.entries.length} 队（原 8 + 新 ${newEntries.length}）`);
console.log('分体系:', JSON.stringify(groups));
