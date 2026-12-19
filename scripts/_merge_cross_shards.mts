/**
 * 循环赛分片汇总（2026-12-13）
 * ---------------------------------------------------------------------------
 * 语料扩容到 975 支（可参赛 954）后，base 存档 `_out_cbg/cross400.json`
 * 的 797 队池口径与新池**无法通过镜像补边对齐** ——
 * 老队每队多带 14 支「已在 base 里但不在新池」的 280 场，
 * 而存档只有汇总 w/d/l、没有逐场明细，扣不掉。
 *
 * 于是改走**全池重跑**：分片跑全部 954×953/2 对局，本脚本汇总成
 * 与 `score_cross400.mts` 全量模式**完全同构**的存档（字段、排序、格式一致），
 * 然后用同一个脚本写回 rankCross。
 *
 * 用法：
 *   # 1) 分片跑（20 路并行）
 *   for i in <分片起点>; do SHARD_I0=$i SHARD_I1=$((i+分片长度)) SHARD_OUT=_out_cbg/shard_$i.json node scripts/score_cross400.mts; done
 *   # 2) 汇总
 *   node scripts/_merge_cross_shards.mts --variant=base   # 白板
 *   node scripts/_merge_cross_shards.mts --variant=R5     # 满红
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, '_out_cbg');

const argOf = (k: string) => {
  const a = process.argv.find((x) => x.startsWith(`--${k}=`));
  return a ? a.slice(k.length + 3) : undefined;
};
const VARIANT = argOf('variant') ?? 'base';
/** 是否把排名写回语料（默认只产出存档，避免误改） */
const WRITE_BACK = process.argv.includes('--write-back');
/** R5 = 满红口径；base = 白板口径 */
const SUFFIX = VARIANT === 'base' ? '' : VARIANT;
const FILE = path.join(OUT_DIR, `cross400${SUFFIX ? '_' + SUFFIX : ''}.json`);

/** 收集分片文件 */
function collect(): any[] {
  const out: any[] = [];
  for (const f of fs.readdirSync(OUT_DIR)) {
    if (!f.startsWith('shard_') || !f.endsWith('.json')) continue;
    // 口径标识：`shard_<i>.json` = 白板(base)；`shard_<i>R5.json` = 满红
    //   ⚠️ 满红文件名是 `shard_950R5.json`（无下划线），别用 `includes('R5')` 判断 —— 会误伤
    const isR5 = /R\d/.test(f);
    if (SUFFIX ? !isR5 : isR5) continue;
    const d = JSON.parse(fs.readFileSync(path.join(OUT_DIR, f), 'utf8'));
    if (d.ps) out.push(d);
  }
  return out;
}

const shards = collect();
if (!shards.length) {
  console.error('没有分片结果。先跑 SHARD_OUT=... 的分片。');
  process.exit(1);
}

// 各分片的 ids 必须一致（同一池子）
const ids: string[] = shards[0].ids;
const N = ids.length;
for (const s of shards) {
  if (s.ids.length !== N) {
    console.error(`分片池子大小不一致：${s.ids.length} vs ${N} —— 语料在分片之间变过，必须重跑全部分片`);
    process.exit(1);
  }
}
console.log(`分片 ${shards.length} 份，池子 ${N} 支`);

const W = new Array(N).fill(0);
const D = new Array(N).fill(0);
const L = new Array(N).fill(0);
let pairs = 0;
const seen = new Set<string>();

for (const s of shards) {
  for (const p of s.ps as number[][]) {
    const [i, j] = p;
    const key = `${i}_${j}`;
    if (seen.has(key)) {
      console.error(`重复的对局 (${i},${j}) —— 分片区间重叠了`);
      process.exit(1);
    }
    seen.add(key);
    pairs += 1;
    // 分片输出 [i, j, scoreI, w, d, l]：i 打 j 的胜 w 平 d 负 l
    const w = p[3], d = p[4], l = p[5];
    if (w === undefined) {
      console.error('分片缺精确 w/d/l（可能是旧格式），必须用 2026-12-13 之后的 score_cross400.mts 重跑');
      process.exit(1);
    }
    W[i] += w; D[i] += d; L[i] += l;
    W[j] += l; D[j] += d; L[j] += w;
  }
}

// 每队场次应一致
const bset = new Set<number>();
for (let i = 0; i < N; i += 1) bset.add(W[i] + D[i] + L[i]);
console.log(`对局 ${pairs}，每队场次集合: ${[...bset].sort((a, b) => a - b).join(' / ')}`);
if (bset.size !== 1) {
  console.error('✗ 每队场次不一致 —— 有分片缺失或重叠，检查 SHARD_I0/SHARD_I1 区间');
  process.exit(1);
}

let tw = 0, tl = 0, td = 0;
for (let i = 0; i < N; i += 1) { tw += W[i]; td += D[i]; tl += L[i]; }
console.log(`总胜 ${tw} / 总负 ${tl} / 总平 ${td} → 差 ${Math.abs(tw - tl)} ${tw === tl ? '✓' : '✗'}`);

