/**
 * nearby 宝物定向抽取 —— 2026-12-04 补宝物缺口第 2 通道
 * ---------------------------------------------------------------------------
 * 背景：gen_gear_gap 标了 45 格「nearby」（原文同武将 ±200 字内出现宝物关键词），
 * 但 ±200 窗经常抓到【别的武将/别的队伍】的宝物（实测：马腾的窗里是文鸯的元戎），
 * 直接按窗抽 = 编。本脚本改用严格口径：
 *
 *   1. 原文按 \n 。 ； 分段；
 *   2. 段内恰好出现该 lineup 的 1 个武将名 + 恰好 1 个宝物库名（108 件白名单）→ 收；
 *   3. 段内 ≥2 武将 + ≥2 宝物名 + 有「宝物」关键词 → 按「武将名 → 下一个宝物名」就近配对，
 *      每个武将的跨度里恰好 1 个宝物名才收（处理「宝物：张三——X；李四——Y」式列表）；
 *   4. 词条：宝物名前 ≤4 字内的 AFFIXES 白名单词（如「惑言博浪」→ 惑言+博浪）；
 *   5. 只产出 treasure 字段，且 lineup 原宝物为空才登记（GEAR_NEARBY 优先级在
 *      GEAR_AUTO/GEAR_BLOCKS 之下，不会覆盖任何已有层）。
 *
 * 输出：scripts/advisor/gear_nearby.ts（数据文件，无依赖，避免循环引用）
 * 用法：npx tsx scripts/fill_treasure_nearby.mts
 */
import { readFileSync, writeFileSync } from 'node:fs';

import { OFFICIAL_LINEUPS } from './advisor/lineups';
import { GEAR_AUTO } from './advisor/gear_auto';
import { GEAR_BLOCKS } from './advisor/gear_blocks';
import { GEAR_VLM } from './advisor/gear_vlm';
import { AFFIXES, TREASURES } from '../src/data/treasures';

const TEXT = new Map<string, string>();
for (const f of ['web/data/guides/articles.json', 'web/data/guides/ds_articles.json']) {
  try {
    const j = JSON.parse(readFileSync(f, 'utf8')) as { articles?: Record<string, { url?: string; text?: string }> };
    for (const a of Object.values(j.articles ?? {})) if (a?.url) TEXT.set(a.url, String(a.text ?? ''));
  } catch {
    /* skip */
  }
}

/* 宝物名（长名优先防子串误配，如「两仪刀」vs「两刃匕首」无包含关系，但保险起见） */
const treasureNames = [...new Set((TREASURES as unknown as Array<{ name: string }>).map((t) => t.name))]
  .filter((n) => n && n.length >= 2)
  .sort((a, b) => b.length - a.length);
const affixNames = Object.keys(AFFIXES as Record<string, unknown>).sort((a, b) => b.length - a.length);

function findTreasures(seg: string): Array<{ name: string; at: number; affix?: string }> {
  const hits: Array<{ name: string; at: number; affix?: string }> = [];
  const taken = new Array<boolean>(seg.length).fill(false);
  for (const name of treasureNames) {
    let from = 0;
    for (;;) {
      const at = seg.indexOf(name, from);
      if (at < 0) break;
      from = at + name.length;
      if (taken.slice(at, at + name.length).some(Boolean)) continue;
      for (let k = at; k < at + name.length; k++) taken[k] = true;
      // 词条：宝物名前/后 ≤4 字内的 AFFIXES 词（「惑言博浪」→惑言、「钜黍骁锐」→骁锐）
      const pre = seg.slice(Math.max(0, at - 4), at);
      const post = seg.slice(at + name.length, at + name.length + 4);
      const aff = affixNames.find((a) => pre.endsWith(a)) ?? affixNames.find((a) => post.startsWith(a));
      hits.push({ name, at, ...(aff ? { affix: aff } : {}) });
      break; // 每个宝物名每段只记第一次
    }
  }
  return hits.sort((a, b) => a.at - b.at);
}

function textOf(source: string): string {
  const direct = /https?:\/\/[^\s）)]+/.exec(String(source ?? ''))?.[0];
  if (direct && TEXT.get(direct)) return TEXT.get(direct)!;
  for (const m of String(source ?? '').matchAll(/《([^》]+)》/g)) {
    const title = m[1]!.trim();
    for (const [url, t] of TEXT) {
      if (!t) continue;
      if (t.includes(title)) return t;
    }
  }
  return '';
}

