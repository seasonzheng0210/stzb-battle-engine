/**
 * 全配口径排名：在「本体口径」（武将+战法+加点）基础上，把语料/攻略给的
 * 二级兵种 / 兵种特性 / 宝物（不带词条，词条随机性大且攻略常只给词条）一并带入引擎仿真。
 * 写回 rankFull / engineScoreFull，**不覆盖**本体口径的 rank / engineScore。
 * 用法：node node_modules/tsx/dist/cli.mjs scripts/score_verified_teams_full.mts  [RUNS=20]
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

// 宝物名 → id（同 _backfill_suggest.mjs 的解析方式）
const tsSrc = readFileSync('src/data/treasures.ts', 'utf8');
const blk = tsSrc.slice(tsSrc.indexOf('export const TREASURES'), tsSrc.indexOf('export const TREASURES_BY_ID'));
const TREAS = new Map<string, number>(
  [...blk.matchAll(/\{[^{}]*?"id":\s*(\d+)[^{}]*?"name":\s*"([^"]+)"/g)].map((m) => [m[2], +m[1]]),
);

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
  suggest?: {
    secondaryTroop?: { value?: string };
    traits?: { value?: string[] };
    treasure?: { name?: string };
  };
}
interface Team {
  id: string;
  name: string;
  system: string;
  sources: string[];
  slots: Slot[];
  rank: number;
  rankFull?: number;
  engineScore: null | { winRate: number; halfWidth: number; battles: number; error?: string };
  engineScoreFull?: null | { winRate: number; halfWidth: number; battles: number; error?: string };
}

const file = 'web/data/guides/verified_teams.json';
const doc = JSON.parse(readFileSync(file, 'utf8')) as {
  version: string;
  generatedAt: string;
  scoring: Record<string, unknown>;
  teams: Team[];
};

// 攻略收录队（web_guide_teams.json，非语料）也一起跑分排名；rankFull 写回各自文件
// ⚠️ 必须就地给 wgDoc.teams 打 wg 标（保对象引用，rankFull 才能写回 wg 文件）；map 展开新对象会丢写回。
const wgFile = 'web/data/guides/web_guide_teams.json';
let wgDoc: typeof doc | null = null;
try { wgDoc = JSON.parse(readFileSync(wgFile, 'utf8')) as typeof doc; } catch { wgDoc = null; }
for (const t of wgDoc?.teams ?? []) (t as { wg?: boolean }).wg = true;

const teams = ONLY
  ? doc.teams.slice(0, ONLY)
  : [...doc.teams, ...(wgDoc?.teams ?? [])];
const t0 = Date.now();
let done = 0;
let fullParts = 0; // 带齐兵种/特性/宝物任一项的队伍数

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
      const sec = s.suggest?.secondaryTroop?.value;
      const traits = s.suggest?.traits?.value ?? [];
      const tName = s.suggest?.treasure?.name;
      const tid = tName ? TREAS.get(tName) : undefined;
      return {
        heroId: hid,
        level: 45,
        redness: 0,
        troopType: String(h.troopType ?? 'infantry'),
        secondaryTroop: sec ?? undefined,
        skillIds,
        addAttack: p.attack,
        addDefense: p.defense,
        addStrategy: p.strategy,
        addSpeed: p.speed,
        traits: traits.length ? [...traits] : [],
        treasure: tid ? { treasureId: tid, level: 10 } : null,
      };
    });
    if (slots.some((x) => x.secondaryTroop || x.traits.length || x.treasure)) fullParts += 1;
    const cfg = makeCfg(slots as never);
    const bc = battleCheck(cfg, { runsPerOpponent: RUNS });
    t.engineScoreFull = { winRate: bc.winRate, halfWidth: bc.halfWidth, battles: bc.battles };
  } catch (err) {
    t.engineScoreFull = { winRate: 0, halfWidth: 0, battles: 0, error: (err as Error).message };
  }
  done += 1;
  if (done % 40 === 0) {
    const ms = Date.now() - t0;
    console.log(`  ${done}/${teams.length}  ${(ms / 1000).toFixed(0)}s  (预计 ${((ms / done) * teams.length / 1000).toFixed(0)}s)`);
  }
}

// 排序：分高优先 → 区间窄优先 → 有出处优先（与本体质同规则，两套排名可比）
const sorted = [...teams].sort((a, b) => {
  const ea = a.engineScoreFull ?? { winRate: 0, halfWidth: 9, battles: 0 };
  const eb = b.engineScoreFull ?? { winRate: 0, halfWidth: 9, battles: 0 };
  const errA = 'error' in ea && ea.error ? 1 : 0;
  const errB = 'error' in eb && eb.error ? 1 : 0;
  if (errA !== errB) return errA - errB;
  if (Math.abs(eb.winRate - ea.winRate) > 1e-9) return eb.winRate - ea.winRate;
  if (Math.abs(ea.halfWidth - eb.halfWidth) > 1e-9) return ea.halfWidth - eb.halfWidth;
  return b.sources.length - a.sources.length;
});
sorted.forEach((t, i) => (t.rankFull = i + 1));

// ⚠️ ONLY 试跑时 sorted 只是切片，写回会把整库截断（2026-12-06 踩过：400→20）。
// 只有全量跑才重排 doc.teams；试跑只把 rankFull 就地写回原对象。
// wg 攻略队不写回语料文件，单独写回 web_guide_teams.json。
if (!ONLY) doc.teams = sorted.filter((t) => !(t as { wg?: boolean }).wg && !String(t.id).startsWith("wg"));
if (!ONLY && wgDoc) writeFileSync(wgFile, JSON.stringify(wgDoc, null, 1), 'utf8');
doc.scoring = {
  ...doc.scoring,
  full: {
    runs: RUNS,
    rerunAt: new Date().toISOString(),
    note: '全配口径：本体 + 语料建议的二级兵种/兵种特性/宝物(不带词条,固定Lv10)；缺项按空算；按 winRate 降序写 rankFull',
  },
};
writeFileSync(file, JSON.stringify(doc, null, 1), 'utf8');

const ok = sorted.filter((t) => t.engineScoreFull && !('error' in t.engineScoreFull && t.engineScoreFull.error));
console.log(`\n全配评分完成 ${ok.length}/${teams.length} 支（带建议装备件 ${fullParts} 支），用时 ${((Date.now() - t0) / 1000).toFixed(0)}s`);
console.log('全配 Top 15：');
sorted.slice(0, 15).forEach((t) => {
  const s = t.engineScoreFull!;
  const base = t.engineScore && !('error' in t.engineScore && t.engineScore.error) ? t.engineScore.winRate : null;
  console.log(
    `  ${String(t.rankFull).padStart(3)}. ${(s.winRate * 100).toFixed(1)}%（本体 ${(base! * 100).toFixed(1)}%）  ${t.name}`,
  );
});
const withErr = sorted.filter((t) => t.engineScoreFull && 'error' in t.engineScoreFull && t.engineScoreFull.error);
if (withErr.length) {
  console.log(`\n评不出来 ${withErr.length} 支：`);
  withErr.slice(0, 10).forEach((t) => console.log(`  ✗ ${t.name}：${(t.engineScoreFull as { error: string }).error}`));
}