// 组装与 score_cross400.mts 同构的存档
const teams = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/data/guides/verified_teams.json'), 'utf8'));
const nameOf = new Map<string, string>((teams.teams as any[]).map((t: any) => [t.id, t.name]));

const stat = ids.map((id, i) => {
  const b = W[i] + D[i] + L[i];
  const wr = b ? (W[i] + D[i] * 0.5) / b : 0;
  const se = b ? Math.sqrt((wr * (1 - wr)) / b) : 0;
  return { id, name: nameOf.get(id) ?? id, w: W[i], d: D[i], l: L[i], battles: b, winRate: wr, halfWidth: Math.min(0.5, 1.96 * se) };
});
stat.sort((a, b) => b.winRate - a.winRate || b.battles - a.battles);
stat.forEach((s, k) => { s.rankCross = k + 1; });

const shard0 = shards[0];
const doc = {
  generatedAt: new Date().toISOString(),
  runs: shard0.runs,
  level: shard0.level,
  redness: shard0.redness,
  pool: N,
  pairs,
  /**
   * ⚠️ 存档字段与 `score_cross400.mts` 全量模式**同构**：
   *   `detail[].rankCross` = **胜率**（不是名次！），名次另存 `detail[].rank`。
   *   写回语料时用的是 `stat` 里的 `rankCross`（= 名次），别被存档格式误导。
   */
  detail: stat.map((s) => ({ ...s, rank: s.rankCross, rankCross: s.winRate, worst: [], best: [] })),
};
fs.writeFileSync(FILE, JSON.stringify(doc, null, 1), 'utf8');
console.log(`\n✓ 已写 ${path.relative(ROOT, FILE)}（${stat.length} 支，pool=${N}）`);

// ── 写回语料排名 ────────────────────────────────────────────────────────
if (WRITE_BACK) {
  const RANK_KEY = SUFFIX ? `rankCross${SUFFIX}` : 'rankCross';
  const SCORE_KEY = SUFFIX ? `engineScore${SUFFIX}` : 'engineScoreCross';
  const byId = new Map(stat.map((s) => [s.id, s]));
  let moved = 0;
  let missing: string[] = [];
  for (const t of teams.teams as any[]) {
    const s = byId.get(t.id);
    if (!s) {
      missing.push(t.id);
      continue;
    }
    if (t[RANK_KEY] !== s.rankCross) moved += 1;
    t[RANK_KEY] = s.rankCross;
    t[SCORE_KEY] = {
      winRate: Number(s.winRate.toFixed(6)),
      halfWidth: Number(s.halfWidth.toFixed(6)),
      battles: s.battles,
      w: s.w, d: s.d, l: s.l,
    };
  }
  // 带 engineNote 的队不参赛 → 排名留空（排序时排最后）
  const skipped = (teams.teams as any[]).filter((t: any) => t.engineNote).map((t: any) => t.id);
  for (const id of skipped) {
    const t = (teams.teams as any[]).find((x: any) => x.id === id)!;
    t[RANK_KEY] = null;
    t[SCORE_KEY] = null;
  }
  if (missing.length) {
    // 区分「口径内不参赛」与「真的漏跑」：带 engineNote 的队本就不进池，缺它是正常的
    const expectedSkip = new Set(skipped);
    const unexpected = missing.filter((id: string) => !expectedSkip.has(id));
    if (unexpected.length) {
      console.error(`  ✗ ${unexpected.length} 支既不在分片结果里、也没有 engineNote（真的漏跑了）：${unexpected.join(', ')}`);
      process.exitCode = 2;
    } else {
      console.log(`  · ${missing.length} 支不参赛：全部是 engineNote 不可配队，口径内正常（不报错）`);
    }
  }
  teams.scoring = {
    ...(teams.scoring ?? {}),
    cross: {
      ...((teams.scoring ?? {}).cross ?? {}),
      [SUFFIX || 'base']: {
        runs: shard0.runs,
        level: shard0.level,
        redness: shard0.redness,
        pool: N,
        pairs,
        note: `2026-12-16 语料订正后**全池重跑**：可参赛 ${N} 支两两互打（每对 ${shard0.runs} 场，全配），分片并行后汇总。带 engineNote 的 ${skipped.length} 支不参赛。`,
        rerunAt: new Date().toISOString(),
      },
    },
  };
  teams.version = String(Number(teams.version ?? 2) + 1);
  teams.generatedAt = new Date().toISOString();
  fs.writeFileSync(path.join(ROOT, 'web/data/guides/verified_teams.json'), JSON.stringify(teams, null, 1), 'utf8');
  console.log(`  ✓ 已写回 ${RANK_KEY}/${SCORE_KEY}：排名变动 ${moved} 队，不参赛 ${skipped.length} 支`);
  console.log(`  Top 10：`);
  stat.slice(0, 10).forEach((s) => {
    console.log(`    #${String(s.rankCross).padStart(3)}  ${(s.winRate * 100).toFixed(1)}%±${(s.halfWidth * 100).toFixed(1)}  ${s.name.slice(0, 34)}`);
  });
} else {
  console.log('  （未写回语料；加 --write-back 写 rankCross）');
}
