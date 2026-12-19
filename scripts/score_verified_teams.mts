/**
 * 队伍知识库构建 · 第 3 步：引擎评分 + 全库排序
 * ---------------------------------------------------------------------------
 * 用户：「按引擎评分将队伍进行排队」「配将的时候 agent 按第一评分的队伍开始搜」。
 *
 * 评分口径（写死、可比）：
 *   · 武将取 `heroIds[0]`（攻略首选版本），45 级、0 红
 *   · 战法取**优先排位链的前 2 本**（引擎一槽最多 2 本）
 *   · 加点按攻略口径（「全谋/全攻/速度」），解析不出来就交给引擎默认分配
 *   · **不含**二级兵种 / 特性 / 宝物 —— 那三项是「建议」，各家配置不一，
 *     带进去会让评分变成「比宝物」而不是「比这支队」
 *   · 对手池固定（引擎默认 8 队），runs 可调
 *
 * 排序：winRate 降序 → halfWidth 升序 → 有出处优先。写回 `rank`。
 * 评不出来的（将不在库 / 战法一本都对不上）记 `engineScore.error`，排在最后并标出来。
 */
import { readFileSync, writeFileSync } from 'node:fs';

import { HEROES } from '../web/heroes';
import { SKILL_REGISTRY } from '../src/data/skills';
import { allocatePoints, makeCfg } from './advisor/scoring';
import { parseIntent } from './advisor/intent';
import { battleCheck } from './advisor/battleCheck';
import { pointsFromText } from './lib/pointsText.mjs';

const RUNS = Number(process.env.RUNS ?? 20);
const ONLY = process.env.ONLY ? Number(process.env.ONLY) : 0;

const heroById = new Map<string, Record<string, unknown>>(
  (HEROES as Array<Record<string, unknown>>).map((h) => [String(h.id), h]),
);
const skillByName = new Map<string, { id: string; name: string }>();
for (const s of Object.values(SKILL_REGISTRY) as Array<{ id: string; name: string }>) {
  if (!skillByName.has(s.name)) skillByName.set(s.name, s);
}

const POINT_KEYS: Record<string, 'attack' | 'defense' | 'strategy' | 'speed'> = {
  攻: 'attack',
  防: 'defense',
  谋: 'strategy',
  速: 'speed',
  attack: 'attack',
  defense: 'defense',
  strategy: 'strategy',
  speed: 'speed',
};

function pointsOf(text: string, heroId: string) {
  return pointsFromText(text, () => allocatePoints(heroId, parseIntent('均衡通用队'), 45, 0));
}

interface Slot {
  pos: string;
  heroName: string;
  heroIds: string[];
  priority: string[];
  points?: string;
  pointAlloc?: { attack: number; defense: number; strategy: number; speed: number };
}
interface Team {
  id: string;
  name: string;
  system: string;
  sources: string[];
  slots: Slot[];
  rank: number;
  engineScore: null | { winRate: number; halfWidth: number; battles: number; error?: string };
}

const file = 'web/data/guides/verified_teams.json';
const doc = JSON.parse(readFileSync(file, 'utf8')) as {
  version: string;
  generatedAt: string;
  scoring: Record<string, unknown>;
  teams: Team[];
};

// 攻略收录队（web_guide_teams.json，非语料）也一起跑分排名；rank 写回各自文件
// ⚠️ 必须就地给 wgDoc.teams 打 wg 标（保对象引用，rank 才能写回 wg 文件）；map 展开新对象会丢写回。
const wgFile = 'web/data/guides/web_guide_teams.json';
let wgDoc: typeof doc | null = null;
try { wgDoc = JSON.parse(readFileSync(wgFile, 'utf8')) as typeof doc; } catch { wgDoc = null; }
for (const t of wgDoc?.teams ?? []) (t as { wg?: boolean }).wg = true;

const teams = ONLY
  ? doc.teams.slice(0, ONLY)
  : [...doc.teams, ...(wgDoc?.teams ?? [])];
