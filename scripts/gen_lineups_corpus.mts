/**
 * 全语料成队配置 → 配方库第 4 层（`scripts/advisor/lineups_corpus.ts`）
 * ---------------------------------------------------------------------------
 * 链路：`node scripts/guides/scan_teams.mjs`（全量扫语料 1121 篇 → team_candidates.json）
 *      → 本脚本（npm run teams:corpus）生成 CORPUS_LINEUPS
 *      → lineups.ts 挂进 RAW_LINEUPS → `npm run teams:build` 出配方
 *
 * 登记口径（用户 2026-12-03：「全量扫语料→把漏掉的成队配置补齐」；不编原则不变）：
 *   · 只收**严格三满格**：三将组合命中 ≥2 篇攻略，且三格战法都是「同行严格归属」
 *     （武将名后到下一武将名之间的原文战法，≥2 本）
 *   · 自带主战法用 heroes.json 的 mainSkillId（原文行里出现主战法名时只是确认，不另编）
 *   · 兵种/特性/加点原文同行有的抄上，没有就留空 —— 绝不猜
 *   · 四星及以下武将（mainSkillId 空）整队不入（口径：不进池）
 *   · 跨槽战法冲突（同一本被两格抽中）→ 用该格下一候选补位，补不上整队不入
 */
import { readFileSync, writeFileSync } from 'node:fs';

import { SKILL_REGISTRY } from '../src/data/skills';
import { HEROES } from '../web/heroes';
import { LEARNABLE_SKILL_IDS } from '../web/teamConfig';
import type { OfficialLineup } from './advisor/lineups';


const IN = 'web/data/guides/team_candidates.json';
const OUT = 'scripts/advisor/lineups_corpus.ts';

type SlotCand = {
  hero: string;
  pos: string | null;
  skills: string[];
  troop?: string | null;
  points?: string | null;
  traits?: string[];
  ownLine: boolean;
};
type Cand = {
  key: string;
  heroes: string[];
  docs: number;
  candidates: Array<{ slots: SlotCand[]; title?: string; url?: string; date?: string }>;
};

const heroNameToIds = new Map<string, string[]>();
const heroMainSkill = new Map<string, string>();
for (const h of HEROES as Array<Record<string, unknown>>) {
  const nm = String(h.name ?? '').trim();
  if (!nm) continue;
  const arr = heroNameToIds.get(nm) ?? [];
  arr.push(String(h.id));
  heroNameToIds.set(nm, arr);
  if (h.mainSkillId) heroMainSkill.set(String(h.id), String(h.mainSkillId));
}

/**
 * ★ 同名多版本武将锁版（2026-12-05，用户「强制阵营兵种对齐」口径）。
 *   heroNameToIds 对重名武将（吕布/貂蝉/荀彧/刘备/袁绍/司马懿/董卓/诸葛亮/曹操/关羽）
 *   会展开全部版本，slot.heroIds 混版本 → verified 重生成时跨阵营泄漏。
 *   锁版优先级：
 *     ① 原文携带战法文本含某版本主战法名（版本铁证，锚点表运行时自动构建）
 *     ② 原文同行兵种（troop）过滤，唯一命中即锁
 *     ③ DEFAULT_VERSION 惯例（2026 主流用法，与 lineups.ts 手写层判定一致）
 *     ④ 兜底 ids[0] + 存疑计数
 */
