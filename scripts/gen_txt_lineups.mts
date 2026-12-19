/**
 * `_scan/teams_txt.json`（按攻略**正文**读出来的队伍）→ `scripts/advisor/lineups_txt.ts`
 *
 * 与 `gen_img_lineups.mts` 的区别：
 *   · 数据来自文字攻略，不是游戏内「部队阵容」弹窗
 *   · 因此可能带 points（加点）/ troop（兵种）/ chenshou（陈寿），配图那批没有 troop
 *
 * 口径（与读图一致，不放松）：
 *   · skills 只写攻略写明的**携带战法**，主战法不进 lineups
 *   · 战法名落不到 `SKILL_REGISTRY` 的 → 整队跳过并报出来，不猜
 *   · 宝物必须在 114 件里，词条必须在该宝物 affixPool 里，否则只留宝物
 *   · 特性必须在通用特性表里
 *
 * 跑法：npx tsx scripts/gen_txt_lineups.mts
 */
import { readFileSync, writeFileSync } from 'node:fs';

import { SKILL_REGISTRY } from '../src/data/skills';
import { AFFIXES, TREASURES } from '../src/data/treasures';
import { HEROES } from '../web/heroes';

const SRC = '_scan/teams_txt.json';
const OUT = 'scripts/advisor/lineups_txt.ts';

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

interface RawSlot {
  pos: string;
  hero: string;
  heroIds?: string[];
  /** 元素为 string = 一格一候选；string[] = 同格平替（如「空城/战必断金」） */
  skills: Array<string | string[]>;
  points?: string;
  troop?: string;
  traits?: string[];
  treasure?: { name: string; affix?: string };
  /** 陈寿典籍（攻略原文） */
  chenshou?: string;
  /** 只换将的下替（原文「赵云/甘宁」二选一） */
  fallbacks?: Array<{ name: string; heroIds?: string[] }>;
}
interface RawTeam {
  key: string;
  url: string;
  source: string;
  name: string;
  system: string;
  slots: RawSlot[];
  notes?: string[];
}

const raw = JSON.parse(readFileSync(SRC, 'utf8')) as { teams: RawTeam[] };
const POS = ['大营', '中军', '前锋'] as const;

/** 已有配方的「三将 + 逐格战法」指纹；自动生成的两批自己不算 */
const existing = new Set<string>();
{
  const built = JSON.parse(readFileSync('web/data/teams/recipes.json', 'utf8')) as {
    recipes: Array<{ id: string; slots: Array<{ hero?: { ids?: string[] }; skills?: Array<{ ids?: string[] }> }> }>;
  };
  for (const r of built.recipes) {
    if (r.id.startsWith('r_img_') || r.id.startsWith('r_txt_')) continue;
    const key = r.slots
      .map((s) => `${(s.hero?.ids ?? []).slice().sort().join('|')}#${(s.skills ?? []).map((k) => (k.ids ?? [])[0]).join('+')}`)
      .join('||');
    existing.add(key);
  }
}

const q = (s: string): string => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

const lines: string[] = [];
const skipped: string[] = [];

