/**
 * 把《分兵恐慌二连击》这篇**灵帝阵容册**按原文拆成一支支队伍，生成
 * `scripts/advisor/lineups_auto.ts`（`npm run teams:auto`）。
 *
 * 为什么要有这个脚本：
 *   2026-11-30 用户贴了三段原文质问「这不是三队吗」——
 *   旧抽取只认「武将名紧跟战法串」，遇到这篇「大营/中军/前锋」换行排版，
 *   就把**下一支队的开头**当成了本队的战法，于是三支队被粘成一条「多套方案」。
 *
 * 规则（严格照原文，不猜）：
 *   · 一行一个槽位，「大营/中军/前锋」开头；连着出现三个 = 一支队
 *   · 紧贴武将名的那本【】是**自带战法**，丢掉；后面每本才是携带战法
 *   · 「A/B」是二选一，取第一个；「+」分隔战法位
 *   · 三将或六本里任何一样库内没有 → 整支不入（记进 skipped 列表）
 */
import { readFileSync, writeFileSync } from 'node:fs';

import { SKILL_REGISTRY } from '../src/data/skills';
import { HEROES } from '../web/heroes';
import { resolveLineup, type OfficialLineup } from './advisor/lineups';

const ART_URL = 'https://stzb.163.com/strategy/tj/2019/04/16/21004_808980.html';
const ART_URL2 = 'https://stzb.163.com/strategy/zxtj/2019/04/16/21004_808980.html';
const ART_TITLE = '分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？';
const OUT = 'scripts/advisor/lineups_auto.ts';

/* ---------- 索引 ---------- */
const SKILL_ID = new Map<string, string>();
for (const [k, v] of Object.entries(SKILL_REGISTRY as Record<string, { name?: string }>)) {
  const n = String(v?.name ?? '');
  if (n) SKILL_ID.set(n, k);
}
const HERO_ID = new Map<string, string>();
for (const h of HEROES as Array<{ id?: string; name?: string }>) {
  if (h?.name && h?.id) HERO_ID.set(String(h.name), String(h.id));
}

/** 原文写法 → 库内正名（同名不同前缀；都是同一张卡） */
const HERO_ALIAS: Record<string, string> = {
  群吕布: '吕布',
  群貂蝉: '貂蝉',
  群贾诩: '贾诩',
  汉貂蝉: '貂蝉',
  汉董卓: '董卓',
  弓诸葛亮: '诸葛亮',
  五星庞统: '庞统',
  魏贾诩: '贾诩',
  '五星郭嘉': '郭嘉',
};

const SKILL_ALIAS: Record<string, string> = {
  草木皆兵: '利兵谋胜',
  大火: '焰焚箕轸',
  大水: '水淹七军',
  垒石迎击: '垒实迎击',
};

/** 库内没有的战法（已下架 / 未建模）→ 整支不入 */
const SKILL_DEAD = new Set(['六守精兵']);

const normHero = (raw: string): string => {
  const s = raw.replace(/[（(].*?[）)]/g, '').replace(/\s/g, '').trim();
  if (HERO_ALIAS[s]) return HERO_ALIAS[s]!;
  if (HERO_ID.has(s)) return s;
  const stripped = s.replace(/^(群|汉|魏|蜀|吴|SP|XP|五星|四星|三星|弓)/, '');
  return HERO_ID.has(stripped) ? stripped : s;
};
const normSkill = (raw: string): string => SKILL_ALIAS[raw] ?? raw;

/* ---------- 原文 ---------- */
function loadText(): string {
  for (const f of ['web/data/guides/articles.json']) {
    const j = JSON.parse(readFileSync(f, 'utf8'));
    for (const u of [ART_URL, ART_URL2]) {
      const a = j.articles?.[u];
      if (a?.text) return String(a.text);
    }
  }
  throw new Error('原文没找到，先跑 kb:build');
}

const SLOT_LINE = /^(大营|中军|前锋)[\s　]*[:：]?[\s　]*(.{2,90})$/;

function parseSlot(line: string): { pos: string; hero: string; skills: string[] } | null {
  const m = SLOT_LINE.exec(line.replace(/^[\s　]+/, '').trim());
  if (!m) return null;
  const pos = m[1]!;
  let rest = m[2]!;

  const colon = Math.max(rest.indexOf('：'), rest.indexOf(':'));
  const bracket = rest.indexOf('【');
  let heroRaw: string;
  let tail: string;
  let firstIsOwn = false;
  if (colon >= 0 && (bracket < 0 || colon < bracket)) {
    heroRaw = rest.slice(0, colon);
    tail = rest.slice(colon + 1);
  } else if (bracket >= 0) {
    heroRaw = rest.slice(0, bracket);
    tail = rest.slice(bracket);
    firstIsOwn = true;
  } else return null;

  const hero = normHero(heroRaw.trim().replace(/[/／].*$/, ''));
  if (!hero) return null;

  if (firstIsOwn) {
    const i = tail.indexOf('】');
    if (i < 0) return null;
    tail = tail.slice(i + 1);
  }
  if (!tail.includes('【')) return null;

  const skills: string[] = [];
  for (const g of tail.split(/[+＋]/)) {
    const one = /【([^】]+)】/.exec(g);
    if (!one) continue;
    const name = normSkill(one[1]!.trim());
    if (!skills.includes(name)) skills.push(name);
    if (skills.length === 2) break;
  }
  if (skills.length < 2) return null; // 只给一格的不要（会变成「不齐」）
  return { pos, hero, skills };
}