const t0 = Date.now();
let done = 0;

for (const t of teams) {
  try {
    const slots = t.slots.map((s) => {
      const hid = s.heroIds[0] ?? '';
      const h = heroById.get(hid);
      if (!h) throw new Error(`武将不在库：${s.heroName}(${hid})`);
      const skillIds = s.priority
        .map((n) => skillByName.get(n)?.id)
        .filter((x): x is string => Boolean(x))
        .slice(0, 2);
      const p = s.pointAlloc ?? pointsOf(s.points ?? '', hid);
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
    const bc = battleCheck(cfg, { runsPerOpponent: RUNS });
    t.engineScore = { winRate: bc.winRate, halfWidth: bc.halfWidth, battles: bc.battles };
  } catch (err) {
    t.engineScore = { winRate: 0, halfWidth: 0, battles: 0, error: (err as Error).message };
  }
  done += 1;
  if (done % 10 === 0) {
    const ms = Date.now() - t0;
    console.log(`  ${done}/${teams.length}  ${(ms / 1000).toFixed(0)}s  (预计 ${((ms / done) * teams.length / 1000).toFixed(0)}s)`);
  }
}

// 排序：分高优先 → 区间窄优先 → 有出处优先
const sorted = [...teams].sort((a, b) => {
  const ea = a.engineScore ?? { winRate: 0, halfWidth: 9, battles: 0 };
  const eb = b.engineScore ?? { winRate: 0, halfWidth: 9, battles: 0 };
  const errA = 'error' in ea && ea.error ? 1 : 0;
  const errB = 'error' in eb && eb.error ? 1 : 0;
  if (errA !== errB) return errA - errB; // 能评的排前面
  if (Math.abs(eb.winRate - ea.winRate) > 1e-9) return eb.winRate - ea.winRate;
  if (Math.abs(ea.halfWidth - eb.halfWidth) > 1e-9) return ea.halfWidth - eb.halfWidth;
  return b.sources.length - a.sources.length;
});
sorted.forEach((t, i) => (t.rank = i + 1));

// ⚠️ ONLY 试跑时 sorted 只是切片，写回会把整库截断（2026-12-06 踩过：400→20）。
// 只有全量跑才重排 doc.teams；试跑只把 rank 就地写回原对象。
// wg 攻略队不写回语料文件，单独写回 web_guide_teams.json。
if (!ONLY) doc.teams = sorted.filter((t) => !(t as { wg?: boolean }).wg && !String(t.id).startsWith("wg"));
if (!ONLY && wgDoc) writeFileSync(wgFile, JSON.stringify(wgDoc, null, 1), 'utf8');
doc.scoring = {
  ...doc.scoring,
  runs: RUNS,
  rerunAt: new Date().toISOString(),
  note: '武将(首选版本)+战法(排位链前2本)+加点；不含二级兵种/特性/宝物；固定对手池，按 winRate 降序',
};
writeFileSync(file, JSON.stringify(doc, null, 1), 'utf8');

const ok = sorted.filter((t) => t.engineScore && !('error' in t.engineScore && t.engineScore.error));
console.log(`\n评分完成 ${ok.length}/${teams.length} 支，用时 ${((Date.now() - t0) / 1000).toFixed(0)}s`);
console.log('Top 15：');
sorted.slice(0, 15).forEach((t) => {
  const s = t.engineScore!;
  const err = 'error' in s && s.error ? `  ⚠ ${s.error}` : '';
  console.log(`  ${String(t.rank).padStart(3)}. ${(s.winRate * 100).toFixed(1)}%  ${t.name}${err}`);
});
const withErr = sorted.filter((t) => t.engineScore && 'error' in t.engineScore && t.engineScore.error);
if (withErr.length) {
  console.log(`\n评不出来 ${withErr.length} 支：`);
  withErr.slice(0, 10).forEach((t) => console.log(`  ✗ ${t.name}：${(t.engineScore as { error: string }).error}`));
}
