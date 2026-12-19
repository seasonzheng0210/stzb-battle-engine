/**
 * 全互打（round-robin）统计：配方库每一队 vs 其余所有队
 * ---------------------------------------------------------------------------
 * 用户 2026-12-03：「我要所有队伍都能跟其他队伍打来统计，能做到吗」。
 *
 * 做法：
 *   · 360 条配方两两对战（同三将不同战法的变体各自独立参战）
 *   · 每对 RUNS 场（默认 2），双方都动；runBatch 判胜/平/负
 *   · 每队统计总胜/平/负 → 互打胜率 =（胜 + 平×0.5）/ 总场次
 *   · 记录每对结果，供 HTML 生成「怕谁 / 克谁」与变体对比
 *
 * 输出：web/data/teams/round_robin.json
 *   { teams: [{ id, alias, name, heroes, wins, draws, losses, games, winRate, worst:{idx,winRate}, best:{idx,winRate} }],
 *     pairs: [[i, j, wins, draws, losses], ...] }   // i<j，wins 是 i 赢的场次
 *
 * 规模：C(360,2)=64,620 对 × 2 场 ≈ 13 万场，预计 5~10 分钟。
 */
import { readFileSync, writeFileSync } from 'node:fs';

import { HEROES } from '../web/heroes';
import { generalsOf } from '../web/teamConfig';
import { DEFAULT_ENV, runBatch } from '../web/battleSim';
import { allocatePoints, makeCfg } from './advisor/scoring';
import { parseIntent } from './advisor/intent';
import { AFFIXES, TREASURES } from '../src/data/treasures';
import { pointsFromText } from './lib/pointsText.mjs';

const RUNS = Number(process.env.RUNS ?? 2);
const LIMIT = process.env.LIMIT ? Number(process.env.LIMIT) : 0; // 只跑前 N 队（调试）
const GEAR = process.env.GEAR === '1'; // 2026-12-04：只喂宝物（Lv10、词条取区间中值），不喂兵种/特性——用户定口径
const OUT = process.env.OUT ?? 'web/data/teams/round_robin.json';

const treasureIdByName = new Map<string, number>();
for (const t of TREASURES as unknown as Array<{ id: number; name: string }>) {
  if (!treasureIdByName.has(t.name)) treasureIdByName.set(t.name, t.id);
}
/** 宝物 → 引擎 loadout（Lv10；词条数值取区间中值；名/词条不在库 → null） */
function treasureLoadout(t?: { name?: string; affix?: string }): unknown {
  if (!t?.name) return null;
  const id = treasureIdByName.get(t.name);
  if (id === undefined) return null;
  const out: Record<string, unknown> = { treasureId: id, level: 10 };
  if (t.affix) {
    const a = (AFFIXES as unknown as Record<string, { min: number; max: number }>)[t.affix];
    if (a) out.affix = { name: t.affix, value: Math.round((a.min + a.max) / 2) };
  }
  return out;
}

const heroById = new Map<string, Record<string, unknown>>(
  (HEROES as Array<Record<string, unknown>>).map((h) => [String(h.id), h]),
);
const POINT_KEYS: Record<string, 'attack' | 'defense' | 'strategy' | 'speed'> = {
  攻: 'attack', 防: 'defense', 谋: 'strategy', 速: 'speed',
};
function pointsOf(text: string, heroId: string) {
  return pointsFromText(text, () => allocatePoints(heroId, parseIntent('均衡通用队'), 45, 0));
}

type RSlot = {
  pos: string;
  hero: { name: string; ids: string[] };
  skills: Array<{ ids: string[] }>;
  points?: string;
  troop?: string;
  traits?: string[];
  treasure?: { name?: string; affix?: string };
};
type Recipe = { id: string; name: string; alias?: string; system: string; slots: RSlot[] };

const doc = JSON.parse(readFileSync('web/data/teams/recipes.json', 'utf8')) as { recipes?: Recipe[] } & {
  recipes: Recipe[];
};
let recipes = (Array.isArray(doc) ? (doc as unknown as Recipe[]) : doc.recipes) ?? [];
if (LIMIT) recipes = recipes.slice(0, LIMIT);

