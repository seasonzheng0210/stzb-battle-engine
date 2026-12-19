/**
 * `_scan/teams_img.json`（按攻略配图读出来的队伍）→ `scripts/advisor/lineups_img.ts`
 *
 * 口径：
 *   · skills 只写**学习的两个战法**，弹窗第一格是自带主战法，不进 lineups
 *   · 战法名必须先落到 `SKILL_REGISTRY` 的 id；落不到的**整队跳过**并报出来，不猜
 *   · 宝物名必须在 114 件里；词条必须在该宝物的 affixPool 里，否则只留宝物
 *   · 特性必须在通用特性表里（弹窗只有特性、没有兵种，所以不写 troop）
 *
 * 跑法：npx tsx scripts/gen_img_lineups.mts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { HEROES } from '../web/heroes';
import { SKILL_REGISTRY } from '../src/data/skills';
import { TREASURES, AFFIXES } from '../src/data/treasures';

const SRC = '_scan/teams_img.json';
const OUT = 'scripts/advisor/lineups_img.ts';

const TRAITS = new Set([
  '守备', '利刃', '列阵', '勇毅', '文韬',
  '地利', '齐射', '直射', '散射', '迂回',
  '出奇', '疾行', '难测', '扰后', '挫锐',
  '固阵', '近战', '射马', '伪装', '乱阵', '侧击',
]);

const skillIdByName = new Map<string, string>();
for (const [id, v] of Object.entries(SKILL_REGISTRY as Record<string, { name?: string }>)) {
  const nm = String(v?.name ?? '').trim();
  if (nm && !skillIdByName.has(nm)) skillIdByName.set(nm, id);
}

const treasureByName = new Map(TREASURES.map((t) => [t.name.trim(), t]));

/** 同名武将 → 所有 id（五星在前） */
const idsByName = new Map<string, string[]>();
for (const h of [...HEROES].sort((a, b) => (b.rarity === '5星' ? 1 : 0) - (a.rarity === '5星' ? 1 : 0))) {
  const arr = idsByName.get(h.name) ?? [];
  arr.push(h.id);
  idsByName.set(h.name, arr);
}

/**
 * ★ 同名多版本武将锁版（2026-12-05「强制阵营兵种对齐」口径，与 gen_lineups_corpus.mts 同构）。
 *   ① 原文战法文本含某版本主战法名（铁证锚点，运行时自动构建）
 *   ② 原文补录兵种过滤，唯一命中即锁
 *   ③ DEFAULT_VERSION 惯例（2026 主流，与语料层/手写层一致）
 *   ④ 兜底 ids[0]
 */
const VERSION_ANCHOR = new Map<string, string>();
for (const [nm, ids] of idsByName) {
  if (ids.length < 2) continue;
  for (const id of ids) {
    const h = HEROES.find((x) => x.id === id);
    const mn = String((h as Record<string, unknown>)?.mainSkillName ?? '').trim();
    if (mn) VERSION_ANCHOR.set(mn, id);
  }
}
const DEFAULT_VERSION: Record<string, string> = {
  吕布: 'h479', 貂蝉: 'h337', 诸葛亮: 'h496', 荀彧: 'h794', 刘备: 'h16',
  董卓: 'h480', 司马懿: 'h807', 袁绍: 'h670', 曹操: 'h23', 关羽: 'h451', 孙坚: 'h33',
};
const TROOP_CN: Record<string, string> = { 步: 'infantry', 骑: 'cavalry', 弓: 'archer', 步兵: 'infantry', 骑兵: 'cavalry', 弓兵: 'archer' };
const heroTroopOf = new Map<string, string>(HEROES.map((h) => [h.id, String((h as Record<string, unknown>).troopType ?? '')]));
const pickVersion = (hero: string, ids: string[], s: { skills: string[]; troop?: string }): string => {
  if (ids.length === 1) return ids[0]!;
  for (const raw of s.skills) {
    const id = VERSION_ANCHOR.get(raw.trim());
    if (id && ids.includes(id)) return id;
  }
  const tc = s.troop ? TROOP_CN[s.troop] : undefined;
  if (tc) {
    const hits = ids.filter((id) => heroTroopOf.get(id) === tc);
    if (hits.length === 1) return hits[0]!;
  }
  const dflt = DEFAULT_VERSION[hero];
  if (dflt && ids.includes(dflt)) return dflt;
  return ids[0]!;
};

interface RawSlot {
  pos: string;
  hero: string;
  /** 同名多版本时，显式指定用哪个 id（不写就按五星优先取第一个） */
  heroIds?: string[];
  skills: string[];
  treasure?: { name: string; affix?: string };
  traits?: string[];
  /** 加点口径（攻略正文补录） */
  points?: string;
  /** 兵种（攻略正文补录，弹窗里没有） */
  troop?: string;
  /** 陈寿典籍（攻略正文补录） */
  chenshou?: string;
}
interface RawTeam {
  key: string;
  url: string;
  source: string;
  name: string;
  system: string;
  slots: RawSlot[];
  /** 额外备注（如正文补录的字段来源） */
  fieldNotes?: string[];
}

const raw = JSON.parse(readFileSync(SRC, 'utf8')) as { teams: RawTeam[] };
const POS = ['大营', '中军', '前锋'] as const;

