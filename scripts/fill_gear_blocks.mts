/**
 * 分块式养成配置抽取（补齐 fill_gear 认不出的写法）
 * ---------------------------------------------------------------------------
 * 2026-12-03 精修：语料里大量配置是这种分块排版——
 *
 *   大营·鬼吕（弓吕布）
 *   战法：击势/愈战愈勇 + 一骑当千/人中吕布
 *   兵种：轻弓兵（地利+齐射）
 *   属性：全攻
 *   宝物：英勇彤素
 *   中军·甄洛 …
 *
 * fill_gear 的「站位行/子句」锚点认不出「大营·鬼吕」这种（还有个问题是武将别名：鬼吕=吕布）。
 * 这里单独解析：位置行 + 紧随其后的 兵种/属性(加点)/宝物/陈寿 行，按**位置**落到槽位，
 * 且必须位置-武将能对上（大营=槽0、中军=槽1、前锋=槽2），对不上整块丢弃（不猜）。
 *
 * 输出：scripts/advisor/gear_blocks.ts（build 时与 gear_auto 合并，只补空字段）
 */
import { readFileSync, writeFileSync } from 'node:fs';

import { HEROES } from '../web/heroes';
import { AFFIXES, TREASURES } from '../src/data/treasures';
import { OFFICIAL_LINEUPS } from './advisor/lineups';

const OUT = 'scripts/advisor/gear_blocks.ts';

const TEXT = new Map<string, string>();
for (const f of ['web/data/guides/articles.json', 'web/data/guides/ds_articles.json', 'web/data/guides/zhihu_articles.json']) {
  try {
    const j = JSON.parse(readFileSync(f, 'utf8'));
    for (const a of Object.values(j.articles ?? {}) as Array<{ url?: string; text?: string }>) {
      if (a?.url) TEXT.set(a.url, String(a.text ?? ''));
    }
    for (const a of (j.items ?? []) as Array<{ url?: string; text?: string }>) {
      if (a?.url) TEXT.set(a.url, String(a.text ?? ''));
    }
  } catch { /* skip */ }
}

const HERO_NAMES = (HEROES as Array<{ name: string }>).map((h) => h.name).sort((a, b) => b.length - a.length);
/** 攻略常用别名 → 库内名（只收语料里反复出现的叫法） */
const ALIAS: Record<string, string> = {
  鬼吕: '吕布', 弓吕布: '吕布', 群吕布: '吕布', 汉吕布: '吕布', 大狗: '荀彧', 二狗: '荀彧',
  弓诸葛: '诸葛亮', 步诸葛: '诸葛亮', 汉董: '董卓', 汉董卓: '董卓', 群董: '董卓',
  关妹: '关银屏', 群貂蝉: '貂蝉', 汉貂蝉: '貂蝉', 群贾诩: '贾诩', 魏贾诩: '贾诩',
};

function normHero(raw: string): string {
  const s = raw.replace(/[（(].*?[）)]/g, '').replace(/[\s·]/g, '').replace(/^(大营|中军|前锋)[:：]?/, '');
  if (ALIAS[s]) return ALIAS[s]!;
  if (HERO_NAMES.includes(s)) return s;
  const stripped = s.replace(/^(群|汉|魏|蜀|吴|SP|XP|五星|四星|弓|骑|步)/, '');
  return ALIAS[stripped] ?? (HERO_NAMES.includes(stripped) ? stripped : '');
}

const POS_ORDER = ['大营', '中军', '前锋'];
const TRAITS = ['守备', '勇毅', '疾行', '精策', '雄略', '强攻', '固阵', '难测', '扰后', '地利', '迂回', '齐射', '严守', '利刃', '近战', '远攻', '整肃', '蓄力', '坚忍', '敏锐', '灵巧', '破阵', '精准', '静心', '机变', '巧计', '锐锋', '重甲', '轻装', '强弩', '疾攻'];

interface Block {
  pos: string;
  hero: string;
  troop?: string;
  traits?: string[];
  points?: string;
  treasure?: { name: string; affix?: string };
  chenshou?: string;
}