interface Team {
  id: string;
  alias?: string;
  name: string;
  system: string;
  heroes: string[];
  wins: number;
  draws: number;
  losses: number;
  games: number;
  winRate: number;
  worst?: { id: string; winRate: number };
  best?: { id: string; winRate: number };
  /** 强队（互打前 40）里最克你 / 最怕你的（2026-12-03：0% 全量最差值没有区分度，改看强队） */
  worstStrong?: { id: string; winRate: number; rank: number };
  bestStrong?: { id: string; winRate: number; rank: number };
  /** 怕哪些队伍（2026-12-03 用户口径）：强队（前 80）里胜率 ≤ 1/3 的，按胜率升序 + 排名升序 */
  counters?: Array<{ id: string; winRate: number; rank: number }>;
  countersTotal?: number;
  /** 反过来：你压制谁（强队里胜率 ≥ 2/3） */
  preys?: Array<{ id: string; winRate: number; rank: number }>;
}

// 建队：cfg → generals；建不出来的整条剔除（记录 skipped）
const teams: Team[] = [];
const generals: ReturnType<typeof generalsOf>[] = [];
const skipped: Array<{ id: string; why: string }> = [];

for (const r of recipes) {
  let gearB = 0;
  try {
    const slots = r.slots.map((s) => {
      const hid = s.hero.ids[0] ?? '';
      const h = heroById.get(hid);
      if (!h) throw new Error(`武将不在库 ${s.hero.name}`);
      const skillIds = (s.skills ?? []).map((g) => g.ids?.[0]).filter((x): x is string => Boolean(x)).slice(0, 2);
      if (skillIds.length === 0) throw new Error('无战法');
      const p = pointsOf(s.points ?? '', hid);
      // 养成字段（GEAR=1，用户 2026-12-04 定口径：只喂宝物，不喂兵种/特性）——宝物名/词条须在库
      const treasure = GEAR ? treasureLoadout(s.treasure) : null;
      gearB += treasure ? 1 : 0;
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
        treasure,
      };
    });
    const cfg = makeCfg(slots as never);
    const g = generalsOf(cfg, cfg.morale);
    if (g.length !== 3) throw new Error('武将解析不足 3');
    teams.push({
      id: r.id,
      ...(r.alias ? { alias: r.alias } : {}),
      name: r.name,
      system: r.system,
      heroes: r.slots.map((s) => s.hero.name),
      wins: 0,
      draws: 0,
      losses: 0,
      games: 0,
      winRate: 0,
      ...(GEAR ? { gearTreasure: gearB } : {}),
    });
    generals.push(g);
  } catch (err) {
    skipped.push({ id: r.id, why: (err as Error).message });
  }
}

console.log(`参赛 ${teams.length} 队（跳过 ${skipped.length}：${skipped.map((s) => s.id).join(', ')}）`);
console.log(`共 ${(teams.length * (teams.length - 1)) / 2} 对 × ${RUNS} 场`);

const pairs: Array<[number, number, number, number, number]> = [];
const vsRate: number[][] = teams.map(() => []);
const t0 = Date.now();
let done = 0;
let battles = 0;

for (let i = 0; i < teams.length; i += 1) {
  for (let j = i + 1; j < teams.length; j += 1) {
    let stats;
    try {
      stats = runBatch(generals[i]!, generals[j]!, {
        runs: RUNS,
        env: { ...DEFAULT_ENV, baseSeed: DEFAULT_ENV.baseSeed + (i * 1000 + j) * 37 },
      });
    } catch {
      continue;
    }
    pairs.push([i, j, stats.win, stats.draw, stats.loss]);
    battles += stats.runs;
    teams[i]!.wins += stats.win;
    teams[i]!.draws += stats.draw;
    teams[i]!.losses += stats.loss;
    teams[i]!.games += stats.runs;
    teams[j]!.wins += stats.loss;
    teams[j]!.draws += stats.draw;
    teams[j]!.losses += stats.win;
    teams[j]!.games += stats.runs;
    const ri = stats.runs ? (stats.win + stats.draw * 0.5) / stats.runs : 0;
    vsRate[i]![j] = ri;
    vsRate[j]![i] = 1 - ri;
    done += 1;
  }
  if (i % 10 === 0 || i === teams.length - 1) {
    const ms = Date.now() - t0;
    console.log(`  ${done}/${(teams.length * (teams.length - 1)) / 2} 对  ${(ms / 1000).toFixed(0)}s（预计剩余 ${done ? (((ms / done) * ((teams.length * (teams.length - 1)) / 2 - done)) / 1000).toFixed(0) : '?'}s）`);
  }
}

