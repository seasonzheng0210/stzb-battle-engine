/**
 * 把攻略语料里的队伍候选做成「扩展对手池」落盘。
 *
 * 数据源：`web/data/guides/lineup_candidates.json`（1939 支，攻略原文共现 + 战法抽取）
 *   过滤：三格战法齐全 + 三将都能在库里找到五星版本 + 战法名全部可解析
 *   → 约 320 支。
 *
 * ★ 两个口径坑（踩过）：
 *   ① 每格是**多本候选**（攻略原文列举顺序 = 优先级），必须截前 2 本；
 *   ② 是否含「自带主战法」两个文件不一致 —— shortlist 含、candidates 不含。
 *      所以不能 `slice(1)` 一律去首，必须按 `mainSkillName` 精确比对后再剔。
 *
 * 输出：`web/data/opponent_pool_ext.json`
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { SKILL_REGISTRY } from '../src/data/skills';
import { HERO_RECORDS } from '../web/heroes';

type Slots = string[][];

const skillIdByName = new Map<string, string>();
for (const s of Object.values(SKILL_REGISTRY) as unknown as Array<Record<string, unknown>>) {
  const n = String((s as { name?: string }).name ?? '');
  const id = String((s as { id?: string }).id ?? '');
  if (n && id) skillIdByName.set(n, id);
}

/** 同名多版本 → 优先挑「主战法出现在这套战法列表里」的那个五星版本（消歧最可靠） */
const fiveStarByName = new Map<string, Array<Record<string, unknown>>>();
for (const h of Object.values(HERO_RECORDS) as unknown as Array<Record<string, unknown>>) {
  if (!String(h.rarity ?? '').includes('5')) continue;
  const n = String(h.name ?? '');
  (fiveStarByName.get(n) ?? fiveStarByName.set(n, []).get(n)!).push(h);
}

const SLOTS_MAX = 2;

function resolveHero(name: string, allSkills: string[]): Record<string, unknown> | null {
  const cands = fiveStarByName.get(name);
  if (!cands || !cands.length) return null;
  if (cands.length === 1) return cands[0];
  const byMain = cands.find((h) => allSkills.includes(String(h.mainSkillName ?? '')));
  return byMain ?? cands[0];
}

/** 剔掉自带主战法，取前 SLOTS_MAX 本 */
function slotSkills(raw: string[], mainSkillName: string): string[] {
  const cleaned = raw.filter((n) => n && n !== mainSkillName);
  return cleaned.slice(0, SLOTS_MAX);
}

// ── candidates ──
const cand = JSON.parse(readFileSync('web/data/guides/lineup_candidates.json', 'utf8')) as {
  teams: Array<{ heroes: string[]; best?: { skills?: Slots } }>;
};

type Out = { id: string; note: string; heroes: string[]; slots: string[][] };
const out: Out[] = [];
const seen = new Set<string>();
let dropNoSkill = 0;
let dropHero = 0;
let dropSkillName = 0;

for (const [i, t] of cand.teams.entries()) {
  const sk = t.best?.skills;
  if (!sk || sk.length !== 3 || sk.some((x) => !x.length)) {
    dropNoSkill += 1;
    continue;
  }
  const all = sk.flat();
  const recs = t.heroes.map((n) => resolveHero(n, all));
  if (recs.some((r) => !r)) {
    dropHero += 1;
    continue;
  }
  const slots = recs.map((r, k) => slotSkills(sk[k], String(r!.mainSkillName ?? '')));
  // 每格至少 1 本、且全部能在库里解析
  if (slots.some((s) => !s.length || s.some((n) => !skillIdByName.has(n)))) {
    dropSkillName += 1;
    continue;
  }
  const heroIds = recs.map((r) => String(r!.id));
  const key = heroIds.join('|') + '::' + slots.map((s) => s.join('+')).join('|');
  if (seen.has(key)) continue;
  seen.add(key);
  out.push({
    id: `guide-${i}-${heroIds.join('-')}`,
    note: `${t.heroes.join('·')}｜${slots.map((s) => s.join('+')).join(' / ')}`,
    heroes: heroIds,
    slots,
  });
}

console.log(`候选 ${cand.teams.length} 支`);
console.log(`  剔除：三格战法不全 ${dropNoSkill}｜找不到五星将 ${dropHero}｜战法名解析失败 ${dropSkillName}`);
console.log(`  → 可用 ${out.length} 支（去重后）`);

// 覆盖度体检：有多少支带硬控（战必/反计/浑水）
const HARD = ['战必断金', '反计之策', '浑水摸鱼'];
const withHard = out.filter((t) => t.slots.flat().some((n) => HARD.includes(n)));
console.log(`  其中带硬控（战必/反计/浑水）: ${withHard.length} 支（${((withHard.length / out.length) * 100).toFixed(0)}%）`);

writeFileSync(
  'web/data/opponent_pool_ext.json',
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      source: 'web/data/guides/lineup_candidates.json',
      count: out.length,
      note: '攻略语料抽出的对手队：三格战法齐全、三将五星、战法名全部可解析。每格截前 2 本。',
      entries: out,
    },
    null,
    1,
  ),
  'utf8',
);
console.log('已写 web/data/opponent_pool_ext.json');
