/**
 * 下架「含绝版武将」的语料队伍
 * ---------------------------------------------------------------------------
 * 口径（用户 2026-12-06）：绝版武将（官方公告移出卡包、不可再招募）相关的队伍
 * **整队下架**，不再进总表主列表、不再作为配将目标。
 *   · 绝版判定 = `heroes.json` 卡上 `obtainable === false`（由 official_hero_patch.json
 *     的 releaseOverrides + 官方源 is_release=0 推出来，每条带公告链接）
 *   · 原文明确写某绝版版本、但库里用别的版本占位的队（如 vt-094 原文「大营群贾诩」）
 *     不在自动判定范围内 → 走 MANUAL 清单，必须带证据
 * 只写 `delisted` 标记，不删数据（可回滚：删掉该字段即恢复）。
 *
 * 用法：node scripts/delist_teams_dead_cards.mjs [--apply]
 */
import { readFileSync, writeFileSync } from 'node:fs';

const APPLY = process.argv.includes('--apply');
const LIB = JSON.parse(readFileSync('web/data/heroes.json', 'utf8'));
const byId = new Map(LIB.map((c) => [String(c.id), c]));
const FILE = 'web/data/guides/verified_teams.json';
const doc = JSON.parse(readFileSync(FILE, 'utf8'));

/** 原文写绝版版本、库里却是别的版本占位 —— 必须人工确认并留证据 */
const MANUAL = [
  {
    team: 'vt-094',
    heroName: '贾诩',
    reason: '原文为大营【群贾诩】（2025-11-26 移出全赛季卡包、不可再招募）；库内无群贾诩可战斗版本，现用魏贾诩 h618 占位 ⇒ 原队无法复现，整队下架',
    evidence: 'https://stzb.163.com/news/20251117/20395_1271355.html',
  },
];

const manualByTeam = new Map(MANUAL.map((m) => [m.team, m]));
let marked = 0;
const log = [];

for (const t of doc.teams ?? []) {
  // ① 卡上 obtainable=false
  const dead = (t.slots ?? [])
    .map((s) => ({ s, card: byId.get(String((s.heroIds ?? [])[0] ?? '')) }))
    .filter(({ card }) => card && card.obtainable === false);

  const manual = manualByTeam.get(t.id);
  if (!dead.length && !manual) continue;

  const heroes = dead.map(({ s, card }) => `${s.heroName}(${card.id}·${card.faction}/${card.troopType}·绝版)`);
  const reason =
    manual?.reason ??
    `阵容含绝版武将：${heroes.join('、')}（官方公告移出卡包，不可再招募；已拥有可用，但新号无法配出）`;
  const evidence =
    manual?.evidence ??
    dead.find(({ card }) => card.releaseEvidence)?.card.releaseEvidence ??
    '';

  const prev = t.delisted;
  t.delisted = {
    at: '2026-12-06',
    reason,
    evidence,
    heroes: [...heroes, ...(manual ? [`${manual.heroName}(原文版本·绝版)`] : [])],
  };
  if (!prev) marked++;
  log.push(`${t.id} ${t.name} | ${t.delisted.heroes.join('、')}`);
}

console.log(`命中 ${log.length} 支（新增标记 ${marked}）`);
for (const l of log) console.log('  ' + l);

if (APPLY) {
  writeFileSync(FILE, JSON.stringify(doc, null, 1));
  console.log('\n✅ 已写盘（只加 delisted 字段，未删数据）');
} else {
  console.log('\n[dry] 未写盘（加 --apply 生效）');
}