/* ---------- 扫描 ---------- */
interface Raw {
  heroes: string[];
  skills: string[][];
}
const teams: Raw[] = [];
const skipped: string[] = [];
{
  let cur: Array<{ pos: string; hero: string; skills: string[] }> = [];
  for (const line of loadText().split(/\n/)) {
    const s = parseSlot(line);
    if (!s) continue;
    if (s.pos === '大营') cur = [s];
    else if (s.pos === '中军' && cur.length === 1) cur.push(s);
    else if (s.pos === '前锋' && cur.length === 2) {
      cur.push(s);
      const heroes = cur.map((c) => c.hero);
      const skills = cur.map((c) => c.skills);
      const missHero = heroes.filter((h) => !HERO_ID.has(h));
      const missSkill = skills.flat().filter((x) => !SKILL_ID.has(x) || SKILL_DEAD.has(x));
      const label = heroes.join('/') + ' · ' + skills.map((r) => r.join('+')).join(' · ');
      if (missHero.length) skipped.push(`${label}　← 库内没武将：${missHero.join('、')}`);
      else if (missSkill.length) skipped.push(`${label}　← 库内没战法：${missSkill.join('、')}`);
      else if (!teams.some((t) => t.heroes.join() === heroes.join() && t.skills.flat().join() === skills.flat().join())) {
        teams.push({ heroes, skills });
      }
      cur = [];
    } else {
      cur = s.pos === '大营' ? [s] : [];
    }
  }
}

/* ---------- 过一遍库内校验（武将 / 可学战法 / ≤10C） ---------- */
const buildOne = (t: Raw, i: number): OfficialLineup => {
  const id = `auto_lingdi_${String(i + 1).padStart(2, '0')}`;
  const note = t.heroes.map((h, k) => `${['大营', '中军', '前锋'][k]}${h}【${t.skills[k]!.join('】【')}】`).join(' / ');
  return {
    id,
    name: `${t.heroes.join('·')}（灵帝阵容${i + 1}）`,
    system: '攻略抽取',
    source: `《${ART_TITLE}》（网易官网）`,
    slots: t.heroes.map((h, k) => ({
      name: h,
      heroIds: [HERO_ID.get(h)!],
      skills: t.skills[k]!.map((x) => [SKILL_ID.get(x)!]),
    })) as OfficialLineup['slots'],
    notes: [`原文逐格：${note}`],
  };
};

const valid: Raw[] = [];
for (const [i, t] of teams.entries()) {
  const probe = buildOne(t, i);
  if (resolveLineup(probe)) valid.push(t);
  else skipped.push(`${t.heroes.join('/')} · ${t.skills.map((r) => r.join('+')).join(' · ')}　← 库内校验不过（战法不可学 / 超 10C）`);
}

/* ---------- 生成 TS ---------- */
const q = (s: string): string => `'${s.replace(/'/g, "\\'")}'`;

const body = valid
  .map((t, i) => {
    const id = `auto_lingdi_${String(i + 1).padStart(2, '0')}`;
    const slotTs = t.heroes
      .map(
        (h, k) =>
          // 每个战法一个槽位行：「[[a],[b]]」= 两格；写成「[[a,b]]」会被当候选池，整队因不齐被剔
          `      { name: ${q(h)}, heroIds: [${q(HERO_ID.get(h)!)}], skills: [${t.skills[k]!
            .map((s) => `[${q(SKILL_ID.get(s)!)}]`)
            .join(', ')}] },`,
      )
      .join('\n');
    const note = t.heroes.map((h, k) => `${['大营', '中军', '前锋'][k]}${h}【${t.skills[k]!.join('】【')}】`).join(' / ');
    return `  {
    id: ${q(id)},
    name: ${q(`${t.heroes.join('·')}（灵帝阵容${i + 1}）`)},
    system: '攻略抽取',
    source: ${q(`《${ART_TITLE}》（网易官网）`)},
    slots: [
${slotTs}
    ],
    notes: [${q(`原文逐格：${note}`)}],
  },`;
  })
  .join('\n');

const file = `/**
 * ⚠️ 自动生成，别手改 —— 改 \`scripts/gen_lineups_auto.mts\` 后重跑 \`npm run teams:auto\`
 *
 * 来源：《${ART_TITLE}》——该篇是**灵帝全赛季阵容册**，
 * 原文按「大营/中军/前锋」逐格列出，共 ${valid.length} 支通过库内校验（武将/可学战法/≤10C）。
 * 生成时间略，由脚本按原文重新扫描得出。
 */
import type { OfficialLineup } from './lineups';

export const AUTO_LINEUPS: OfficialLineup[] = [
${body}
];
`;
writeFileSync(OUT, file, 'utf8');

console.log(`生成 ${valid.length} 支 → ${OUT}`);
if (skipped.length) {
  console.log(`跳过 ${skipped.length} 支：`);
  for (const s of skipped) console.log('  · ' + s);
}
