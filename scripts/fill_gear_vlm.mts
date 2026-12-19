/**
 * OCR 识图补养成字段（第 2 步：VLM 识图 + 第 3 步：聚合生成 gear_vlm.ts）
 * ---------------------------------------------------------------------------
 * 背景（2026-12-03 用户选「OCR 识图补」）：文本抽取已到天花板（缺口里 ~1300 格原文没写），
 *   但攻略里的**配置截图**（部队/属性/兵种/宝物界面）有实证 —— 图是引擎剥不掉的。
 *
 * 两个子命令：
 *   `npx tsx scripts/fill_gear_vlm.mts extract [--limit=N] [--model=X] [--conc=4]`
 *       扫 evidence 目录各 manifest.json 的图，逐张送 WorkBuddy 内置 VLM（127.0.0.1:8345），
 *       判类型 + 抽字段，原始结果落 `web/data/teams/vlm_gear_raw.json`（断点续跑）。
 *   `npx tsx scripts/fill_gear_vlm.mts build`
 *       白名单校验 + 同文章同将冲突丢弃 + 锚定到 lineupId#slot，
 *       生成 `scripts/advisor/gear_vlm.ts`（lineups.ts 合并链的**最低优先级**层）
 *       + 报告 `web/data/teams/vlm_gear.json`。
 *
 * 铁律（沿用 2026-11-30 口径）：认不准留空，绝不编。字段不在词表 → 丢；
 *   同文章同将同字段多值冲突 → 整格丢；多队共文锚不定 → 丢。
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';

import { CHENSHOU_FEATURES } from '../src/data/chenshouFeatures';
import { AFFIXES, TREASURES } from '../src/data/treasures';
import { FAMILY_TRAITS, SECONDARY_TROOPS } from '../src/engine/secondaryTroop';

import { OFFICIAL_LINEUPS } from './advisor/lineups';
import { resolveTitle } from './lib/sourceLinks';

const RAW_OUT = 'web/data/teams/vlm_gear_raw.json';
const REPORT_OUT = 'web/data/teams/vlm_gear.json';
const TS_OUT = 'scripts/advisor/gear_vlm.ts';
const EVIDENCE = 'web/data/guides/evidence';

const argv = process.argv.slice(2);
const cmd = argv[0] ?? 'extract';
const arg = (k: string, d = ''): string => {
  const hit = argv.find((a) => a.startsWith(`--${k}=`));
  return hit ? hit.split('=')[1] ?? d : d;
};

/* ================================================================
 * 公共：词表 / 别名
 * ================================================================ */
const TROOP_ALIAS: Record<string, string> = {
  轻骑: '轻骑兵', 重骑: '重骑兵', 铁骑: '铁骑兵', 弓骑: '弓骑兵',
  长弓: '长弓兵', 重步: '重步兵', 大刀: '大刀兵', 藤甲: '藤甲兵',
  刺客: '刺客', 死士: '死士', 禁卫: '禁卫', 弩兵: '弩兵',
};
const TROOP_NAMES = new Set<string>([
  ...Object.keys(SECONDARY_TROOPS),
  ...Object.values(TROOP_ALIAS),
]);
const ALL_TRAITS = new Set<string>();
for (const list of Object.values(FAMILY_TRAITS)) for (const t of list) ALL_TRAITS.add(String(t));
for (const def of Object.values(SECONDARY_TROOPS)) for (const t of def.exclusiveTrait) ALL_TRAITS.add(String(t));
const TREASURE_NAMES = TREASURES.map((t) => t.name).sort((a, b) => b.length - a.length);
const AFFIX_NAMES = Object.keys(AFFIXES).sort((a, b) => b.length - a.length);
const CHENSHOU_NAMES = new Set(CHENSHOU_FEATURES.map((f) => f.name));

const heroesJson = JSON.parse(readFileSync('web/data/heroes.json', 'utf8')) as Array<{ name: string }>;
const HERO_NAMES = new Set(heroesJson.map((h) => h.name));
const aliasJson = JSON.parse(readFileSync('web/data/guides/hero_aliases.json', 'utf8')) as {
  aliases: Record<string, Array<{ alias: string }>>;
};
const ALIAS_TO_NAME = new Map<string, string>();
for (const [canonical, list] of Object.entries(aliasJson.aliases ?? {}))
  for (const a of list) if (!ALIAS_TO_NAME.has(a.alias)) ALIAS_TO_NAME.set(a.alias, canonical);

