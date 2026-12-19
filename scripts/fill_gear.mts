/**
 * 把「加点 / 兵种 / 特性 / 宝物 / 陈寿」从原文里抽出来，生成
 * `scripts/advisor/gear_auto.ts`（`npm run teams:gear`）。
 *
 * 背景（2026-11-30 用户）：《刘徽黄盖法刀全网最细攻略》原文明明写了
 * 「刘徽：加点全谋/长弓兵：地利、迂回/匕首天资/纵横·吴」，
 * 但库里这几列**根本不存在** —— `LineupSlot` 只有 points，且 build_recipes 连 points 都没透传。
 * 字段补齐后，这个脚本负责把原文里**能认出来**的那批填上。
 *
 * 抽取口径（2026-11-30 第二次改版）：
 *   - 不再依赖「转“重步兵”，学习“固阵”」这一种句式 —— 攻略写法五花八门：
 *       `兵种：轻骑兵 → 疾行 + 难测` / `兵种：弩兵、地利、迂回` / `荀彧【轻骑 疾行 扰后】`
 *       / `张角转死士 特性选择地利迂回 全谋加点` / `曹纯转轻骑兵，兵种特性选择疾行和出奇，加点全速`
 *     ⇒ 改成**白名单词表**扫描（兵种 45 个 / 特性 15+6 个 / 宝物 108 / 词条 36 / 陈寿 17），
 *       认不出词表就留空，绝不猜。
 *   - 锚点两种：
 *       ① **站位行**：`大营/中军/前锋 X`（含 `X（大营）`、`大营：X 携带战法…兵种…`）
 *       ② **子句**：`X转…` / `X全攻` / `X【轻骑 …】` 这类以武将名打头的短句
 *   - 消歧：同一篇里同站位同武将可能出现多次（阵容一/二/三）⇒ 按「候选附近 500 字内命中本队战法名的个数」打分，
 *     同分或并列多种取值就**放弃该格**并记进报告，宁可空着也不串队（2026-11-30 串队污染过 43 格）。
 *   - 手写值优先：`lineups.ts` 里写死的字段不会被这里覆盖（见 `lineups.ts` 的 GEAR_AUTO 合并逻辑）。
 *
 * 报告：`_gear_extract.txt` 逐格列出「命中的原句」，方便逐条核。
 */
import { readFileSync, writeFileSync } from 'node:fs';

import { CHENSHOU_FEATURES } from '../src/data/chenshouFeatures';
import { SKILL_REGISTRY } from '../src/data/skills';
import { AFFIXES, TREASURES } from '../src/data/treasures';
import { HERO_SECONDARY_TROOPS } from '../src/data/secondaryTroops';
import { FAMILY_TRAITS, SECONDARY_TROOPS, type SecondaryTroopType } from '../src/engine/secondaryTroop';

import { OFFICIAL_LINEUPS } from './advisor/lineups';
import { resolveTitle } from './lib/sourceLinks';

const OUT = 'scripts/advisor/gear_auto.ts';
const REPORT = '_gear_extract.txt';

/* ---------- 原文 ---------- */
const TEXT = new Map<string, string>();
for (const f of ['web/data/guides/articles.json', 'web/data/guides/ds_articles.json', 'web/data/guides/zhihu_articles.json']) {
  try {
    const j = JSON.parse(readFileSync(f, 'utf8'));
    for (const a of Object.values(j.articles ?? {}) as any[]) if (a?.url) TEXT.set(a.url, String(a.text ?? ''));
    for (const a of (j.items ?? []) as any[]) if (a?.url) TEXT.set(a.url, String(a.text ?? ''));
  } catch {
    /* skip */
  }
}

