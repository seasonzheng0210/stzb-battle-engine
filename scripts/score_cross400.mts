/**
 * 400 队全互打排名（真实循环赛口径）
 * ---------------------------------------------------------------------------
 * 现状问题：`score_verified_teams*.mts` 用的是**固定 8 个基准对手池**
 * （`web/data/opponent_benchmark.json`），胜率是「对这 8 个预置队 × 每队 20 场」，
 * 不等于「打得过其他 399 支语料队」。2026-12-06 用户问「汉荀彧·沮授·司马懿
 * 的 98.1%/100% 是对上四百队都胜利吗」→ 答案为否；对该队做全 399 队实测
 * 只有 49.0%（胜 391 / 798 场）。本脚本把口径换成真正的循环赛。
 *
 * 写回 rankCross / engineScoreCross（**不覆盖** rank / rankFull），
 * 并落盘 `_out_cbg/cross400.json`（每队全场次、Top/Bottom 对手、矩阵摘要）。
 *
 * 用法：node node_modules/tsx/dist/cli.mjs scripts/score_cross400.mts [RUNS=2]
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

import { HEROES, freePointBudget } from '../web/heroes';
import { SKILL_REGISTRY } from '../src/data/skills';
import { allocatePoints, makeCfg } from './advisor/scoring';
import { parseIntent } from './advisor/intent';
import { runBatch, DEFAULT_ENV } from '../web/battleSim';
import { generalsOf } from '../web/teamConfig';
import { pointsFromText } from './lib/pointsText.mjs';

const RUNS = Number(process.env.RUNS ?? 2);
/**
 * 面板口径（2026-12-11 起可切）：
 *   · 默认 `LEVEL=45 / REDNESS=0` → 白板 45 级（语料现有排名口径）
 *   · `LEVEL=50 / REDNESS=5`      → 满红满级（每将 +1500 兵、自由属性 45→100 点）
 * 红度只通过 `freePointBudget`（每红 +10 点）与 `maxTroops`（每红 +200 兵）进入计算。
 */
const LEVEL = Number(process.env.LEVEL ?? 45);
const REDNESS = Number(process.env.REDNESS ?? 0);
/** 分片跑批（可选）：只跑 i ∈ [SHARD_I0, SHARD_I1) 的对局，结果写 SHARD_OUT，不动语料 */
const SHARD_I0 = Number(process.env.SHARD_I0 ?? 0);
const SHARD_I1_RAW = process.env.SHARD_I1;
const SHARD_OUT = process.env.SHARD_OUT ?? '';
/** 单行模式（可选）：只跑第 i 行（对全部 j>i）——用于「改了某队配置后精确补算该队一列」，不重跑全池 */
const ONLY_I_RAW = process.env.ONLY_I;
const ONLY_I = ONLY_I_RAW === undefined || ONLY_I_RAW === '' ? -1 : Number(ONLY_I_RAW);
const file = 'web/data/guides/verified_teams.json';
const doc = JSON.parse(readFileSync(file, 'utf8'));