/** 库里已有的「三将 + 逐格战法」指纹，完全一样就不重复建 */
const existing = new Set<string>();
{
  const built = JSON.parse(readFileSync('web/data/teams/recipes.json', 'utf8')) as {
    recipes: Array<{ id: string; slots: Array<{ hero?: { ids?: string[] }; skills?: Array<{ ids?: string[] }> }> }>;
  };
  for (const r of built.recipes) {
    // 自己生成的那些不算（否则第二次跑会把自己全判成重复）
    if (r.id.startsWith('r_img_')) continue;
    const key = r.slots
      .map((s) => `${(s.hero?.ids ?? []).slice().sort().join('|')}#${(s.skills ?? []).map((k) => (k.ids ?? [])[0]).join('+')}`)
      .join('||');
    existing.add(key);
  }
}

const lines: string[] = [];
const skipped: string[] = [];

for (const t of raw.teams) {
  if (t.slots.length !== 3) {
    skipped.push(`${t.key}：槽位不是 3 个`);
    continue;
  }
  const slots = POS.map((p) => t.slots.find((s) => s.pos === p));
  if (slots.some((s) => !s)) {
    skipped.push(`${t.key}：站位缺 ${POS.filter((p) => !t.slots.some((s) => s.pos === p)).join('/')}`);
    continue;
  }
  const built: string[] = [];
  const sig: string[] = [];
  let bad = false;
  for (const s of slots as RawSlot[]) {
    const locked = pickVersion(s.hero, s.heroIds?.length ? s.heroIds : (idsByName.get(s.hero) ?? []), s);
    const ids = [locked];
    if (!ids.length) {
      skipped.push(`${t.key}：武将「${s.hero}」不在库内`);
      bad = true;
      break;
    }
    const skillIds = s.skills.map((n) => skillIdByName.get(n.trim())).filter(Boolean) as string[];
    if (skillIds.length < 2) {
      const miss = s.skills.filter((n) => !skillIdByName.has(n.trim()));
      skipped.push(`${t.key}：${s.hero} 战法认不出 ${miss.join('/')}`);
      bad = true;
      break;
    }
    let treasure = '';
    if (s.treasure?.name) {
      const tr = treasureByName.get(s.treasure.name.trim());
      if (!tr) {
        skipped.push(`${t.key}：宝物「${s.treasure.name}」不在库内`);
        bad = true;
        break;
      }
      const affix = s.treasure.affix && tr.affixPool.includes(s.treasure.affix) && AFFIXES[s.treasure.affix] ? s.treasure.affix : '';
      treasure = `, treasure: { name: '${tr.name}'${affix ? `, affix: '${affix}'` : ''} }`;
    }
    const traits = (s.traits ?? []).filter((x) => TRAITS.has(x));
    const traitStr = traits.length ? `, traits: [${traits.map((x) => `'${x}'`).join(', ')}]` : '';
    const troopStr = s.troop ? `, troop: '${s.troop.replace(/'/g, "\\'")}'` : '';
    const pointStr = s.points ? `, points: '${s.points.replace(/'/g, "\\'")}'` : '';
    const chenshouStr = s.chenshou ? `, chenshou: '${s.chenshou.replace(/'/g, "\\'")}'` : '';
    sig.push(`${ids.slice().sort().join('|')}#${skillIds.slice(0, 2).join('+')}`);
    built.push(
      `      { name: '${s.hero}', heroIds: [${ids.map((i) => `'${i}'`).join(', ')}], skills: [${skillIds
        .slice(0, 2)
        .map((i) => `['${i}']`)
        .join(', ')}]${pointStr}${troopStr}${traitStr}${chenshouStr}${treasure} },`,
    );
  }
  if (bad) continue;
  if (existing.has(sig.join('||'))) {
    skipped.push(`${t.key}：与库内某条配方「三将+战法」完全一致，不重复建`);
    continue;
  }
  // source 只能是「《标题》」——build_recipes 按 '/' 切分出处，URL 里的斜杠会被切成垃圾标题
  const srcTitle = /《([^》]+)》/.exec(t.source)?.[1]?.trim() ?? t.source.replace(/\//g, '');
  const extraNotes = (t.fieldNotes ?? []).map((n) => n.replace(/'/g, "\\'"));
  lines.push(
    `  {\n    id: 'img_${t.key}',\n    name: '${t.name}',\n    system: '${t.system}',\n` +
      `    source: '《${srcTitle}》',\n    slots: [\n${built.join('\n')}\n    ],\n` +
      `    notes: [\n      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',\n${extraNotes.map((n) => `      '${n}',\n`).join('')}      '原文：${t.url}',\n    ],\n  },`,
  );
}

const header = `/**
 * ⚠️ 自动生成，别手改 —— \`npx tsx scripts/gen_img_lineups.mts\`
 *
 * 来源：\`_scan/teams_img.json\`，即**按攻略配图读出来的队伍**
 * （游戏内「部队阵容」弹窗：三将 + 三个战法 + 宝物/词条 + 两个特性）。
 * 弹窗里没有兵种，所以这些队伍只有 traits / treasure，没有 troop。
 */
import type { OfficialLineup } from './lineups';

export const IMG_LINEUPS: OfficialLineup[] = [
${lines.join('\n')}
];
`;
writeFileSync(OUT, header, 'utf8');
console.log(`生成 ${OUT}：${lines.length} 支`);
if (skipped.length) {
  console.log(`跳过 ${skipped.length} 支：`);
  for (const s of skipped) console.log('  · ' + s);
}