/** VLM 报的武将名 → 库内规范名；认不出返回 null */
function normHero(raw: string): string | null {
  let s = String(raw ?? '').trim().replace(/\s+/g, '');
  if (!s) return null;
  const tryNames = [s, s.replace(/^(汉|魏|蜀|吴|群|神|SP)+/, '')].filter(Boolean);
  for (const t of tryNames) {
    if (ALIAS_TO_NAME.has(t)) return ALIAS_TO_NAME.get(t)!;
    if (HERO_NAMES.has(t)) return t;
  }
  return null;
}

function normPoints(raw: unknown): string | null {
  const s = String(raw ?? '').trim().replace(/\s+/g, '');
  if (!s) return null;
  const t = s.replace(/攻击/g, '攻').replace(/谋略|智力/g, '谋').replace(/速度/g, '速').replace(/防御/g, '防');
  if (!/^[全半]?[攻谋速防]{1,2}$/.test(t)) return null;
  return t;
}

function normTroop(raw: unknown): string | null {
  const s = String(raw ?? '').trim().replace(/\s+/g, '');
  if (!s) return null;
  if (TROOP_NAMES.has(s)) return s;
  if (TROOP_ALIAS[s]) return TROOP_ALIAS[s];
  const stripped = s.replace(/兵$/, '');
  if (TROOP_ALIAS[stripped]) return TROOP_ALIAS[stripped];
  return null;
}

function normTraits(raw: unknown): string[] | null {
  const arr = Array.isArray(raw) ? raw : typeof raw === 'string' ? raw.split(/[、,，/ ]+/) : null;
  if (!arr?.length) return null;
  const out: string[] = [];
  for (const x of arr) {
    const s = String(x ?? '').trim();
    if (s && ALL_TRAITS.has(s) && !out.includes(s)) out.push(s);
  }
  return out.length ? out : null;
}

/** 宝物串拆「词条前缀 + 名后缀」（同 fill_gear_blocks 口径） */
function normTreasure(raw: unknown): { name: string; affix?: string } | null {
  let s = String(raw ?? '').trim().replace(/\s+/g, '');
  if (!s || s === '无' || s === 'null') return null;
  const name = TREASURE_NAMES.find((n) => s.endsWith(n));
  if (!name) return null;
  const affix = s.slice(0, s.length - name.length);
  if (affix && AFFIX_NAMES.includes(affix)) return { name, affix };
  return { name };
}

function normChenshou(raw: unknown): string | null {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  if (CHENSHOU_NAMES.has(s)) return s;
  return null;
}

/* ================================================================
 * extract：逐图 VLM
 * ================================================================ */
const wbUrl = (): string => process.env.WORKBUDDY_VLM_CHAT_URL?.trim() ?? '';
const wbToken = (): string => process.env.WORKBUDDY_VLM_AUTH_TOKEN?.trim() ?? '';
const wbContext = (): string => process.env.WORKBUDDY_VLM_CONTEXT?.trim() ?? '';
const MODEL = arg('model', process.env.WORKBUDDY_VLM_MODEL?.trim() || 'kinfra-office-agent');

const PROMPT = `你是率土之滨攻略配图的识别器。只输出一行 JSON，不要输出任何解释或代码围栏。
先判断图片类型：config=游戏界面截图（部队配置/武将属性面板/战法详情/兵种界面/宝物界面等含可读文字信息的截图）；portrait=武将立绘或卡面宣传图；comic=漫画/表情包；other=其他无配置信息的图。
若为 config，从图中**逐字抄录**每个武将的：name=武将名（完整，含阵营前缀可保留）；points=加点（如 全攻/全谋/全速/全防/半攻半谋）；troop=兵种（如 轻骑兵/重步兵/弩兵/长弓兵/死士/禁卫）；traits=兵种特性数组（如 ["地利","迂回"]）；treasure=宝物（可含词条前缀，如 "英勇彤素"）；affix=宝物词条（单独时）；chenshou=陈寿特性名。
铁律：图上看不清、或该项根本没有的字段一律填 null，绝不猜、绝不脑补。traits 没有就 []。
示例：{"type":"config","heroes":[{"name":"张辽","points":"全攻","troop":"轻骑兵","traits":["疾行","出奇"],"treasure":null,"affix":null,"chenshou":null,"pos":"大营"}]}
非 config 输出：{"type":"portrait"}（或 comic / other）`;

interface RawRec {
  type: string;
  heroes?: Array<Record<string, unknown>>;
  at: string;
  model: string;
}