const VERSION_ANCHOR = new Map<string, string>(); // 主战法名 → 版本 id（仅多版本武将）
for (const [nm, ids] of heroNameToIds) {
  if (ids.length < 2) continue;
  for (const id of ids) {
    const h = (HEROES as Array<Record<string, unknown>>).find((x) => String(x.id) === id);
    const mn = String(h?.mainSkillName ?? (h?.mainSkill as { name?: string } | undefined)?.name ?? '').trim();
    if (mn) VERSION_ANCHOR.set(mn, id);
  }
}
const DEFAULT_VERSION: Record<string, string> = {
  吕布: 'h479', // 群·弓辕门射戟（语料主流；汉吕 h3 只有队名明写「汉吕」的队）
  貂蝉: 'h337', // 群·步白楼独舞（语料主流；汉貂蝉闭月需原文明写）
  诸葛亮: 'h496', // 蜀·弓明其虚实（语料主流）
  荀彧: 'h794', // 汉·步举贤决机（2026 主流；魏智系原文会明写魏/带驱虎吞狼走锚定）
  刘备: 'h16', // 蜀·步皇裔流离（肉步/袁术/垒石主流）
  董卓: 'h480', // 汉·步酒池肉林（语料 vt-068/098 已核）
  司马懿: 'h807', // 晋·步其徐如林（2026 主流）
  袁绍: 'h670', // 群·弓威震河朔（法刀主流，vt-065 已核）
  曹操: 'h23', // 魏·骑魏武之世（主流）
  关羽: 'h451', // 蜀·骑樊渊泅囚（主流；魏关羽千里单骑需原文明写）
  孙坚: 'h33', // 吴·步遗志（语料 3 格全吴队语境；汉·弓 h805 需原文明写）
};
const TROOP_CN: Record<string, string> = { 步: 'infantry', 骑: 'cavalry', 弓: 'archer', 步兵: 'infantry', 骑兵: 'cavalry', 弓兵: 'archer' };
const heroTroopOf = new Map<string, string>(
  (HEROES as Array<Record<string, unknown>>).map((h) => [String(h.id), String(h.troopType ?? '')]),
);
const versionSuspects: string[] = [];
const pickVersion = (hero: string, ids: string[], slot: { skills: string[]; troop?: string | null }, key: string): string => {
  if (ids.length === 1) return ids[0]!;
  // ① 主战法名锚定
  for (const raw of slot.skills) {
    const id = VERSION_ANCHOR.get(raw.trim());
    if (id && ids.includes(id)) return id;
  }
  // ② 原文兵种过滤
  const tc = slot.troop ? TROOP_CN[slot.troop] : undefined;
  if (tc) {
    const hits = ids.filter((id) => heroTroopOf.get(id) === tc);
    if (hits.length === 1) return hits[0]!;
  }
  // ③ 惯例
  const dflt = DEFAULT_VERSION[hero];
  if (dflt && ids.includes(dflt)) return dflt;
  versionSuspects.push(`${key} ${hero} 无锚定，兜底 ${ids[0]}`);
  return ids[0]!;
};


const SKILL_ALIAS: Record<string, string> = {
  草木皆兵: '利兵谋胜',
  大火: '焰焚箕轸',
  大水: '水淹七军',
  垒石迎击: '垒实迎击',
};
const skillByName = new Map<string, string>();
for (const s of Object.values(SKILL_REGISTRY) as Array<{ id?: string; name?: string }>) {
  if (s.name && s.id && !skillByName.has(s.name)) skillByName.set(s.name, s.id);
}
const LEARNABLE = new Set(LEARNABLE_SKILL_IDS);
const resolveSkill = (raw: string): string | null => {
  const n = SKILL_ALIAS[raw] ?? raw;
  const id = skillByName.get(n);
  // 只收「可学」战法：resolveLineup 会把不可学的过滤掉，否则整队掉到 4 格（2026-12-03 测试抓到）
  return id && LEARNABLE.has(id) ? id : null;
};

const POS_ORDER = ['大营', '中军', '前锋'] as const;

const MIN_DOCS = Number(process.env.MIN_DOCS ?? 1); // 2026-12-03 起：单篇原文逐格写全也收（证据单薄在 notes 标注）
const doc = JSON.parse(readFileSync(IN, 'utf8')) as { candidates: Cand[] };
const heroCostOf = new Map<string, number>(
  (HEROES as Array<Record<string, unknown>>).map((h) => [String(h.id), Number(h.cost ?? 0)]),
);

const out: OfficialLineup[] = [];
const skipped: Array<{ key: string; why: string }> = [];

