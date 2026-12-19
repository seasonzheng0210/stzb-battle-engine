/**
 * 带宝物版 vs 主榜（裸奔口径）对比 —— 用户 2026-12-04：「跑完把带宝物版主榜和裸奔队对比发我」
 *
 * 读 web/data/teams/round_robin.json（主榜 12 场）与 round_robin_gear.json（GEAR=1 只喂宝物 12 场），
 * 按 team id 精确对齐，输出：
 *   1. 两组 Top20
 *   2. 满宝队（宝3/3）变动榜 / 裸奔队（宝0）变动榜
 *   3. 总体偏移统计（|Δ胜率| 分位数）
 */
import { readFileSync } from 'node:fs';

interface RT {
  id: string;
  alias?: string;
  name: string;
  heroes: string[];
  rank: number;
  winRate: number;
  gearTreasure?: number;
}

function load(p: string): Map<string, RT> {
  const rr = JSON.parse(readFileSync(p, 'utf8')) as { teams: RT[] };
  return new Map(rr.teams.map((t) => [t.id, t]));
}

const base = load('web/data/teams/round_robin.json');
const gear = load('web/data/teams/round_robin_gear.json');

const label = (t: RT) => (t.alias || t.heroes.join('·')) + (t.alias ? `（${t.heroes.join('·')}）` : '');

const rows: Array<{
  id: string;
  lab: string;
  br: number;
  gr: number;
  bw: number;
  gw: number;
  gems: number;
}> = [];
for (const [id, g] of gear) {
  const b = base.get(id);
  if (!b) continue;
  rows.push({
    id,
    lab: label(g),
    br: b.rank,
    gr: g.rank,
    bw: b.winRate * 100,
    gw: g.winRate * 100,
    gems: g.gearTreasure ?? 0,
  });
}

console.log(`对齐 ${rows.length} 队（主榜 ${base.size} / 带宝物 ${gear.size}）\n`);

const full = rows.filter((x) => x.gems === 3);
const none = rows.filter((x) => x.gems === 0);
const part = rows.filter((x) => x.gems === 1 || x.gems === 2);
console.log(`宝物完整度：满宝 ${full.length} / 部分宝 ${part.length} / 裸奔 ${none.length}\n`);

const pct = (arr: number[], q: number) => {
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * q))].toFixed(2);
};
const dAll = rows.map((x) => Math.abs(x.gw - x.bw));
console.log(`|Δ总胜率|：中位数 ${pct(dAll, 0.5)}pp  p90 ${pct(dAll, 0.9)}pp  max ${pct(dAll, 1)}pp\n`);

const show = (title: string, list: typeof rows, n = 12) => {
  console.log(`=== ${title} ===`);
  for (const x of [...list].sort((a, b) => Math.abs(a.gr - a.br) === Math.abs(b.gr - b.br) ? 0 : Math.abs(b.gr - b.br) - Math.abs(a.gr - a.br)).slice(0, n)) {
    const d = x.br - x.gr; // 正=排名上升
    console.log(
      `#${String(x.gr).padStart(3)}←主# ${String(x.br).padStart(3)}  ${x.lab}  ${x.bw.toFixed(1)}% → ${x.gw.toFixed(1)}% (${x.gw - x.bw >= 0 ? '+' : ''}${(x.gw - x.bw).toFixed(1)}pp, 排名${d > 0 ? '↑' : d < 0 ? '↓' : '='}${Math.abs(d)})  宝${x.gems}/3`,
    );
  }
  console.log();
};

show('满宝队（3/3）排名变动 Top', full);
show('裸奔队（0/3）排名变动 Top', none);

console.log('=== 带宝物版 Top20 ===');
const gearTop = [...gear.values()].sort((a, b) => a.rank - b.rank).slice(0, 20);
for (const t of gearTop) {
  const b = base.get(t.id)!;
  console.log(
    `${String(t.rank).padStart(3)}. ${(t.winRate * 100).toFixed(1)}%  ${label(t)}  主榜#${b.rank} ${(b.winRate * 100).toFixed(1)}%  宝${t.gearTreasure ?? 0}/3`,
  );
}

// 系统性偏移：满宝 vs 裸奔的平均胜率变化方向
const avg = (xs: typeof rows) => (xs.reduce((s, x) => s + (x.gw - x.bw), 0) / xs.length).toFixed(2);
console.log(`\n平均胜率变化：满宝 ${avg(full)}pp / 部分宝 ${avg(part)}pp / 裸奔 ${avg(none)}pp`);
