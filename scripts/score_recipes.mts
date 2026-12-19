/**
 * 配方库全量引擎评分 + 排名（v2 对手池）
 * ---------------------------------------------------------------------------
 * 用户 2026-12-03：「全量扫语料→把漏掉的成队配置补齐，并且由引擎打分排名」
 *                 「这个评分可以再升级优化，打的队伍太少了」
 *
 * 评分口径（与 verified_teams 可比）：
 *   · 武将取 hero.ids[0]（攻略首选版本），45 级、0 红
 *   · 战法取 recipes.json 每格的两本携带战法（主战法引擎自动带，不进 skillIds）
 *   · 加点按攻略口径（全攻/全谋/全防/追速），解析不出交给引擎默认分配
 *   · 不含二级兵种 / 特性 / 宝物 / 陈寿（避免变成比宝物）
 *
 * 对手池：`POOL` 环境变量指定，默认 web/data/opponent_benchmark_v2.json
 *   （原固定 8 队 + 配方库分体系代表队，每对手 RUNS 场，双方都动）
 *
 * 输出：web/data/teams/recipe_ranks.json
 */
import { readFileSync, writeFileSync } from 'node:fs';

import { HEROES } from '../web/heroes';
import { allocatePoints, makeCfg } from './advisor/scoring';
import { parseIntent } from './advisor/intent';
import { battleCheck } from './advisor/battleCheck';
import type { PoolEntry } from '../web/opponentPool';
import { pointsFromText } from './lib/pointsText.mjs';

const RUNS = Number(process.env.RUNS ?? 3);
const ONLY = process.env.ONLY ? Number(process.env.ONLY) : 0;
const POOL_PATH = process.env.POOL ?? 'web/data/opponent_benchmark_v2.json';

const heroById = new Map<string, Record<string, unknown>>(
  (HEROES as Array<Record<string, unknown>>).map((h) => [String(h.id), h]),
);

const POINT_KEYS: Record<string, 'attack' | 'defense' | 'strategy' | 'speed'> = {
  攻: 'attack',
  防: 'defense',
  谋: 'strategy',
  速: 'speed',
};

function pointsOf(text: string, heroId: string) {
  return pointsFromText(text, () => allocatePoints(heroId, parseIntent('均衡通用队'), 45, 0));
}

/* ---------- 对手池（v2：带 group，便于分体系统计） ---------- */
interface PoolDoc {
  version: string;
  entries: Array<{ id: string; note: string; group?: string; cfg: unknown }>;
}
const poolDoc = JSON.parse(readFileSync(POOL_PATH, 'utf8')) as PoolDoc;
const pool: PoolEntry[] = poolDoc.entries.map((e) => ({
  id: e.id,
  note: e.note,
  cfg: e.cfg as PoolEntry['cfg'],
  source: 'benchmark' as const,
}));
const groupOf = new Map(poolDoc.entries.map((e) => [e.id, e.group ?? '未标体系']));

type RecipeSlot = {
  pos: string;
  hero: { name: string; ids: string[] };
  skills: Array<{ ids: string[] }>;
  points?: string;
};
type Recipe = { id: string; name: string; alias?: string; system: string; slots: RecipeSlot[]; rank?: string };

const doc = JSON.parse(readFileSync('web/data/teams/recipes.json', 'utf8')) as { recipes?: Recipe[] } & {
  recipes: Recipe[];
};
const recipes = (Array.isArray(doc) ? (doc as unknown as Recipe[]) : doc.recipes) ?? [];
const targets = ONLY ? recipes.slice(0, ONLY) : recipes;

interface ScoreOut {
  winRate: number;
  halfWidth: number;
  battles: number;
  opponents: number;
  worst?: { name: string; group: string; winRate: number };
  best?: { name: string; group: string; winRate: number };
  groups?: Record<string, number>;
  error?: string;
}
interface Ranked {
  id: string;
  name: string;
  alias?: string;
  system: string;
  rank?: string;
  heroes: string[];
  engineScore: ScoreOut | null;
}

const out: Ranked[] = [];
const t0 = Date.now();
let done = 0;