function parseText(text: string): Block[] {
  const lines = text.split(/\n+/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const blocks: Block[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const m = /^(大营|中军|前锋)\s*[·:：.]?\s*([\u4e00-\u9fa5A-Za-z]{1,6})/.exec(lines[i]!);
    if (!m) continue;
    const pos = m[1]!;
    const hero = normHero(m[2]!);
    if (!hero) continue;
    const b: Block = { pos, hero };
    // 往后最多 8 行找 兵种/属性/宝物/陈寿
    for (let k = i + 1; k < Math.min(i + 9, lines.length); k += 1) {
      const l = lines[k]!;
      if (/^(大营|中军|前锋)\s*[·:：.]/.test(l)) break; // 下一格了
      const t = /^兵种[:：]?\s*([\u4e00-\u9fa5]{1,6})(?:[（(]([^）)]*)[）)])?/.exec(l);
      if (t && !b.troop) {
        b.troop = t[1];
        if (t[2]) {
          const tr = t[2].split(/[+、,，/]/).map((x) => x.trim()).filter((x) => TRAITS.includes(x));
          if (tr.length) b.traits = tr.slice(0, 2);
        }
      }
      const p = /^(?:属性|加点)[:：]?\s*([\u4e00-\u9fa5]{1,6})/.exec(l);
      if (p && !b.points) b.points = p[1]!.replace('略', '');
      const tr = /^宝物[:：]?\s*([\u4e00-\u9fa5]{2,8})/.exec(l);
      if (tr && !b.treasure) {
        const rawName = tr[1]!;
        // 「英勇彤素」= 词条+宝物名：按宝物表取后缀、词条表取前缀（都认不出就整串当名字）
        const tNames = (TREASURES as Array<{ name?: string }>).map((x) => String(x?.name ?? '')).filter(Boolean).sort((a, b) => b.length - a.length);
        const affixList = Object.keys(AFFIXES as Record<string, unknown>).filter(Boolean).sort((a, b) => b.length - a.length);
        const hit = tNames.find((n) => rawName.endsWith(n));
        if (hit) {
          const pre = rawName.slice(0, rawName.length - hit.length);
          const aff = affixList.find((a) => pre.includes(a)) ?? (pre || undefined);
          b.treasure = { name: hit, ...(aff ? { affix: aff } : {}) };
        } else {
          b.treasure = { name: rawName };
        }
      }
      const cs = /^陈寿[:：]?\s*([\u4e00-\u9fa5·]{2,8})/.exec(l);
      if (cs && !b.chenshou) b.chenshou = cs[1]!;
    }
    if (b.troop || b.points || b.treasure || b.traits?.length) blocks.push(b);
  }
  return blocks;
}

function textOf(source: string): string {
  const direct = /https?:\/\/[^\s）)]+/.exec(String(source ?? ''))?.[0];
  if (direct && TEXT.get(direct)) return TEXT.get(direct)!;
  // 按《标题》反查
  for (const m of String(source ?? '').matchAll(/《([^》]+)》/g)) {
    const title = m[1]!.trim();
    for (const [url, t] of TEXT) {
      if (!t) continue;
      if (t.includes(title)) return t;
    }
  }
  return '';
}

const out: Record<string, { troop?: string; traits?: string[]; points?: string; treasure?: { name: string; affix?: string }; chenshou?: string }> = {};
let filled = 0;
let conflicts = 0;

for (const l of OFFICIAL_LINEUPS) {
  const text = textOf(l.source);
  if (!text) continue;
  const blocks = parseText(text);
  if (!blocks.length) continue;
  l.slots.forEach((slot, i) => {
    const posName = POS_ORDER[i]!;
    const heroName = normHero(slot.name);
    // 位置对 + 武将对（同位置多个块时取第一个匹配的）
    const b = blocks.find((x) => x.pos === posName && (x.hero === heroName || heroName === ''));
    if (!b) return;
    if (b.hero !== heroName) { conflicts += 1; return; }
    const rec: { troop?: string; traits?: string[]; points?: string; treasure?: { name: string; affix?: string }; chenshou?: string } = {};
    if (b.troop) rec.troop = b.troop;
    if (b.traits?.length) rec.traits = b.traits;
    if (b.points) rec.points = b.points;
    if (b.treasure) rec.treasure = b.treasure;
    if (b.chenshou) rec.chenshou = b.chenshou;
    if (!Object.keys(rec).length) return;
    out[`${l.id}#${i}`] = rec;
    filled += 1;
  });
}

const header = `/**
 * ⚠️ 由 npm run teams:gear:blocks（scripts/fill_gear_blocks.mts）生成，别手改。
 * 分块式配置（大营·X / 兵种：Y / 属性：Z / 宝物：W）逐块抽取，只补空字段。
 */
`;
writeFileSync(OUT, `${header}import type { GearAuto } from './gear_auto';\n\nexport const GEAR_BLOCKS: Record<string, GearAuto> = ${JSON.stringify(out, null, 1)};\n`, 'utf8');
console.log(`分块抽取：填 ${filled} 格 / 位置对上但武将不符丢弃 ${conflicts} 处 → ${OUT}`);