for (const t of raw.teams) {
  if (t.slots.length !== 3) {
    skipped.push(`${t.key}：槽位不是 3 个`);
    continue;
  }
  const ordered = POS.map((p) => t.slots.find((s) => s.pos === p));
  if (ordered.some((s) => !s)) {
    skipped.push(`${t.key}：站位缺 ${POS.filter((p) => !t.slots.some((s) => s.pos === p)).join('/')}`);
    continue;
  }
  const built: string[] = [];
  const sig: string[] = [];
  let bad = false;

  for (const s of ordered as RawSlot[]) {
    const ids = s.heroIds?.length ? s.heroIds : (idsByName.get(s.hero) ?? []);
    if (!ids.length) {
      skipped.push(`${t.key}：武将「${s.hero}」不在库内`);
      bad = true;
      break;
    }
    // skills 支持「格内平替」：元素可为 string（单格）或 string[]（同格多候选）。
    // 例：['空城', '战必断金', '迷阵'] 是三本并列；[['空城', '战必断金'], ['迷阵']] 才是二格、第一格二选一。
    const groups: string[][] = s.skills.map((x) => (Array.isArray(x) ? x : [x]));
    const skillGroups = groups
      .map((g) => g.map((n) => skillIdByName.get(n.trim())).filter(Boolean) as string[])
      .filter((g) => g.length);
    // skills 为空 = 攻略没给该将的战法 → 交给 L2 兜底（LineupSlot 口径允许）
    if (skillGroups.length < 2 && s.skills.length > 0) {
      const miss = groups.flat().filter((n) => !skillIdByName.has(n.trim()));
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
    const troopStr = s.troop ? `, troop: '${q(s.troop)}'` : '';
    const pointStr = s.points ? `, points: '${q(s.points)}'` : '';
    const chenshouStr = s.chenshou ? `, chenshou: '${q(s.chenshou)}'` : '';

    sig.push(
      `${ids.slice().sort().join('|')}#${skillGroups.slice(0, 2).map((g) => g[0]).join('+')}`,
    );
    const fbStr = s.fallbacks?.length
      ? `, fallbacks: [${s.fallbacks
          .map(
            (f) =>
              `{ name: '${q(f.name)}', heroIds: [${(f.heroIds ?? idsByName.get(f.name) ?? [])
                .map((i) => `'${i}'`)
                .join(', ')}] }`,
          )
          .join(', ')}]`
      : '';
    built.push(
      `      { name: '${q(s.hero)}', heroIds: [${ids.map((i) => `'${i}'`).join(', ')}], skills: [${skillGroups
        .slice(0, 2)
        .map((g) => `[${g.map((i) => `'${i}'`).join(', ')}]`)
        .join(', ')}]${pointStr}${troopStr}${traitStr}${chenshouStr}${fbStr}${treasure} },`,
    );
  }
  if (bad) continue;

  if (existing.has(sig.join('||'))) {
    skipped.push(`${t.key}：与库内某条配方「三将+战法」完全一致，不重复建`);
    continue;
  }

  // source 只能是「《标题》」——build_recipes 按 '/' 切分出处
  const srcTitle = /《([^》]+)》/.exec(t.source)?.[1]?.trim() ?? t.source.replace(/\//g, '');
  const notes = [...(t.notes ?? []), '按攻略正文录入（无阵容弹窗），2026-12', `原文：${t.url}`];
  lines.push(
    `  {\n    id: '${t.key.startsWith('txt_') ? t.key : `txt_${t.key}`}',\n    name: '${q(t.name)}',\n    system: '${q(t.system)}',\n` +
      `    source: '《${q(srcTitle)}》',\n    slots: [\n${built.join('\n')}\n    ],\n` +
      `    notes: [\n${notes.map((n) => `      '${q(n)}',`).join('\n')}\n    ],\n  },`,
  );
}

const header = `/**
 * ⚠️ 自动生成，别手改 —— \`npx tsx scripts/gen_txt_lineups.mts\`
 *
 * 来源：\`_scan/teams_txt.json\`，即**按攻略正文读出来的队伍**。
 * 这批攻略的配图里没有「部队阵容」弹窗（多是战报/立绘/表格），
 * 但正文用文字写了完整配置，所以可能带 points / troop / 陈寿，比配图那批更全。
 */
import type { OfficialLineup } from './lineups';

export const TXT_LINEUPS: OfficialLineup[] = [
${lines.join('\n')}
];
`;
writeFileSync(OUT, header, 'utf8');
console.log(`生成 ${OUT}：${lines.length} 支`);
if (skipped.length) {
  console.log(`跳过 ${skipped.length} 支：`);
  for (const s of skipped) console.log('  · ' + s);
}