async function callVlm(imgPath: string): Promise<RawRec | null> {
  const b64 = readFileSync(imgPath).toString('base64');
  const body = {
    model: MODEL,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: PROMPT },
          { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${b64}` } },
        ],
      },
    ],
    stream: true,
  };
  const r = await fetch(wbUrl(), {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-workbuddy-mcp-context': wbContext(),
      authorization: `Bearer ${wbToken()}`,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(180_000),
  });
  if (!r.ok || !r.body) throw new Error(`VLM HTTP ${r.status}`);
  const text = await r.text();
  let content = '';
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t.startsWith('data:')) continue;
    const d = t.slice(5).trim();
    if (!d || d === '[DONE]') continue;
    try {
      const j = JSON.parse(d) as { choices?: Array<{ delta?: { content?: string } }> };
      content += j.choices?.[0]?.delta?.content ?? '';
    } catch {
      /* 坏行跳过 */
    }
  }
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(content);
  const bodyJson = (fenced ? fenced[1] : content).trim();
  const start = bodyJson.indexOf('{');
  const end = bodyJson.lastIndexOf('}');
  if (start < 0 || end <= start) return { type: 'other', at: new Date().toISOString(), model: MODEL };
  try {
    const j = JSON.parse(bodyJson.slice(start, end + 1)) as Record<string, unknown>;
    return { type: String(j.type ?? 'other'), heroes: (j.heroes as Array<Record<string, unknown>>) ?? undefined, at: new Date().toISOString(), model: MODEL };
  } catch {
    return null;
  }
}

async function doExtract(): Promise<void> {
  if (!(wbUrl() && wbToken() && wbContext())) {
    console.error('缺 WORKBUDDY_VLM_* 三件套环境变量（url/token/context），VLM 通道不可用');
    process.exit(1);
  }
  const raw: Record<string, RawRec> = existsSync(RAW_OUT)
    ? JSON.parse(readFileSync(RAW_OUT, 'utf8'))
    : {};
  const LIMIT = Number(arg('limit', '0')) || 0;
  const CONC = Number(arg('conc', '4')) || 4;

  // 收集图片清单（manifest.json 驱动；kb 以磁盘实测为准 —— manifest 的 kb 可能为 null）
  const imgs: string[] = [];
  for (const dir of readdirSync(EVIDENCE)) {
    const mf = `${EVIDENCE}/${dir}/manifest.json`;
    if (!existsSync(mf)) continue;
    const m = JSON.parse(readFileSync(mf, 'utf8')) as { images?: Array<{ file: string }> };
    for (const im of m.images ?? []) {
      if (!im.file || !existsSync(im.file)) continue;
      if (statSync(im.file).size >= 25 * 1024) imgs.push(im.file);
    }
  }
  const todo = imgs.filter((f) => !raw[f]);
  console.log(`图片总数 ${imgs.length}，已有结果 ${imgs.length - todo.length}，待识别 ${todo.length}${LIMIT ? `（限 ${LIMIT}）` : ''}`);
  const queue = todo.slice(0, LIMIT || undefined);

  let done = 0,
    okType = 0,
    fail = 0;
  const t0 = Date.now();

  const worker = async (): Promise<void> => {
    for (;;) {
      const f = queue.shift();
      if (!f) return;
      try {
        const rec = await callVlm(f);
        if (rec) {
          raw[f] = rec;
          if (rec.type === 'config') okType++;
          done++;
        } else {
          fail++;
        }
      } catch (e) {
        fail++;
        console.error(`FAIL ${f} :: ${(e as Error).message}`);
        // 401 = WorkBuddy 会话凭据轮换，直接停，别空烧
        if (String((e as Error).message).includes('401')) {
          console.error('VLM 鉴权失败（401），终止。WorkBuddy 重启后 token 会轮换。');
          process.exit(2);
        }
      }
      if (done % 20 === 0 && done > 0) {
        const dt = (Date.now() - t0) / 1000;
        const eta = queue.length ? Math.round((dt / done) * queue.length) : 0;
        writeFileSync(RAW_OUT, JSON.stringify(raw, null, 0));
        console.log(`进度 ${done}（config=${okType} fail=${fail} 剩 ${queue.length}） ${dt.toFixed(0)}s  ETA ${eta}s`);
      }
    }
  };
  await Promise.all(Array.from({ length: CONC }, () => worker()));
  writeFileSync(RAW_OUT, JSON.stringify(raw, null, 0));
  console.log(`完成：config=${okType} 非配置=${done - okType} 解析失败=${fail}，耗时 ${((Date.now() - t0) / 1000).toFixed(0)}s → ${RAW_OUT}`);
}

/* ================================================================
 * build：校验 + 聚合 + 生成 gear_vlm.ts
 * ================================================================ */
interface Sighting {
  file: string;
  hero: string;
  points?: string;
  troop?: string;
  traits?: string[];
  treasure?: { name: string; affix?: string };
  chenshou?: string;
  pos?: string;
  teammates: string[];
}

/** ds 文章 24hex id 抽取 */
const dsId = (u: string): string | null => /article\/([0-9a-f]{24})/.exec(u)?.[1] ?? null;

/** lineup.source → 文章 id 集合（直连 URL 优先，书名号标题走 resolveTitle 兜底） */
function lineupArticles(source: string): string[] {
  const out = new Set<string>();
  for (const u of String(source ?? '').match(/https?:\/\/[^\s）)]+/g) ?? []) {
    const id = dsId(u);
    if (id) out.add(id);
  }
  if (!out.size) {
    for (const m of String(source ?? '').matchAll(/《([^》]+)》/g)) {
      const link = resolveTitle(m[1]!.trim());
      const id = link.url ? dsId(link.url) : null;
      if (id) out.add(id);
    }
  }
  return [...out];
}

async function doBuild(): Promise<void> {
  const raw: Record<string, RawRec> = JSON.parse(readFileSync(RAW_OUT, 'utf8'));
  // articleId -> file -> rec
  const byArticle = new Map<string, Record<string, RawRec>>();
  for (const [file, rec] of Object.entries(raw)) {
    const m = /evidence\/([^/]+)\//.exec(file);
    if (!m) continue;
    const art = m[1]!;
    (byArticle.get(art) ?? byArticle.set(art, {}).get(art)!)[file] = rec;
  }

  // 规范化 + 按文章×武将聚合
  // art -> hero -> { fields, sightings }
  interface Agg {
    points?: { v: string; n: number };
    troop?: { v: string; n: number };
    traits?: { v: string[]; n: number };
    treasure?: { v: { name: string; affix?: string }; n: number };
    chenshou?: { v: string; n: number };
    pos?: { v: string; n: number };
    teammates: Set<string>;
    conflicts: string[];
    files: Set<string>;
  }
  const agg = new Map<string, Map<string, Agg>>();
  const bump = <T,>(cur: { v: T; n: number } | undefined, v: T, key: string, conflicts: string[]): { v: T; n: number } => {
    if (!cur) return { v, n: 1 };
    if (JSON.stringify(cur.v) === JSON.stringify(v)) return { v: cur.v, n: cur.n + 1 };
    conflicts.push(key);
    return cur; // 冲突保留先到的，但整格后面会被丢
  };
  let sightingTotal = 0;
  for (const [file, rec] of Object.entries(raw)) {
    const m = /evidence\/([^/]+)\//.exec(file);
    if (!m || rec.type !== 'config' || !Array.isArray(rec.heroes)) continue;
    const art = m[1]!;
    if (!agg.has(art)) agg.set(art, new Map());
    const artMap = agg.get(art)!;
    // 先收集本图所有武将（做队友集）
    const normed = rec.heroes
      .map((h) => ({ hero: normHero(String(h.name ?? '')), h, pos: h.pos ? String(h.pos) : undefined }))
      .filter((x) => x.hero) as Array<{ hero: string; h: Record<string, unknown>; pos?: string }>;
    if (!normed.length) continue;
    for (const { hero, h, pos } of normed) {
      sightingTotal++;
      const a = artMap.get(hero) ?? { teammates: new Set<string>(), conflicts: [], files: new Set<string>() };
      a.files.add(file);
      for (const t of normed) if (t.hero !== hero) a.teammates.add(t.hero);
      const points = normPoints(h.points);
      if (points) a.points = bump(a.points, points, 'points', a.conflicts);
      const troop = normTroop(h.troop);
      if (troop) a.troop = bump(a.troop, troop, 'troop', a.conflicts);
      const traits = normTraits(h.traits);
      if (traits) a.traits = bump(a.traits, traits, 'traits', a.conflicts);
      const treasure = normTreasure(h.treasure ?? (h.treasure && h.affix ? `${String(h.affix)}${String(h.treasure)}` : h.affix));
      if (treasure) a.treasure = bump(a.treasure, treasure, 'treasure', a.conflicts);
      const cs = normChenshou(h.chenshou);
      if (cs) a.chenshou = bump(a.chenshou, cs, 'chenshou', a.conflicts);
      if (pos) a.pos = bump(a.pos, pos, 'pos', a.conflicts);
      artMap.set(hero, a);
    }
  }

  // lineup → 文章锚定 → 生成条目
  const gear: Record<string, Record<string, unknown>> = {};
  const fills: Array<{ id: string; slot: number; hero: string; fields: string[]; art: string; note: string }> = [];
  const skipped: Array<{ id: string; slot: number; hero: string; why: string }> = [];
  const artToLineups = new Map<string, string[]>();
  for (const l of OFFICIAL_LINEUPS) {
    for (const art of lineupArticles(l.source)) {
      const arr = artToLineups.get(art) ?? [];
      arr.push(l.id);
      artToLineups.set(art, arr);
    }
  }

  for (const l of OFFICIAL_LINEUPS) {
    const arts = lineupArticles(l.source);
    for (let i = 0; i < 3; i++) {
      const slot = l.slots[i];
      const hero = slot.name;
      let best: { art: string; a: Agg; why: string } | null = null;
      for (const art of arts) {
        const artMap = agg.get(art);
        const a = artMap?.get(hero);
        if (!a) continue;
        const lineupsOfArt = artToLineups.get(art) ?? [];
        if (lineupsOfArt.length > 1) {
          // 多队共文：队友锚定（ sighting 的队友 ∩ 本队其他将 ≥1）
          const others = l.slots.filter((_, j) => j !== i).map((s) => s.name);
          const overlap = [...a.teammates].filter((t) => others.includes(t));
          if (!overlap.length) {
            skipped.push({ id: l.id, slot: i, hero, why: `多队共文(${lineupsOfArt.length}队)且队友锚不上` });
            continue;
          }
          best = { art, a, why: `队友锚定:${overlap.join('/')}` };
          break;
        }
        best = { art, a, why: '单队独占文' };
        break;
      }
      if (!best) continue;
      const { a, why } = best;
      if (a.conflicts.length) {
        skipped.push({ id: l.id, slot: i, hero, why: `字段冲突(${[...new Set(a.conflicts)].join(',')})` });
      }
      const fields: Record<string, unknown> = {};
      if (a.points && !a.conflicts.includes('points')) fields.points = a.points.v;
      if (a.troop && !a.conflicts.includes('troop')) fields.troop = a.troop.v;
      if (a.traits && !a.conflicts.includes('traits')) fields.traits = a.traits.v.slice();
      if (a.treasure && !a.conflicts.includes('treasure')) fields.treasure = { ...a.treasure.v };
      if (a.chenshou && !a.conflicts.includes('chenshou')) fields.chenshou = a.chenshou.v;
      if (!Object.keys(fields).length) continue;
      const key = `${l.id}#${i}`;
      gear[key] = fields;
      fills.push({
        id: l.id,
        slot: i,
        hero,
        fields: Object.keys(fields),
        art: best.art,
        note: `${why} · 图证 ${a.files.size} 张`,
      });
    }
  }

  /* ---------- 产出 ---------- */
  const header = `/**
 * ⚠️ 由 npm run teams:gear:vlm（scripts/fill_gear_vlm.mts build）生成，别手改。
 * OCR 识图层：攻略配置截图里抽出来的「加点/兵种/特性/宝物/陈寿」，key = \`\${lineupId}#\${槽位}\`。
 * 优先级最低（手写 > gear_auto 文本 > gear_blocks 分块 > 本层），只补前面都空着的格。
 * 每个条目都过词表白名单 + 同文章同将冲突检测 + 多队共文队友锚定；认不准的不进来。
 */
import type { GearAuto } from './gear_auto';

export const GEAR_VLM: Record<string, GearAuto> = ${JSON.stringify(gear, null, 1)};
`;
  writeFileSync(TS_OUT, header.replace(/\uFFFD/g, ''));

  const coverage = {
    articlesWithConfig: [...agg.values()].filter((m) => m.size > 0).length,
    sightings: sightingTotal,
    heroesSeen: [...agg.values()].reduce((s, m) => s + m.size, 0),
    slotsFilled: fills.length,
    fieldsFilled: fills.reduce((s, f) => s + f.fields.length, 0),
    byField: fills.reduce<Record<string, number>>((acc, f) => {
      for (const k of f.fields) acc[k] = (acc[k] ?? 0) + 1;
      return acc;
    }, {}),
    skipped: skipped.length,
  };
  writeFileSync(
    REPORT_OUT,
    JSON.stringify({ generatedAt: new Date().toISOString(), model: MODEL, coverage, fills, skipped }, null, 1),
  );
  console.log(`识图聚合完成：填 ${fills.length} 格 / ${coverage.fieldsFilled} 字段（${JSON.stringify(coverage.byField)}），跳过 ${skipped.length}（锚不上/冲突）`);
  console.log(`→ ${TS_OUT}\n→ ${REPORT_OUT}`);
}

if (cmd === 'extract') await doExtract();
else if (cmd === 'build') await doBuild();
else {
  console.error('用法：npx tsx scripts/fill_gear_vlm.mts extract|build');
  process.exit(1);
}