const textOf = (source: string): string => {
  // ★ 2026-12-03：出处串里直接带 URL 的（语料层写的是「… 《标题》(日期) https://…」），
  //   原来按 '/' split 会把 URL 切碎 → 语料层 202 条队伍一字养成字段都抽不到。先按 URL 直取。
  const direct = /https?:\/\/[^\s）)]+/.exec(String(source ?? ''))?.[0];
  if (direct) {
    const tx = TEXT.get(direct);
    if (tx) return tx;
  }
  for (const part of String(source ?? '').split('/')) {
    const inner = /《([^》]+)》/.exec(part)?.[1]?.trim();
    const t = inner ?? part.replace(/^大神|^官网/, '').replace(/[（(][^）)]*[）)]/g, '').trim();
    if (!t || t.length < 3) continue;
    const url = resolveTitle(t).url;
    if (!url) continue;
    const tx = TEXT.get(url);
    if (tx) return tx;
  }
  return '';
};

/* ---------- 词表 ---------- */
const byLenDesc = (a: string, b: string): number => b.length - a.length;

/** 兵种（含常见简称 → 全称） */
const TROOP_ALIAS: Record<string, string> = {
  轻骑: '轻骑兵',
  重骑: '重骑兵',
  铁骑: '铁骑兵',
  弓骑: '弓骑兵',
  长弓: '长弓兵',
  重步: '重步兵',
  连弩: '连弩兵',
  藤甲: '藤甲兵',
  解烦: '解烦兵',
  白毦: '白毦兵',
  长枪: '长枪兵',
  铁壁: '重垣军',
  大戟: '大戟士',
  陷阵: '陷阵营',
};
const TROOP_KEYS: Array<[string, string]> = [
  ...Object.keys(SECONDARY_TROOPS).map((n) => [n, n] as [string, string]),
  ...Object.entries(TROOP_ALIAS),
].sort((a, b) => byLenDesc(a[0], b[0]));

/** 通用特性（现版 15 + 2025-06 已下架的 6，2019 老攻略还在用） */
const TRAIT_KEYS: string[] = [
  '守备', '利刃', '列阵', '勇毅', '文韬',
  '地利', '齐射', '直射', '散射', '迂回',
  '出奇', '疾行', '难测', '扰后', '挫锐',
  '固阵', '近战', '射马', '伪装', '乱阵', '侧击',
].sort(byLenDesc);

const TREASURE_KEYS: string[] = TREASURES.map((t) => t.name).sort(byLenDesc);
const AFFIX_KEYS: string[] = Object.keys(AFFIXES).sort(byLenDesc);
const CS_KEYS: string[] = CHENSHOU_FEATURES.map((f) => f.shortName).sort(byLenDesc);
/** 陈寿里 `纵横` 会写「纵横·吴」这种阵营后缀，库内只有 `纵横` 一条 —— 原样收，别丢后缀 */
const CS_CAMP = /(纵横·[魏蜀吴群])/;

const SKILL_NAME: Record<string, string> = Object.fromEntries(
  Object.entries(SKILL_REGISTRY as Record<string, { name?: string }>).map(([k, v]) => [k, String(v?.name ?? '')]),
);

/* ---------- 单段解析 ---------- */
interface Gear {
  points?: string;
  troop?: string;
  traits?: string[];
  treasure?: { name: string; affix?: string };
  chenshou?: string;
}

type Field = 'points' | 'troop' | 'traits' | 'treasure' | 'chenshou';
interface Hit {
  f: Field;
  v: string;
  i: number;
}

const POINTS_MAP: Array<[RegExp, string]> = [
  [/半谋半速/, '半谋半速'],
  [/全加谋略|全谋略|全谋|谋略加点/, '全谋'],
  [/全加攻击|全攻击|全攻/, '全攻'],
  [/全加防御|全防御|全防/, '全防'],
  [/全加速度|全速度|全速/, '全速'],
];

/**
 * 战法名（2 字以上）—— 用于遮蔽，避免「众谋不懈」里的「不懈」被当成宝物词条。
 * ⚠️ 但「固阵 / 利刃 / 齐射 / 守备」这些**兵种特性同时也是战法名**，
 *    整词遮蔽会把特性一起抹掉（2026-11-30 妲己的固阵就是这么丢的）⇒ 与特性/兵种/宝物同名的战法**不遮蔽**。
 */
