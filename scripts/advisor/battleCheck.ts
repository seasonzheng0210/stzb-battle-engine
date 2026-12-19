/**
 * 配将 Agent · **实战验证**（真打，非木桩）
 * ---------------------------------------------------------------------------
 * 之前 Agent 的所有评分都打「不还手的木桩」（`inertSides:['enemy']`），
 * 衡量的是**输出能力**，不是**能不能打过人**。
 * 用户 2026-10-25 直接问：「配出来的队伍有经过实战检验吗」——
 * 答案是：**没有**。这个模块补上。
 *
 * 做法：拿仓库自带的**基准对手池**（`web/data/opponent_benchmark.json`，
 * 与主站「战斗模拟 → 对手池」同一份），用 `runBatch` **双方都动**地真打，
 * 按 `judgeOutcome` 判胜/平/负，算综合胜率。
 *
 * 关键差异（vs 木桩测评）：
 *   · 木桩：`inertSides: ['enemy']`，敌方不还手 → 只看输出
 *   · 真打：**双方都动**，含控制命中、兵种克制（骑克步/步克弓/弓克骑，被克制方攻击 -30%）、
 *     出手顺序（速度）→ 才是实战
 */
import { runBatch, type BatchStats } from '../../web/battleSim';
import { loadBenchmark, type PoolEntry } from '../../web/opponentPool';
import { generalsOf, type ViewCfg } from '../../web/teamConfig';
import { DEFAULT_ENV } from '../../web/battleSim';
import { ensureUniqueUnitIds } from '../../src/engine/combat';

/** 一场对战的汇总 */
export interface MatchupResult {
  /** 对手 id */
  opponentId: string;
  /** 对手展示名 */
  opponentName: string;
  /** 跑了多少场 */
  runs: number;
  /** 胜场（含斩首胜 + 优势平） */
  wins: number;
  /** 平场（劣势平 + 完全平） */
  draws: number;
  /** 负场 */
  losses: number;
  /** 胜率（0~1）：(胜 + 平×0.5) / 总场次 */
  winRate: number;
}

/** 一个方案的整体实战表现 */
export interface BattleCheck {
  /** 打了多少个对手 */
  opponents: number;
  /** 总场次 */
  battles: number;
  /** 综合胜率（0~1） */
  winRate: number;
  /** 95% 半宽 */
  halfWidth: number;
  /** 逐个对手 */
  rows: MatchupResult[];
  /** 最差的对手（用来提示「这套怕什么」） */
  worst?: MatchupResult;
  /** 最好的对手 */
  best?: MatchupResult;
  /** 对手池版本（写进证据，便于复现） */
  poolVersion: string;
}

/** 基准对手池（默认取仓库固定集） */
export function benchmarkPool(): PoolEntry[] {
  try {
    return loadBenchmark();
  } catch {
    return [];
  }
}

/**
 * 真打验证一个方案。
 *
 * @param cfg 我方方案（ViewCfg）
 * @param opts.runsPerOpponent 每个对手跑多少场（默认 20；正反场地各一半由 runBatch 负责）
 * @param opts.pool 对手池（缺省 = 基准固定集）
 * @param opts.maxOpponents 最多打几个对手（默认全部）
 */
export function battleCheck(
  cfg: ViewCfg,
  opts: {
    runsPerOpponent?: number;
    pool?: PoolEntry[];
    maxOpponents?: number;
    seedBase?: number;
  } = {},
): BattleCheck {
  const runsPer = Math.max(1, Math.floor(opts.runsPerOpponent ?? 20));
  const all = opts.pool ?? benchmarkPool();
  const pool = opts.maxOpponents ? all.slice(0, opts.maxOpponents) : all;
  const seedBase = opts.seedBase ?? DEFAULT_ENV.baseSeed;

  const myTeam = generalsOf(cfg, cfg.morale);
  const rows: MatchupResult[] = [];
  let battles = 0;
  let winSum = 0;

  for (let i = 0; i < pool.length; i += 1) {
    const e = pool[i];
    let enemyTeam: ReturnType<typeof generalsOf>;
    try {
      enemyTeam = generalsOf(e.cfg, e.cfg.morale);
    } catch {
      continue;
    }
    if (!enemyTeam.length) continue;

    let stats: BatchStats;
    try {
      stats = runBatch(myTeam, enemyTeam, {
        runs: runsPer,
        env: { ...DEFAULT_ENV, baseSeed: seedBase + i * 1000 },
      });
    } catch {
      continue;
    }
    battles += stats.runs;
    winSum += stats.win + stats.draw * 0.5;
    rows.push({
      opponentId: e.id,
      opponentName: e.note,
      runs: stats.runs,
      wins: stats.win,
      draws: stats.draw,
      losses: stats.loss,
      winRate: stats.runs > 0 ? (stats.win + stats.draw * 0.5) / stats.runs : 0,
    });
  }

  const winRate = battles > 0 ? winSum / battles : 0;
  // 二项分布 95% 半宽（保守取 1.96 × sqrt(p(1-p)/n)）
  const se = battles > 0 ? Math.sqrt((winRate * (1 - winRate)) / battles) : 0;
  const halfWidth = Math.min(0.5, 1.96 * se);

  const sorted = [...rows].sort((a, b) => a.winRate - b.winRate);
  return {
    opponents: rows.length,
    battles,
    winRate,
    halfWidth,
    rows,
    worst: sorted[0],
    best: sorted[sorted.length - 1],
    poolVersion: 'benchmark',
  };
}

/** 实战结果的一行摘要（CLI / 卡片用） */
export function renderBattleCheck(c: BattleCheck): string {
  if (!c.opponents) return '（无可用对手池，未做实战验证）';
  const pct = (x: number): string => `${(x * 100).toFixed(1)}%`;
  const lines: string[] = [];
  lines.push(`实战胜率 ${pct(c.winRate)} ±${(c.halfWidth * 100).toFixed(1)}%（${c.battles} 场 / ${c.opponents} 个对手）`);
  if (c.worst) {
    lines.push(`最怕 ${c.worst.opponentName}（${pct(c.worst.winRate)}）　最克 ${c.best?.opponentName ?? '—'}（${pct(c.best?.winRate ?? 0)}）`);
  }
  return lines.join('\n');
}