for (const r of targets) {
  const entry: Ranked = {
    id: r.id,
    name: r.name,
    ...(r.alias ? { alias: r.alias } : {}),
    system: r.system,
    ...(r.rank ? { rank: r.rank } : {}),
    heroes: r.slots.map((s) => s.hero.name),
    engineScore: null,
  };
  try {
    const slots = r.slots.map((s) => {
      const hid = s.hero.ids[0] ?? '';
      const h = heroById.get(hid);
      if (!h) throw new Error(`武将不在库：${s.hero.name}(${hid})`);
      const skillIds = (s.skills ?? [])
        .map((g) => g.ids?.[0])
        .filter((x): x is string => Boolean(x))
        .slice(0, 2);
      if (skillIds.length === 0) throw new Error('一格战法都没有');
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
    const cfg = makeCfg(slots as never);
    const bc = battleCheck(cfg, { runsPerOpponent: RUNS, pool });
    // 分体系胜率（每对手场次相同，取等权平均）
    const acc: Record<string, { sum: number; n: number }> = {};
    for (const row of bc.rows) {
      const g = groupOf.get(row.opponentId) ?? '未标体系';
      const a = acc[g] ?? { sum: 0, n: 0 };
      a.sum += row.winRate;
      a.n += 1;
      acc[g] = a;
    }
    const groupRate: Record<string, number> = {};
    for (const [g, v] of Object.entries(acc)) groupRate[g] = Number((v.sum / v.n).toFixed(4));
    entry.engineScore = {
      winRate: bc.winRate,
      halfWidth: bc.halfWidth,
      battles: bc.battles,
      opponents: bc.opponents,
      ...(bc.worst
        ? { worst: { name: bc.worst.opponentName, group: groupOf.get(bc.worst.opponentId) ?? '', winRate: bc.worst.winRate } }
        : {}),
      ...(bc.best
        ? { best: { name: bc.best.opponentName, group: groupOf.get(bc.best.opponentId) ?? '', winRate: bc.best.winRate } }
        : {}),
      groups: groupRate,
    };
  } catch (err) {
    entry.engineScore = {
      winRate: 0,
      halfWidth: 0,
      battles: 0,
      opponents: 0,
      error: (err as Error).message,
    };
  }
  out.push(entry);
  done += 1;
  if (done % 20 === 0) {
    const ms = Date.now() - t0;
    console.log(
      `  ${done}/${targets.length}  ${(ms / 1000).toFixed(0)}s（预计剩余 ${(((ms / done) * (targets.length - done)) / 1000).toFixed(0)}s）`,
    );
  }
}

// 排序：能评的在前 → winRate 降序 → halfWidth 窄的优先
const sorted = [...out].sort((a, b) => {
  const ea = a.engineScore!;
  const eb = b.engineScore!;
  const errA = ea.error ? 1 : 0;
  const errB = eb.error ? 1 : 0;
  if (errA !== errB) return errA - errB;
  if (Math.abs(eb.winRate - ea.winRate) > 1e-9) return eb.winRate - ea.winRate;
  if (Math.abs(ea.halfWidth - eb.halfWidth) > 1e-9) return ea.halfWidth - eb.halfWidth;
  return a.name.localeCompare(b.name);
});
sorted.forEach((x, i) => Object.assign(x, { rank: i + 1 }));

const result = {
  generatedAt: new Date().toISOString(),
  scoring: {
    runs: RUNS,
    pool: POOL_PATH,
    poolVersion: poolDoc.version,
    opponents: pool.length,
    note: '武将(首选版本)+两本携带战法+加点；不含二级兵种/特性/宝物/陈寿；固定对手池真打，胜率=(胜+平×0.5)/总场次，按 winRate 降序。旁路文件：recipes.json 重建不丢分。',
  },
  total: sorted.length,
  ranked: sorted,
};
writeFileSync('web/data/teams/recipe_ranks.json', JSON.stringify(result, null, 1), 'utf8');

const ok = sorted.filter((x) => x.engineScore && !x.engineScore.error);
console.log(
  `\n评分完成 ${ok.length}/${sorted.length}，对手池 ${pool.length} 队 × ${RUNS} 场/队，用时 ${((Date.now() - t0) / 1000).toFixed(0)}s`,
);
console.log('\nTop 20：');
for (const x of sorted.slice(0, 20)) {
  const s = x.engineScore!;
  console.log(
    `  ${String(x.rank).padStart(4)}. ${(s.winRate * 100).toFixed(1)}% ±${(s.halfWidth * 100).toFixed(1)}  ${x.alias ?? x.name}（${x.system}）  最差:${s.worst ? s.worst.name + ' ' + (s.worst.winRate * 100).toFixed(0) + '%' : '-'}`,
  );
}
const errs = sorted.filter((x) => x.engineScore?.error);
if (errs.length) {
  console.log(`\n评不出来 ${errs.length} 条（前 5）：`);
  errs.slice(0, 5).forEach((x) => console.log(`  ✗ ${x.name}：${x.engineScore!.error}`));
}