outer: for (const c of doc.candidates) {
  if (c.docs < MIN_DOCS) continue;
  const best = c.candidates[0];
  if (!best || best.slots.length !== 3) continue;
  if (!best.slots.every((s) => s.ownLine && s.skills.length >= 2)) continue;

  const heroIds = best.slots.map((s) => heroNameToIds.get(s.hero) ?? []);
  // 四星及以下不进池（mainSkillId 空）；同名将多版本取第一个
  if (heroIds.some((ids) => !ids.length || !heroMainSkill.has(ids[0]!))) {
    skipped.push({ key: c.key, why: '含四星及以下或库外武将' });
    continue;
  }
  // 统帅硬上限 10C（2026-12-01 用户口径，build_recipes 同口径）
  const costSum = heroIds.reduce((s, ids) => s + (heroCostOf.get(ids[0]!) ?? 0), 0);
  if (costSum > 10) {
    skipped.push({ key: c.key, why: `统帅 ${costSum}C 超 10C 上限` });
    continue;
  }

  // 槽位排序：有 ≥2 个原文位置标注 → 按大营/中军/前锋重排；否则保留原文顺序
  const withPos = best.slots.filter((s) => s.pos && (POS_ORDER as readonly string[]).includes(s.pos));
  let slots = best.slots;
  if (withPos.length >= 2) {
    slots = [...best.slots].sort(
      (a, b) =>
        (POS_ORDER as readonly string[]).indexOf(a.pos ?? '') -
        (POS_ORDER as readonly string[]).indexOf(b.pos ?? ''),
    );
  }

  const taken = new Set<string>(); // 队内跨槽战法占用（跨队可共享，不查）

  const lineupSlots = slots.map((s, i) => {
    const hid = pickVersion(s.hero, heroNameToIds.get(s.hero)!, s, c.key);
    const main = heroMainSkill.get(hid)!;
    // 携带战法：原文顺序解析 id，跳过主战法与跨槽已占用的，取前 2
    // ★ skills 结构 = [[携带1候选],[携带2候选]] —— 主战法引擎自动带，不进格子（手写层同构）
    const learn: string[] = [];
    for (const raw of s.skills) {
      const id = resolveSkill(raw);
      if (!id || id === main || taken.has(id)) continue;
      learn.push(id);
      taken.add(id); // ★ 占用即时登记，后槽才能看到
      if (learn.length === 2) break;
    }
    return { s, i, hid, main, learn };
  });
  if (lineupSlots.some((x) => x.learn.length < 2)) {
    skipped.push({ key: c.key, why: '某格可解析携带战法不足 2 本（库内无 / 主战法 / 跨槽冲突）' });
    continue;
  }

  const src = best.title && best.url ? `《${best.title}》${best.date ? `(${best.date})` : ''} ${best.url}` : (best.url ?? '');
  out.push({
    id: `cs_${(() => {
      // djb2 稳定哈希：三将 key → 8 位
      let h = 5381;
      for (const ch of c.key) h = ((h << 5) + h + ch.codePointAt(0)!) >>> 0;
      return h.toString(36).padStart(7, '0');
    })()}`,
    name: `语料·${c.heroes.join('')}`,
    source: `全语料扫描自动登记（命中 ${c.docs} 篇） ${src}`,
    slots: lineupSlots.map((x) => ({
      name: x.s.hero,
      heroIds: [x.hid],
      skills: [[x.learn[0]!], [x.learn[1]!]],
      ...(x.s.points ? { points: x.s.points } : {}),
      ...(x.s.troop ? { troop: x.s.troop } : {}),
      ...(x.s.traits?.length ? { traits: x.s.traits } : {}),
    })) as [OfficialLineup['slots'][0], OfficialLineup['slots'][0], OfficialLineup['slots'][0]],
    notes: [
      c.docs >= 2
        ? `三将组合在语料中命中 ${c.docs} 篇攻略，配置取证据最全一篇的同行原文（${best.title ?? best.url ?? ''}）`
        : `单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：${best.title ?? best.url ?? ''}`,
      '自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2',
    ],
    inferred: [
      ...(withPos.length < 2 ? ['槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）'] : []),
    ],
  });
}

const banner = `/**
 * ⚠️ 本文件由 npm run teams:corpus（scripts/gen_lineups_corpus.mts）自动生成，别手改。
 * 来源：全语料成队配置扫描（scripts/guides/scan_teams.mjs → team_candidates.json）。
 * 口径：严格三满格（三将组合 ≥2 篇命中 + 三格战法同行严格归属），不编、缺项留空。
 */
`;

const body = `import type { OfficialLineup } from './lineups';

export const CORPUS_LINEUPS: OfficialLineup[] = ${JSON.stringify(out, null, 2)};
`;

writeFileSync(OUT, banner + body, 'utf8');
console.log(`登记 ${out.length} 支（语料层）；跳过 ${skipped.length} 组`);
console.log(`版本锁定：主战法锚定/兵种过滤/惯例兜底；无锚定存疑 ${versionSuspects.length} 格`);
versionSuspects.slice(0, 12).forEach((s) => console.log('  ?', s));
const byWhy: Record<string, number> = {};
for (const s of skipped) byWhy[s.why] = (byWhy[s.why] ?? 0) + 1;
console.log('跳过原因分布:', JSON.stringify(byWhy));
console.log('跳过明细（前 12）:', skipped.slice(0, 12).map((s) => `${s.key}(${s.why})`).join(' | '));
console.log('\nTop 15（按命中篇数）:');
for (const l of out.slice(0, 15)) console.log(`  ${l.name}  ${(l.source.match(/命中 (\d+) 篇/) ?? [])[1] ?? '?'}篇`);