const heroById = new Map<string, Record<string, unknown>>(
  (HEROES as Array<Record<string, unknown>>).map((h) => [String(h.id), h]),
);
const skillByName = new Map<string, { id: string; name: string }>();
for (const s of Object.values(SKILL_REGISTRY) as Array<{ id: string; name: string }>) {
  if (!skillByName.has(s.name)) skillByName.set(s.name, s);
}
const tsSrc = readFileSync('src/data/treasures.ts', 'utf8');
const blk = tsSrc.slice(tsSrc.indexOf('export const TREASURES'), tsSrc.indexOf('export const TREASURES_BY_ID'));
const TREAS = new Map<string, number>(
  [...blk.matchAll(/\{[^{}]*?"id":\s*(\d+)[^{}]*?"name":\s*"([^"]+)"/g)].map((m) => [m[2], +m[1]]),
);
const POINT_KEYS: Record<string, 'attack' | 'defense' | 'strategy' | 'speed'> = {
  攻: 'attack', 防: 'defense', 谋: 'strategy', 速: 'speed',
};
function pointsOf(text: string, heroId: string) {
  // 「全谋」这类写法要给满该武将的自由属性总量：白板 45 级男将 45 点，满红 50 级男将 100 点 / 女将 125 点。
  // 写死 45 会让满红跑批「人还是满红、点还是白板」，不报错但结果全废。
  const budget = freePointBudget(heroId, REDNESS, LEVEL);
  return pointsFromText(text, () => allocatePoints(heroId, parseIntent('均衡通用队'), LEVEL, REDNESS), budget);
}

function cfgOf(team: any) {
  const slots = team.slots.map((s: any) => {
    const hid = s.heroIds[0];
    const h = heroById.get(hid);
    if (!h) throw new Error('武将不在库 ' + s.heroName);
    const skillIds = (s.priority ?? (s.skills ?? []).map((x: any) => x.n) ?? []).map((n: string) => skillByName.get(n)?.id).filter(Boolean).slice(0, 2);
    const p = s.pointAlloc ?? pointsOf(s.points ?? '', hid);
    const sec = s.suggest?.secondaryTroop?.value;
    const traits = s.suggest?.traits?.value ?? [];
    const tName = s.suggest?.treasure?.name;
    const tid = tName ? TREAS.get(tName) : undefined;
    return {
      heroId: hid, level: LEVEL, redness: REDNESS,
      troopType: String(h.troopType ?? 'infantry'),
      secondaryTroop: sec ?? undefined,
      skillIds,
      addAttack: p.attack, addDefense: p.defense, addStrategy: p.strategy, addSpeed: p.speed,
      traits: traits.length ? [...traits] : [],
      treasure: tid ? { treasureId: tid, level: 10 } : null,
    };
  });
  return makeCfg(slots as never);
}

// ── 预算全部 400 队（全配口径）────────────────────────────────────────────
const teams: any[] = doc.teams;
/**
 * 比赛池过滤（2026-12-13）：带 `engineNote` 的队**不参赛**。
 * 语料里保留它们（删队会破坏 base 存档的场次口径），但它们是
 * 「同一将占两格」这类玩家组不出来的坏队，或含非 5 星将 —— 不该进排名。
 */
const poolTeams = teams.filter((t: any) => !t.engineNote);
const built: { id: string; name: string; units: any }[] = [];
for (const t of poolTeams) {
  try {
    const c = cfgOf(t); const units = generalsOf(c, c.morale);
    if (units.length) built.push({ id: t.id, name: t.name, units });
  } catch (e) {
    console.log(`  ✗ 预算失败 ${t.id} ${t.name}：${(e as Error).message}`);
  }
}
console.log(`可参战队 ${built.length}/${teams.length}，每对 ${RUNS} 场，总 ${built.length * (built.length - 1) * RUNS} 场`);

// ── 循环赛 ─────────────────────────────────────────────────────────────
const N = built.length;
const W = new Array(N).fill(0), D = new Array(N).fill(0), L = new Array(N).fill(0);
/** vs[i][j] = i 对 j 的胜场次（含平×0.5 记 .5） */
const vs: number[][] = Array.from({ length: N }, () => new Array(N).fill(-1));
const t0 = Date.now();
let pairs = 0;
const I0 = ONLY_I >= 0 ? ONLY_I : Math.max(0, SHARD_I0);
const I1 = ONLY_I >= 0 ? ONLY_I + 1 : (SHARD_I1_RAW ? Math.min(N, Number(SHARD_I1_RAW)) : N);
/**
 * 分片逐对输出（12-13 起带精确胜负）：`[i, j, 胜率, win, draw, loss]`。
 * 前 3 位与旧版完全一致 —— 老脚本（_completeness / _strength_vs_whom）按 3 元组解构 `[i, j, sc]`，
 * 只读前 3 位，所以照样正确；新增的 3 位给汇总脚本还原场次用。
 */
const pairScores: Array<[number, number, number, number, number, number]> = [];
/** ONLY_I 模式：该行对全部对手的逐对明细（含 w/d/l，用于精确增量替换） */
const rowDetail: Array<{ j: number; id: string; w: number; d: number; l: number; sc: number; decap: number; troops: number }> = [];

if (ONLY_I >= 0) {
  const i = ONLY_I;
  for (let j = 0; j < N; j += 1) {
    if (j === i) continue;
    let st;
    try {
      st = runBatch(built[i].units, built[j].units, {
        runs: RUNS,
        env: { ...DEFAULT_ENV, baseSeed: DEFAULT_ENV.baseSeed + Math.min(i, j) * 100003 + Math.max(i, j) * 7919 },
      });
    } catch {
      continue;
    }
    pairs += 1;
    const scoreI = st.runs ? (st.win + st.draw * 0.5) / st.runs : 0.5;
    rowDetail.push({ j, id: built[j].id, w: st.win, d: st.draw, l: st.loss, sc: +scoreI.toFixed(4), decap: st.winDecap, troops: st.winTroops });
  }
} else {
  for (let i = I0; i < I1; i += 1) {
    for (let j = i + 1; j < N; j += 1) {
      let st;
      try {
        st = runBatch(built[i].units, built[j].units, {
          runs: RUNS,
          env: { ...DEFAULT_ENV, baseSeed: DEFAULT_ENV.baseSeed + i * 100003 + j * 7919 },
        });
      } catch {
        continue;
      }
      pairs += 1;
      W[i] += st.win; D[i] += st.draw; L[i] += st.loss;
      W[j] += st.loss; D[j] += st.draw; L[j] += st.win;
      const scoreI = st.runs ? (st.win + st.draw * 0.5) / st.runs : 0.5;
      vs[i][j] = +scoreI.toFixed(3);
      vs[j][i] = +(1 - scoreI).toFixed(3);
      // ⚠️ 2026-12-13：分片输出**精确 w/d/l**（不只是胜率）——
      //    胜率是 1/RUNS 精度，无法还原胜负场次；汇总时必须用精确值，
      //    否则每队场次/胜负会对不上（镜像补边的场次一致性要求）。
      if (SHARD_OUT) pairScores.push([i, j, +scoreI.toFixed(4), st.win, st.draw, st.loss]);
    }
    if (!SHARD_OUT && (i + 1) % 20 === 0) {
      const ms = Date.now() - t0;
      console.log(`  ${i + 1}/${N}  对局 ${pairs}  用时 ${(ms / 1000).toFixed(0)}s  预计 ${((ms / (i + 1)) * N / 1000).toFixed(0)}s`);
    }
  }
}

// ── 单行模式：落盘该行明细后退出（由 _apply_one_row.mjs 精确替换一列）────
if (ONLY_I >= 0 && SHARD_OUT) {
  mkdirSync('_out_cbg', { recursive: true });
  writeFileSync(SHARD_OUT, JSON.stringify({
    onlyI: ONLY_I, runs: RUNS, level: LEVEL, redness: REDNESS, pool: N,
    ids: built.map((b) => b.id), rows: rowDetail,
    secs: (Date.now() - t0) / 1000,
  }), 'utf8');
  console.log(`单行完成 i=${ONLY_I}（${built[ONLY_I].name}）对局 ${pairs} 用时 ${((Date.now() - t0) / 1000).toFixed(0)}s → ${SHARD_OUT}`);
  process.exit(0);
}

// ── 分片模式：落盘局部结果后退出（由 _merge_shards.mjs 汇总）────────────
if (SHARD_OUT) {
  mkdirSync('_out_cbg', { recursive: true });
  writeFileSync(SHARD_OUT, JSON.stringify({
    runs: RUNS, level: LEVEL, redness: REDNESS, pool: N, i0: I0, i1: I1, pairs,
    ids: built.map((b) => b.id), W, D, L, ps: pairScores,
    secs: (Date.now() - t0) / 1000,
  }), 'utf8');
  console.log(`分片完成 [${I0},${I1}) 对局 ${pairs} 用时 ${((Date.now() - t0) / 1000).toFixed(0)}s → ${SHARD_OUT}`);
  process.exit(0);
}

// ── 算分写回 ────────────────────────────────────────────────────────────
const scoreOf = (i: number) => {
  const b = W[i] + D[i] + L[i];
  const wr = b ? (W[i] + D[i] * 0.5) / b : 0;
  const se = b ? Math.sqrt((wr * (1 - wr)) / b) : 0;
  return { winRate: wr, battles: b, halfWidth: Math.min(0.5, 1.96 * se), w: W[i], d: D[i], l: L[i] };
};
const idxById = new Map(built.map((b, i) => [b.id, i]));
const ranked = [...built].map((b, i) => ({ i, id: b.id, name: b.name, ...scoreOf(i) }))
  .sort((a, b) => b.winRate - a.winRate || b.battles - a.battles);

const byId = new Map(teams.map((t) => [t.id, t]));
/**
 * 写回字段后缀：空 = 白板口径（`rankCross` / `engineScoreCross`）；
 * `R5` = 满红口径（`rankCrossR5` / `engineScoreR5`）。两套并列存，互不覆盖。
 */
const SUFFIX = String(process.env.SCORE_SUFFIX ?? '');
if (SUFFIX && !/^[A-Z][A-Za-z0-9]*$/.test(SUFFIX)) {
  throw new Error(`SCORE_SUFFIX 必须形如 R5 / R3（首字母大写），收到 ${SUFFIX}`);
}
const RANK_KEY = `rankCross${SUFFIX}`;
const SCORE_KEY = `engineScore${SUFFIX}`;
ranked.forEach((r, k) => {
  const t = byId.get(r.id);
  if (!t) return;
  t[RANK_KEY] = k + 1;
  t[SCORE_KEY] = { winRate: r.winRate, halfWidth: r.halfWidth, battles: r.battles, w: r.w, d: r.d, l: r.l };
});

// 每队 Top/Bottom 对手（用 vs 矩阵）
const detail = ranked.map((r) => {
  const i = idxById.get(r.id)!;
  const opps = built.map((b, j) => ({ j, id: b.id, name: b.name, s: vs[i][j] })).filter((o) => o.j !== i && o.s >= 0);
  opps.sort((a, b) => a.s - b.s);
  return {
    id: r.id, name: r.name, rankCross: r.winRate, ...scoreOf(i),
    worst: opps.slice(0, 5).map((o) => `${o.id} ${o.name}(${(o.s * 100).toFixed(0)}%)`),
    best: opps.slice(-5).reverse().map((o) => `${o.id} ${o.name}(${(o.s * 100).toFixed(0)}%)`),
  };
});

doc.scoring = {
  ...doc.scoring,
  cross: {
    runs: RUNS,
    level: LEVEL,
    redness: REDNESS,
    rerunAt: new Date().toISOString(),
    note: '循环赛口径：语料全体在架队两两互打（每对 RUNS 场，全配：加点+二级兵种+特性+宝物Lv10），胜率=(胜+平×0.5)/总场。胜负判定=斩首优先，打满回合按剩余兵力百分比判（差≤5pp算平）。写 rankCross/engineScoreCross，不覆盖 rank/rankFull',
  },
};
writeFileSync(file, JSON.stringify(doc, null, 1), 'utf8');

mkdirSync('_out_cbg', { recursive: true });
writeFileSync(`_out_cbg/cross400${SUFFIX ? '_' + SUFFIX : ''}.json`, JSON.stringify({
  generatedAt: new Date().toISOString(), runs: RUNS, level: LEVEL, redness: REDNESS, pool: N, pairs, detail,
}, null, 1), 'utf8');

console.log(`\n循环赛完成：${N} 队 / ${pairs} 对 / ${((Date.now() - t0) / 1000).toFixed(0)}s`);
console.log('真实循环赛 Top 20：');
ranked.slice(0, 20).forEach((r, k) => {
  console.log(`  ${String(k + 1).padStart(3)}. ${(r.winRate * 100).toFixed(1)}%  胜${r.w}平${r.d}负${r.l}  ${r.name}`);
});
console.log('\n真实循环赛 Bottom 10：');
ranked.slice(-10).forEach((r, k) => {
  console.log(`  ${String(ranked.length - 10 + k + 1).padStart(3)}. ${(r.winRate * 100).toFixed(1)}%  胜${r.w}平${r.d}负${r.l}  ${r.name}`);
});
const vt005 = ranked.findIndex((r) => r.id === 'vt-005');
if (vt005 >= 0) {
  const r = ranked[vt005];
  console.log(`\nvt-005 汉荀彧·沮授·司马懿：循环赛第 ${vt005 + 1} 名，胜率 ${(r.winRate * 100).toFixed(1)}%（胜${r.w}平${r.d}负${r.l}/${r.battles}）`);
}