for (let i = 0; i < teams.length; i += 1) {
  const t = teams[i]!;
  t.winRate = t.games ? (t.wins + t.draws * 0.5) / t.games : 0;
  const row = vsRate[i]!;
  let worst: { id: string; winRate: number } | undefined;
  let best: { id: string; winRate: number } | undefined;
  for (let j = 0; j < row.length; j += 1) {
    if (j === i || row[j] === undefined) continue;
    if (!worst || row[j]! < worst.winRate) worst = { id: teams[j]!.id, winRate: row[j]! };
    if (!best || row[j]! > best.winRate) best = { id: teams[j]!.id, winRate: row[j]! };
  }
  if (worst) t.worst = worst;
  if (best) t.best = best;
}

const sorted = [...teams].sort((a, b) => b.winRate - a.winRate || b.games - a.games);
sorted.forEach((t, i) => Object.assign(t, { rank: i + 1 }));

// 强队口径：只看互打前 40 名，避免「358 个对手里总有人 2-0 赢你」的 0% 噪声
const rankById = new Map(teams.map((t) => [t.id, (t as unknown as { rank?: number }).rank ?? 9999]));
for (let i = 0; i < teams.length; i += 1) {
  const row = vsRate[i]!;
  let ws: { id: string; winRate: number; rank: number } | undefined;
  let bs: { id: string; winRate: number; rank: number } | undefined;
  for (let j = 0; j < row.length; j += 1) {
    if (j === i || row[j] === undefined) continue;
    const rk = rankById.get(teams[j]!.id) ?? 9999;
    if (rk > 40) continue;
    if (!ws || row[j]! < ws.winRate) ws = { id: teams[j]!.id, winRate: row[j]!, rank: rk };
    if (!bs || row[j]! > bs.winRate) bs = { id: teams[j]!.id, winRate: row[j]!, rank: rk };
  }
  if (ws) teams[i]!.worstStrong = ws;
  if (bs) teams[i]!.bestStrong = bs;

  // 「怕哪些队伍」：前 80 强里基本打不过的（胜率 ≤ 1/3），最多列 8 支 + 总数
  const counters: Array<{ id: string; winRate: number; rank: number }> = [];
  const preys: Array<{ id: string; winRate: number; rank: number }> = [];
  for (let j = 0; j < row.length; j += 1) {
    if (j === i || row[j] === undefined) continue;
    const rk = rankById.get(teams[j]!.id) ?? 9999;
    if (rk > 80) continue;
    if (row[j]! <= 1 / 3) counters.push({ id: teams[j]!.id, winRate: row[j]!, rank: rk });
    if (row[j]! >= 2 / 3) preys.push({ id: teams[j]!.id, winRate: row[j]!, rank: rk });
  }
  counters.sort((a, b) => a.winRate - b.winRate || a.rank - b.rank);
  preys.sort((a, b) => b.winRate - a.winRate || a.rank - b.rank);
  teams[i]!.countersTotal = counters.length;
  teams[i]!.counters = counters.slice(0, 8);
  teams[i]!.preys = preys.slice(0, 5);
}

const out = {
  generatedAt: new Date().toISOString(),
  runs: RUNS,
  note: GEAR
    ? '全互打（GEAR=1，只喂宝物）：宝物 Lv10、锻造词条取区间中值，名/词条不在库丢弃；没写宝物的队裸奔——排名含攻略记录偏差，看排名要结合 gearTreasure 完整度'
    : '全互打：每两队对战 RUNS 场，双方都动；winRate=(胜+平×0.5)/场次；pairs 里 wins 是 i 赢的场次，teams 顺序与 recipes 过滤后一致',
  battles,
  order: teams.map((t) => t.id),
  teams: sorted,
  pairs,
};
writeFileSync(OUT, JSON.stringify(out), 'utf8');

console.log(`\n完成：${teams.length} 队 / ${battles} 场 / ${((Date.now() - t0) / 1000).toFixed(0)}s → ${OUT}${GEAR ? '（GEAR=1 含养成字段）' : ''}`);
console.log('Top 20（互打胜率）：');
for (const t of sorted.slice(0, 20)) {
  const worstName = t.worst ? (teams.find((x) => x.id === t.worst!.id)?.name ?? '-') : '-';
  console.log(
    `  ${String((t as unknown as { rank: number }).rank).padStart(4)}. ${(t.winRate * 100).toFixed(1)}%  ${t.alias ?? t.name}  最怕:${worstName} ${t.worst ? (t.worst.winRate * 100).toFixed(0) + '%' : ''}`,
  );
}