/**
 * 备选/替换语境词：段落里出现这些词 → 整段跳过。
 * 实测坑：「替换方案（没有曹纯）：撸铁队…彤素」把曹彰的彤素算到曹纯头上；
 *        「如果没有势无破规避，典韦一个空城或大将」把典韦备选算到文鸯头上。
 */
const ALT_RE = /替换|替代|下替|下位|可换|换成|没有|如果|或用|也可以|也行|备选|备用|换副|另一个/;

interface Rec {
  treasure?: { name: string; affix?: string };
}

const out: Record<string, Rec> = {};
let seg1 = 0; // 单将段命中
let segN = 0; // 宝物列表段命中
let skippedAmbig = 0;
let already = 0;

for (const l of OFFICIAL_LINEUPS) {
  const text = textOf(l.source);
  if (!text) continue;
  const heroes = l.slots.map((s) => String(s.name ?? '').trim()).filter(Boolean);
  if (heroes.length !== 3) continue;

  const segments = text.split(/[\n。；;]+/).map((s) => s.trim()).filter((s) => s.length >= 4);

  l.slots.forEach((slot, i) => {
    const key = `${l.id}#${i}`;
    const hero = String(slot.name ?? '').trim();
    if (!hero) return;
    if (GEAR_AUTO[key]?.treasure || GEAR_BLOCKS[key]?.treasure || GEAR_VLM[key]?.treasure) {
      already += 1;
      return; // 已有任何层宝物 → 不动
    }
    for (const seg of segments) {
      if (ALT_RE.test(seg)) continue; // 替换/备选语境整段跳过（防误归属）
      const hits = findTreasures(seg);
      if (!hits.length) continue;
      const heroesInSeg = heroes.filter((h) => seg.includes(h));
      const heroAt = seg.indexOf(hero);
      if (heroesInSeg.length === 1 && heroesInSeg[0] === hero) {
        // 单将段：宝物名须在武将名之后 ≤80 字内，且恰好 1 个 → 收
        const near = hits.filter((t) => t.at > heroAt && t.at - heroAt <= 80);
        if (near.length === 1) {
          out[key] = { treasure: { name: near[0]!.name, ...(near[0]!.affix ? { affix: near[0]!.affix } : {}) } };
          seg1 += 1;
          break;
        }
        skippedAmbig += 1;
        continue;
      }
      // 多将段：须有「宝物」关键词，且「武将名 → 下一个宝物名」跨度里恰好 1 个
      if (heroesInSeg.length >= 2 && hits.length >= 2 && /宝物/.test(seg)) {
        const spans = heroesInSeg
          .map((h) => ({ h, at: seg.indexOf(h) }))
          .sort((a, b) => a.at - b.at)
          .map((x, k, arr) => ({ ...x, end: k + 1 < arr.length ? arr[k + 1]!.at : seg.length }));
        const mine = spans.find((s) => s.h === hero);
        if (mine) {
          const inSpan = hits.filter((t) => t.at >= mine.at && t.at < mine.end);
          if (inSpan.length === 1) {
            out[key] = { treasure: { name: inSpan[0]!.name, ...(inSpan[0]!.affix ? { affix: inSpan[0]!.affix } : {}) } };
            segN += 1;
            break;
          }
          skippedAmbig += 1;
        }
      }
    }
  });
}

const n = Object.keys(out).length;
console.log(`nearby 宝物抽取：单将段 ${seg1} + 列表段 ${segN} = ${n} 格（已有宝物不动 ${already}，歧义丢弃 ${skippedAmbig}）`);

const banner =
  '/**\n * GEAR_NEARBY —— nearby 宝物定向抽取产物（2026-12-04）\n' +
  ` * 单将段 ${seg1} + 列表段 ${segN} = ${n} 格；歧义丢弃 ${skippedAmbig}。\n` +
  ' * 生成：npx tsx scripts/fill_treasure_nearby.mts（勿手改）\n */\n';
const body =
  banner +
  'export type GearNearbyRec = { treasure?: { name: string; affix?: string } };\n' +
  'export const GEAR_NEARBY: Record<string, GearNearbyRec> = ' +
  JSON.stringify(out, null, 0) +
  ';\n';
writeFileSync('scripts/advisor/gear_nearby.ts', body, 'utf8');
console.log('written scripts/advisor/gear_nearby.ts');