const VOCAB = new Set<string>([...TRAIT_KEYS, ...TROOP_KEYS.map((x) => x[1]), ...TREASURE_KEYS, ...AFFIX_KEYS, ...CS_KEYS]);
const SKILL_WORDS: string[] = [...new Set(Object.values(SKILL_NAME).filter((n) => n.length >= 2 && !VOCAB.has(n)))].sort(byLenDesc);

/** 等长遮蔽：把【…】和战法名换成全角空格，**长度不变**，索引还能用 */
function maskSeg(seg: string): string {
  let s = seg.replace(/【[^】]*】/g, (m) => '\u3000'.repeat(m.length));
  for (const w of SKILL_WORDS) if (s.includes(w)) s = s.split(w).join('\u3000'.repeat(w.length));
  return s;
}

/**
 * 这一处词条归谁：找它**前面最近**一次武将名，是不是本槽武将。
 * 攻略常写成「大营李儒…（讲完）…孙权选择始计转死士」，句号都省了 ⇒ 光按站位切段会把孙权的兵种算到李儒头上。
 * 「速度＞荀彧」这类**比较式引用**不算「提到」（否则郭嘉的兵种会被判给荀彧）。
 */
function heroAtBefore(text: string, idx: number, heroes: string[]): string | null {
  let best = -1;
  let who: string | null = null;
  for (const h of heroes) {
    let from = 0;
    for (;;) {
      const i = text.indexOf(h, from);
      if (i < 0 || i >= idx) break;
      const pre = text.slice(Math.max(0, i - 3), i);
      const isRef = /[＞>比快慢高低超](?:过|于)?\s*$/.test(pre);
      // 只认**小句开头**提到的武将；「众谋联动贾诩主战法」这种正文里的顺带一提不算
      const atStart = i === 0 || /[。；\n，,、：:（(【\s]/.test(text[i - 1]!);
      // 「兵种魏延肯定是转长枪」这种标签后面直接跟武将，也算主语
      const afterLabel = /(?:兵种|特性|宝物|加点|属性|转)$/.test(text.slice(Math.max(0, i - 3), i));
      if (!isRef && (atStart || afterLabel) && i > best) {
        best = i;
        who = h;
      }
      from = i + h.length;
    }
  }
  return who;
}

function hitsOf(clean: string): Hit[] {
  const hits: Hit[] = [];
  for (const [alias, full] of TROOP_KEYS) {
    let from = 0;
    for (;;) {
      const i = clean.indexOf(alias, from);
      if (i < 0) break;
      hits.push({ f: 'troop', v: full, i });
      from = i + alias.length;
    }
  }
  for (const t of TRAIT_KEYS) {
    let from = 0;
    for (;;) {
      const i = clean.indexOf(t, from);
      if (i < 0) break;
      hits.push({ f: 'traits', v: t, i });
      from = i + t.length;
    }
  }
  for (const [re, v] of POINTS_MAP) {
    const g = new RegExp(re.source, 'g');
    let m: RegExpExecArray | null;
    while ((m = g.exec(clean))) hits.push({ f: 'points', v, i: m.index });
  }
  for (const n of TREASURE_KEYS) {
    const i = clean.indexOf(n);
    if (i >= 0) hits.push({ f: 'treasure', v: `#${n}`, i });
  }
  for (const a of AFFIX_KEYS) {
    const i = clean.indexOf(a);
    if (i >= 0) hits.push({ f: 'treasure', v: `@${a}`, i });
  }
  const camp = CS_CAMP.exec(clean);
  if (camp) hits.push({ f: 'chenshou', v: camp[1]!, i: camp.index });
  else {
    for (const c of CS_KEYS) {
      const i = clean.indexOf(c);
      if (i < 0) continue;
      // 无「·」的短名（纵横/砥砺/敏学/长驱/拔城）必须带「陈寿/特性/典籍」前缀
      if (!c.includes('·') && !/陈寿|特性|典籍/.test(clean.slice(Math.max(0, i - 6), i))) continue;
      hits.push({ f: 'chenshou', v: c.startsWith('纵横') ? '纵横' : c, i });
    }
  }
  hits.sort((a, b) => a.i - b.i);
  return hits;
}

/** 只留下「最近武将 == 本槽武将」的词条，然后按字段组装 */
function parseFor(seg: string, hero: string, heroes: string[]): Gear | null {
  const clean = maskSeg(seg);
  const own = hitsOf(clean).filter((h) => {
    const who = heroAtBefore(clean, h.i, heroes);
    return who === null || who === hero;
  });
  if (!own.length) return null;

  const g: Gear = {};

  // 兵种：默认最靠左；出现「转错了…建议转」时取最后一个
  const troops = own.filter((h) => h.f === 'troop');
  if (troops.length) {
    const adviseLast = /转错|建议转|最好转|推荐转|不如转|其实是错/.test(clean);
    g.troop = (adviseLast ? troops[troops.length - 1]! : troops[0]!).v;
  }

  const traits = [...new Set(own.filter((h) => h.f === 'traits').map((h) => h.v))].slice(0, 2);
  if (traits.length) g.traits = traits;

  const pts = own.find((h) => h.f === 'points');
  if (pts) g.points = pts.v;

  const names = own.filter((h) => h.f === 'treasure' && h.v.startsWith('#'));
  if (names.length) {
    const name = names[0]!;
    const aff = own.filter((h) => h.f === 'treasure' && h.v.startsWith('@'));
    let bestAff: Hit | null = null;
    for (const a of aff) {
      if (!bestAff || Math.abs(a.i - name.i) < Math.abs(bestAff.i - name.i)) bestAff = a;
    }
    g.treasure = {
      name: name.v.slice(1),
      ...(bestAff ? { affix: bestAff.v.slice(1) } : {}),
    };
  }

  const cs = own.find((h) => h.f === 'chenshou');
  if (cs) g.chenshou = cs.v;

  return g;
}

/** 2025-06 官方下架的 6 个通用特性（老攻略还在写），按兵系收，别混到别的兵系 */
const FAMILY_LEGACY: Record<string, string[]> = {
  步兵系: ['固阵', '近战'],
  骑兵系: ['乱阵', '侧击'],
  弓兵系: ['射马', '伪装'],
};

/**
 * 用官方数据反查：
 *  - 兵种必须是该武将两个转换方向之一（否则是串到别的武将了）
 *  - 特性必须在该兵系池子里（严颜是步兵却抽到「疾行」这种骑兵特性 ⇒ 一眼假）
 */
function validateGear(g: Gear, heroIds: string[]): Gear {
  const outG: Gear = { ...g };
  const allowed = heroIds.map((id) => HERO_SECONDARY_TROOPS[id]).find(Boolean) as
    | [SecondaryTroopType, SecondaryTroopType]
    | undefined;

  if (outG.troop && allowed && !allowed.includes(outG.troop as SecondaryTroopType)) delete outG.troop;
  if (outG.troop && !SECONDARY_TROOPS[outG.troop as SecondaryTroopType]) delete outG.troop;

  if (outG.traits?.length) {
    const troop = (outG.troop ?? allowed?.[0]) as SecondaryTroopType | undefined;
    const fam = troop ? SECONDARY_TROOPS[troop]?.family : undefined;
    if (fam) {
      const pool = new Set<string>([
        ...FAMILY_TRAITS[fam],
        ...(FAMILY_LEGACY[fam] ?? []),
        ...(SECONDARY_TROOPS[troop!]?.exclusiveTrait ?? []),
      ]);
      const kept = outG.traits.filter((t) => pool.has(t));
      if (kept.length) outG.traits = kept;
      else delete outG.traits;
    }
  }
  return outG;
}

const hasGear = (g: Gear): boolean => Boolean(g.points || g.troop || g.traits?.length || g.treasure || g.chenshou);

const esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/* ---------- 候选切分 ---------- */
interface Cand {
  gear: Gear;
  seg: string;
  at: number;
  /** 1 = 站位标题（强），0 = 武将打头子句（弱） */
  strength: number;
}

/** 下一处**站位标题**的位置（`中军X` / `X（中军）`），没有则 -1 */
function nextHeading(text: string, from: number, heroes: string[]): number {
  const hs = heroes.map(esc).join('|');
  if (!hs) return -1;
  const N = '[\u4e00-\u9fa5]{2,5}';
  const res = [
    // 已知武将（最稳）
    new RegExp(`(大营|中军|前锋)\\s*[:：]?\\s*(?:${hs})`, 'g'),
    new RegExp(`(?:${hs})\\s*[（(]\\s*(大营|中军|前锋)\\s*[）)]`, 'g'),
    // 换将后的替补武将（不在本队三将里）也要当作分段边界：`前锋 曹操 ：`
    new RegExp(`(大营|中军|前锋)\\s*[:：]\\s*${N}`, 'g'),
    new RegExp(`(大营|中军|前锋)\\s+${N}\\s*[:：]`, 'g'),
    new RegExp(`${N}\\s*[（(]\\s*(大营|中军|前锋)\\s*[）)]`, 'g'),
  ];
  let best = -1;
  res.forEach((re, k) => {
    re.lastIndex = from;
    const m = re.exec(text);
    if (!m) return;
    // 通用模式（后三条）要卡词边界：否则「木鹿大王（中军）」会被「鹿大王（中军）」再命中一次，切出 1 字块
    if (k >= 2 && /[\u4e00-\u9fa5]/.test(text[m.index - 1] ?? '。')) return;
    if (best < 0 || m.index < best) best = m.index;
  });
  return best;
}

/**
 * 站位标题块：从站位标记一直取到**下一个武将的站位标题**为止。
 * 攻略常写成 `郭嘉（前锋）` 下面挂 `- 加点：…` `- 兵种：…` 若干行，
 * 只切到句号会把这堆全丢掉（2026-11-30 weizhi_zhanpan 就是这么漏的）。
 */
function cutBlock(text: string, from: number, heroes: string[]): string {
  const cap = Math.min(text.length, from + 520);
  const nx = nextHeading(text, from + 1, heroes);
  const end = nx > from && nx < cap ? nx : cap;
  return text.slice(from, end).trim();
}

/** 短子句：切到句末 / 下一个武将名，最多 140 字（武将打头那种写法用） */
function cutClause(text: string, from: number, hero: string, heroes: string[]): string {
  const rest = text.slice(from, from + 140);
  const others = heroes.filter((h) => h !== hero).map(esc).join('|');
  const stop = new RegExp(`[。；\\n]${others ? `|(?:${others})` : ''}`, 'g');
  stop.lastIndex = 1;
  const m = stop.exec(rest);
  const end = m && m.index > 1 ? m.index : rest.length;
  return rest.slice(0, end).trim();
}

function candidatesFor(text: string, hero: string, pos: string, heroes: string[]): Cand[] {
  const out: Cand[] = [];
  const h = esc(hero);

  // ① 站位 + 武将：`大营张角` / `大营：张角` / `大营 张角`
  const rePos = new RegExp(`(大营|中军|前锋)\\s*[:：]?\\s*${h}`, 'g');
  let m: RegExpExecArray | null;
  while ((m = rePos.exec(text))) {
    if (m[1] === pos) {
      const seg = cutBlock(text, m.index, heroes);
      const g = parseFor(seg, hero, heroes);
      if (g) out.push({ gear: g, seg, at: m.index, strength: 1 });
    }
    if (m.index === rePos.lastIndex) rePos.lastIndex++;
  }

  // ①b 武将 + (站位)：`张角（大营）`
  const rePos2 = new RegExp(`${h}\\s*[（(]\\s*(大营|中军|前锋)\\s*[）)]`, 'g');
  while ((m = rePos2.exec(text))) {
    if (m[1] === pos) {
      const seg = cutBlock(text, m.index, heroes);
      const g = parseFor(seg, hero, heroes);
      if (g) out.push({ gear: g, seg, at: m.index, strength: 1 });
    }
    if (m.index === rePos2.lastIndex) rePos2.lastIndex++;
  }

  // ② 武将打头的短句：`X转轻骑兵，…` / `X【轻骑 疾行】` / `X全攻` / `X：加点…`
  const reHero = new RegExp(h, 'g');
  while ((m = reHero.exec(text))) {
    const i = m.index;
    const prev = i === 0 ? '。' : text[i - 1]!;
    if (!/[。；\n，,、：:（(【\s]/.test(prev)) continue;
    const tail = text.slice(i + hero.length, i + hero.length + 6);
    if (!/^\s*(?:[【：:]|(?:转|全|加|宝|兵种|特性|加点|学习|陈寿))/.test(tail)) continue;
    const seg = cutClause(text, i, hero, heroes);
    const g = parseFor(seg, hero, heroes);
    if (g) out.push({ gear: g, seg, at: i, strength: 0 });
  }

  return out;
}

/* ---------- 汇总 ---------- */
const POS = ['大营', '中军', '前锋'];

const byText = new Map<string, typeof OFFICIAL_LINEUPS>();
for (const l of OFFICIAL_LINEUPS) {
  const t = textOf(l.source);
  if (!t) continue;
  const arr = byText.get(t) ?? [];
  arr.push(l);
  byText.set(t, arr);
}

const out: Record<string, Gear> = {};
const reportLines: string[] = [];
let dropped = 0;

const FIELDS = ['points', 'troop', 'traits', 'treasure', 'chenshou'] as const;

for (const [text, group] of byText) {
  // 全篇出现次数：用于判定「武将是否只属于这一支」
  const heroCount = new Map<string, number>();
  const heroes = [...new Set(group.flatMap((l) => l.slots.map((s) => s.name)))];
  for (const l of group) for (const s of l.slots) heroCount.set(s.name, (heroCount.get(s.name) ?? 0) + 1);

  for (const l of group) {
    l.slots.forEach((s, i) => {
      const ownSkills = (s.skills ?? []).flat().map((id) => SKILL_NAME[id] ?? '').filter(Boolean);
      const cands = candidatesFor(text, s.name, POS[i]!, heroes);
      if (!cands.length) return;

      const scored = cands.map((c) => {
        const win = text.slice(Math.max(0, c.at - 250), c.at + 500);
        const hitSkill = ownSkills.filter((n) => win.includes(n)).length;
        return { c, score: hitSkill * 10 + c.strength * 2 };
      });
      scored.sort((a, b) => b.score - a.score);
      const top = scored[0]!;

      // 一个本队战法都对不上、也不是站位标题，且该武将在全篇有多支队伍 ⇒ 不敢认
      if (top.score <= 2 && (heroCount.get(s.name) ?? 0) > 1) {
        dropped++;
        reportLines.push(`[跳过·无战法佐证] ${l.id}#${i} ${POS[i]}${s.name}`);
        return;
      }

      // 合并：按 (分数, 锚点强度) 选每个字段的主值；不同候选给出不同取值 ⇒ 有歧义，弃该字段
      const merged: Gear = {};
      const conflicts: string[] = [];
      for (const f of FIELDS) {
        const byVal = new Map<string, { v: unknown; w: number }>();
        for (const x of scored) {
          const v = (x.c.gear as any)[f];
          if (v === undefined) continue;
          const w = x.score * 10 + x.c.strength;
          const k = JSON.stringify(v);
          const cur = byVal.get(k);
          if (!cur || w > cur.w) byVal.set(k, { v, w });
        }
        if (byVal.size === 0) continue;
        if (byVal.size === 1) {
          (merged as any)[f] = [...byVal.values()][0]!.v;
          continue;
        }
        const sorted = [...byVal.values()].sort((a, b) => b.w - a.w);
        if (sorted[0]!.w === sorted[1]!.w) conflicts.push(f);
        else (merged as any)[f] = sorted[0]!.v;
      }
      const checked = validateGear(merged, s.heroIds ?? []);
      if (!hasGear(checked)) {
        dropped++;
        reportLines.push(`[跳过·冲突] ${l.id}#${i} ${POS[i]}${s.name} 冲突字段=${conflicts.join(',')}`);
        return;
      }

      out[`${l.id}#${i}`] = checked;
      reportLines.push(
        `[收${top.c.strength ? '' : '·弱'}${conflicts.length ? '·弃' + conflicts.join('/') : ''}] ${l.id}#${i} ${POS[i]}${s.name} · ${[
          checked.points,
          checked.troop,
          checked.traits?.join('/'),
          checked.treasure ? `${checked.treasure.affix ?? ''}${checked.treasure.name}` : '',
          checked.chenshou,
        ]
          .filter(Boolean)
          .join(' · ')}\n      ← ${top.c.seg.slice(0, 120).replace(/\s+/g, ' ')}`,
      );
    });
  }
}

/* ---------- 输出 ---------- */
const q = (s: string): string => `'${s.replace(/'/g, "\\'")}'`;
const lines = Object.entries(out)
  .map(([k, g]) => {
    const parts = [
      g.points ? `points: ${q(g.points)}` : '',
      g.troop ? `troop: ${q(g.troop)}` : '',
      g.traits?.length ? `traits: [${g.traits.map(q).join(', ')}]` : '',
      g.treasure
        ? `treasure: { name: ${q(g.treasure.name)}${g.treasure.affix ? `, affix: ${q(g.treasure.affix)}` : ''} }`
        : '',
      g.chenshou ? `chenshou: ${q(g.chenshou)}` : '',
    ].filter(Boolean);
    return `  ${q(k)}: { ${parts.join(', ')} },`;
  })
  .join('\n');

writeFileSync(
  OUT,
  `/**
 * ⚠️ 自动生成，别手改 —— 改 \`scripts/fill_gear.mts\` 后重跑 \`npm run teams:gear\`
 *
 * 从攻略原文里抽出来的「加点 / 兵种 / 特性 / 宝物 / 陈寿」，key = \`\${lineupId}#\${槽位序号}\`。
 * 只认白名单词表里的词，认不准就留空；手写值优先（不会被这里覆盖）。
 */
export interface GearAuto {
  points?: string;
  troop?: string;
  traits?: string[];
  treasure?: { name: string; affix?: string };
  chenshou?: string;
}

export const GEAR_AUTO: Record<string, GearAuto> = {
${lines}
};
`,
  'utf8',
);

writeFileSync(REPORT, reportLines.join('\n') + '\n', 'utf8');

const slotTotal = OFFICIAL_LINEUPS.reduce((a, l) => a + l.slots.length, 0);
const filled = Object.keys(out).length;
console.log(`抽出 ${filled} 格养成配置 / ${slotTotal} 格（覆盖 ${new Set(Object.keys(out).map((k) => k.split('#')[0])).size} 支队伍）→ ${OUT}`);
console.log(`放弃 ${dropped} 格（并列/无佐证），明细见 ${REPORT}`);

// 上限：原文里压根没提兵种/加点/宝物的，脚本不可能抽出来 —— 报出来，免得以为是漏抽
const GEAR_WORD = /兵种|加点|全加|宝物|特性|陈寿|转[“"「]?[\u4e00-\u9fa5]{2,4}兵/;
let textSlots = 0;
let gearTextSlots = 0;
const noGearTeams: string[] = [];
for (const l of OFFICIAL_LINEUPS) {
  const t = textOf(l.source);
  if (!t) continue;
  textSlots += l.slots.length;
  if (GEAR_WORD.test(t)) gearTextSlots += l.slots.length;
  else noGearTeams.push(l.id);
}
console.log(`口径：${textSlots} 格有原文，其中 ${gearTextSlots} 格所在原文**出现过**兵种/加点/宝物字样；`);
console.log(`其余 ${textSlots - gearTextSlots} 格所在原文完全没提养成配置（${noGearTeams.length} 支），只能手补。`);
