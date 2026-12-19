/**
 * 藏宝阁「一键抓取」武将 + 战法清单
 * ---------------------------------------------------------------------------
 * 用法：
 *   npx tsx scripts/cbg_fetch.mts "<完整分享链接或 ordersn>" [--serverid=1] [--all]
 *   npx tsx scripts/cbg_fetch.mts 202611131302116-1-9PHZ0MUZV12B1L
 *
 * 接口事实（2026-12-05 实测，别再重复试错）：
 *   - `GET /cgi/api/get_equip_detail?client_type=web&serverid=<n>&ordersn=<sn>`
 *     → **完全免登录**，返回 `{status:1, equip:{...}}`，数据在 `equip.equip_desc`（JSON 字符串）
 *   - `client_type=h5` 同一接口 → `{"status":2,"status_code":"SESSION_TIMEOUT"}`（要登录），别用
 *   - 链接形态 `/cgi/mweb/equip/<serverid>/<ordersn>`，ordersn 形如 `202611131302116-1-9PHZ0MUZV12B1L`
 *
 * 产出（`_out_cbg/<ordersn>/`）：
 *   - `raw.json`    原始接口响应（留档，别丢）
 *   - `box.json`    AdvisorBox 可直接吃的 `{heroIds, skillIds, unmatched, meta}`（id 是库内 id）
 *   - `detail.json` 逐将明细（红度/觉醒/星级/cost/兵种）+ 逐战法明细（类型/研习/描述）
 *   - `report.md`   人读清单
 *
 * 对齐口径（确定性，不做推断）：
 *   - 武将：cbg `hero_id`（官方 id）→ `scripts/_official_hero.json`（947 条官方表）取 name/is_sp_card/quality
 *     → `web/data/heroes.json` 按 name + sp 标记 + cost 唯一命中；多候选**列进 unmatched**，不静默挑
 *   - 战法：cbg `name`（官方名）→ `SKILL_REGISTRY` 唯一 name 命中；重名进 unmatched
 *   - 四星及以下**不进池**（`--all` 才连四星一起打印，仍不进 box）
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SKILL_REGISTRY } from '../src/data/skills';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const OUT_ROOT = path.join(ROOT, '_out_cbg');

interface CbgCard {
  name: string;
  hero_id: number;
  icon_hero_id: number;
  quality: number;
  advance_num: number;
  awake_state: number;
  policy_awake_state: number;
  cost: number;
  hero_type: number;
  hero_type_availible: number[];
  hit_range: number;
  country: number;
  is_season_card: number;
  season: string;
  is_support: boolean;
}
interface CbgSkill {
  skill_id: number;
  name: string;
  skill_info: string[];
  skill_type: number;
  research_progress: number;
  season: number;
}

// ─────────────────────────── 参数解析 ───────────────────────────

const argv = process.argv.slice(2);
const argOf = (k: string): string | undefined => {
  const hit = argv.find((a) => a.startsWith(`--${k}=`));
  return hit ? hit.slice(k.length + 3) : undefined;
};
const flag = (k: string): boolean => argv.includes(`--${k}`);
const rawArg = argv.find((a) => !a.startsWith('--'));
if (!rawArg) {
  console.error('用法: npx tsx scripts/cbg_fetch.mts "<链接或 ordersn>" [--serverid=1] [--all]');
  process.exit(1);
}

/** 从分享链接里抠 ordersn —— 链接带一堆追踪参数，只认这段 */
function parseOrdersn(input: string): string {
  const m = input.match(/(\d{8,}-\d+-\w+)/);
  if (!m) throw new Error(`认不出 ordersn：${input}`);
  return m[1];
}
const ordersn = parseOrdersn(rawArg);
const serverid = argOf('serverid') ?? rawArg.match(/\/equip\/(\d+)\//)?.[1] ?? '1';

// ─────────────────────────── 取数 ───────────────────────────

const API = `https://stzb.cbg.163.com/cgi/api/get_equip_detail?client_type=web&serverid=${serverid}&ordersn=${ordersn}`;

async function fetchDetail(): Promise<any> {
  const res = await fetch(API, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36',
      Referer: `https://stzb.cbg.163.com/cgi/mweb/equip/${serverid}/${ordersn}`,
      Accept: 'application/json, text/plain, */*',
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const j: any = await res.json();
  if (j.status !== 1) throw new Error(`接口返回 status=${j.status} ${j.msg ?? ''}（h5 通道要登录，web 通道不用）`);
  return j;
}

// ─────────────────────────── 数据表 ───────────────────────────

const official: any[] = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/_official_hero.json'), 'utf8'));
const heroLib: any[] = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/data/heroes.json'), 'utf8'));
const officialById = new Map<number, any>();
for (const o of official) officialById.set(Number(o.hero_id), o);

const libByName = new Map<string, any[]>();
for (const h of heroLib) {
  const arr = libByName.get(h.name) ?? [];
  arr.push(h);
  libByName.set(h.name, arr);
}

const skillReg = SKILL_REGISTRY as any;
const skillByName = new Map<string, string[]>();
for (const id of Object.keys(skillReg)) {
  const n = skillReg[id].name as string;
  const arr = skillByName.get(n) ?? [];
  arr.push(id);
  skillByName.set(n, arr);
}

/** 官方 country 码 → 库内 faction（实测：1汉/2魏/3蜀/4吴/5群/6晋） */
const COUNTRY_FACTION: Record<number, string> = { 1: '汉', 2: '魏', 3: '蜀', 4: '吴', 5: '群', 6: '晋' };

/** cbg/官方 season 码 → 人读 */
const SEASON_LABEL: Record<string, string> = {
  N: '普通',
  S2: 'S2',
  S3: 'S3',
  S4: 'S4',
  SP: 'SP',
  XP: 'XP',
};
const seasonOf = (s: string | undefined): string => SEASON_LABEL[String(s ?? 'N')] ?? String(s ?? '?');

/**
 * 非武将卡（百家争鸣 / 器械 / 侍从那套系统卡）：官方表里也有，但 cost 记 100（=10.0），
 * 库内 heroes.json 不收录。名字名单兜住 cost 不规范的（麦子 140003 cost=20）。
 */
const NON_HERO_NAMES = new Set(['侍卫', '百家纵横', '麦子', '女侍从', '男侍从']);

// ─────────────────────────── 对齐 ───────────────────────────

type HeroHit = { name: string; libId: string | null; note: string; nonHero: boolean };

/** 库内 id 与官方 hero_id 是否同一版：h479 ↔ 100479、h15 ↔ 100015、h3 ↔ 130003、h102007 ↔ 102007 */
function idTailOf(libId: string, oid: string): boolean {
  const m = /^h(\d+)$/.exec(libId);
  if (!m) return false; // 拼音 id（h21/h30）没有数字可比 → 不算命中，留给后面几级判据
  const n = Number(m[1]);
  return n === Number(oid) || n === Number(oid.slice(2));
}

/**
 * cbg 卡 → 库内武将 id。
 * 判据链（依次收窄，绝不猜）：
 *   ① 官方表 hero_id 不存在 / cost≥10 / 系统卡名单 → **非武将**（侍卫、百家纵横、麦子）
 *   ② 候选池 = 库内「名」「XP名」「SP名」三路（cbg 只写「孟获」，库内叫「XP孟获」）
 *   ③ **SP 归属**：官方 is_sp_card 是权威，库内对应条目 tags 带 sp（赵云 → SP赵云=h102001）
 *   ④ **官方 id 对齐**（决定性）：库内 h479 就是官方 100479
 *   ⑤ 阵营（country 1汉/2魏/3蜀/4吴/5群）→ ⑥ 星级 → ⑦ cost
 * 星级不符 / 仍多候选 → libId=null 进待确认（宁可空着，也不错配一个版本）；id 不符但版本唯一 → 给 id 并标「版本存疑」
 */
function matchHero(c: CbgCard): HeroHit {
  const off = officialById.get(Number(c.hero_id)) ?? officialById.get(Number(c.icon_hero_id));
  if (!off) return { name: c.name, libId: null, note: '官方表无此 id（系统卡）', nonHero: true };
  if (NON_HERO_NAMES.has(off.name) || Number(off.cost) >= 100) {
    return { name: off.name, libId: null, note: '系统卡（cost10/百家）', nonHero: true };
  }
  const name: string = off.name;
  const oid = String(off.hero_id);
  const seen = new Set<string>();
  let pool = [name, `XP${name}`, `SP${name}`]
    .flatMap((n) => libByName.get(n) ?? [])
    .filter((h) => (seen.has(h.id) ? false : (seen.add(h.id), true)));
  if (pool.length === 0) return { name, libId: null, note: '库内无此名', nonHero: false };

  const steps: string[] = [];
  const isSp = Number(off.is_sp_card) === 1;
  const bySp = pool.filter((h) => (h.tags ?? []).includes('sp') === isSp);
  if (bySp.length >= 1 && bySp.length < pool.length) {
    pool = bySp; // SP 归属只作收窄依据，不写进备注（赛季列已能看出 SP/XP）
  }
  const idHits = pool.filter((h) => idTailOf(h.id, oid));
  if (idHits.length === 1) pool = idHits; // 官方 id 一击命中＝确定，无需备注
  if (pool.length > 1) {
    const faction = COUNTRY_FACTION[Number(off.country)];
    const byFaction = pool.filter((h) => h.faction === faction);
    if (byFaction.length >= 1 && byFaction.length < pool.length) {
      pool = byFaction;
      steps.push(`阵营${faction}`);
    }
  }
  if (pool.length > 1) {
    const byRarity = pool.filter((h) => String(h.rarity) === `${c.quality}星`);
    if (byRarity.length >= 1 && byRarity.length < pool.length) {
      pool = byRarity;
      steps.push(`${c.quality}星`);
    }
  }
  if (pool.length > 1) {
    const byCost = pool.filter((h) => Math.abs(Number(h.cost) - Number(c.cost)) < 0.05);
    if (byCost.length >= 1 && byCost.length < pool.length) {
      pool = byCost;
      steps.push('cost');
    }
  }
  if (pool.length !== 1) {
    return { name, libId: null, note: `同名未定(${pool.map((h) => h.id).join('/')})`, nonHero: false };
  }
  const h = pool[0];
  // 星级是硬门槛：库里没这一版（如 4 星太史慈）就不给 id
  if (String(h.rarity) !== `${c.quality}星`) {
    return { name, libId: null, note: `仅此版 ${h.id} 星级不符(${h.rarity})`, nonHero: false };
  }
  const notes = [...steps];
  // 只有数字 id 才能反证版本；拼音 id（h30/h21）是库内唯一版，不标存疑
  if (/^h\d+$/.test(h.id) && !idTailOf(h.id, oid)) notes.push(`版本存疑(库内仅${h.id},${h.mainSkillName})`);
  return { name, libId: h.id, note: notes.join('+'), nonHero: false };
}

function matchSkill(name: string): { id: string | null; note: string } {
  const ids = skillByName.get(name) ?? [];
  if (ids.length === 1) return { id: ids[0], note: '' };
  if (ids.length === 0) return { id: null, note: '库内无此战法' };
  return { id: null, note: `库内重名: ${ids.join('/')}` };
}

// ─────────────────────────── 主流程 ───────────────────────────

const raw = await fetchDetail();
const equip = raw.equip;
const desc = JSON.parse(equip.equip_desc || '{}');
const cards: CbgCard[] = desc.card ?? [];
const skills: CbgSkill[] = desc.skill ?? [];

const outDir = path.join(OUT_ROOT, ordersn);
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'raw.json'), JSON.stringify(raw, null, 1), 'utf8');

const SKILL_TYPE_LABEL: Record<number, string> = { 1: '被动', 2: '指挥', 3: '主动', 4: '追击' };

const heroRows = cards.map((c) => {
  const hit = matchHero(c);
  const off = officialById.get(Number(c.hero_id)) ?? officialById.get(Number(c.icon_hero_id));
  return {
    name: hit.name,
    cbgName: c.name,
    officialId: c.hero_id,
    libId: hit.libId,
    matchNote: hit.note,
    nonHero: hit.nonHero,
    quality: c.quality,
    season: seasonOf(c.season ?? off?.season),
    seasonRaw: c.season ?? off?.season ?? 'N',
    red: c.advance_num,
    awake: c.awake_state === 1,
    policyAwake: c.policy_awake_state === 1,
    cost: c.cost,
    hitRange: c.hit_range,
    faction: COUNTRY_FACTION[Number(c.country)] ?? '?',
    isSeason: c.is_season_card === 1,
  };
});

const skillRows = skills.map((s) => {
  const hit = matchSkill(s.name);
  return {
    name: s.name,
    skillId: s.skill_id,
    libId: hit.id,
    matchNote: hit.note,
    type: SKILL_TYPE_LABEL[s.skill_type] ?? s.skill_info?.[2] ?? '?',
    research: s.research_progress,
    desc: s.skill_info?.[1] ?? '',
    target: s.skill_info?.[6] ?? '',
  };
});

const realHeroes = heroRows.filter((h) => !h.nonHero);
const specialCards = heroRows.filter((h) => h.nonHero);
const fiveHeroes = realHeroes.filter((h) => h.quality === 5);
const fourHeroes = realHeroes.filter((h) => h.quality === 4);
const boxRows = fiveHeroes.filter((h) => h.libId);
const boxSkills = skillRows.filter((s) => s.libId);

const box = {
  heroIds: [...new Set(boxRows.map((h) => h.libId as string))],
  skillIds: [...new Set(boxSkills.map((s) => s.libId as string))],
  unmatched: [
    ...fiveHeroes.filter((h) => !h.libId).map((h) => `将:${h.name}`),
    ...skillRows.filter((s) => !s.libId).map((s) => `法:${s.name}`),
  ],
  meta: { at: Date.now(), images: 0, model: `cbg:${ordersn}` },
};

fs.writeFileSync(
  path.join(outDir, 'detail.json'),
  JSON.stringify(
    {
      ordersn,
      serverid,
      serverName: equip.server_name,
      season: desc.server_info ?? desc.season_info,
      price: equip.price,
      title: equip.format_equip_name ?? equip.equip_name,
      tenure: desc.tenure,
      heroes: heroRows,
      skills: skillRows,
    },
    null,
    1
  ),
  'utf8'
);
fs.writeFileSync(path.join(outDir, 'box.json'), JSON.stringify(box, null, 1), 'utf8');

// ─────────────────────────── 人读报告 ───────────────────────────

const heroLine = (h: (typeof heroRows)[number]) =>
  `| ${h.name} | ${h.faction} | ${h.season} | ${h.quality}★ | ${h.red}红 | ${h.awake ? '觉醒' : '—'} | ${h.cost} | ${h.libId ?? '**未匹配**'} | ${h.matchNote || ''} |`;
const md: string[] = [];
md.push(`# 藏宝阁账号武将 / 战法清单\n`);
md.push(`- ordersn: \`${ordersn}\`  区服: ${equip.area_name ?? equip.server_name ?? serverid}（serverid ${serverid}）  赛季: ${desc.server_info ?? '?'}`);
md.push(`- 标价: ¥${equip.price}  ${equip.status_desc ?? ''}${equip.desc_sumup_short ? `  官方摘要: ${equip.desc_sumup_short}` : ''}`);
md.push(`- 五星 ${fiveHeroes.length} 张 / 四星 ${fourHeroes.length} 张；战法 ${skillRows.length} 个；系统卡 ${specialCards.length} 张（${[...new Set(specialCards.map((s) => s.name))].join('、') || '无'}）`);
if (equip.desc_sumup_short) {
  const offFive = Number((equip.desc_sumup_short.match(/(\d+)\s*张五星/) ?? [])[1] ?? NaN);
  if (Number.isFinite(offFive)) {
    const sysFive = specialCards.filter((s) => s.quality === 5).length;
    md.push(`- 官方摘要五星 ${offFive} 张 ＝ 真武将 ${fiveHeroes.length} ＋ 系统卡 ${sysFive}，${offFive === fiveHeroes.length + sysFive ? '**对得上**' : '⚠ 对不上，需复核'}`);
  }
}const seasonTally = (rows: typeof heroRows) => {
  const t: Record<string, number> = {};
  for (const h of rows) t[h.season] = (t[h.season] ?? 0) + 1;
  return Object.entries(t).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' / ');
};
const factionTally = (rows: typeof heroRows) => {
  const order = ['魏', '蜀', '吴', '群', '汉', '晋', '?'];
  const t: Record<string, number> = {};
  for (const h of rows) t[h.faction] = (t[h.faction] ?? 0) + 1;
  return order.filter((k) => t[k]).map((k) => `${k} ${t[k]}`).join(' / ');
};
md.push(`- 五星赛季构成：${seasonTally(fiveHeroes)}`);
md.push(`- box 对齐：武将 ${box.heroIds.length}/${fiveHeroes.length}，战法 ${box.skillIds.length}/${skillRows.length}，待确认 ${box.unmatched.length}`);
md.push(`\n## 五星武将（${fiveHeroes.length} 张 / ${box.heroIds.length} 个唯一版本）\n`);
md.push('| 武将 | 阵营 | 赛季 | 星级 | 红度 | 状态 | cost | 库内id | 备注 |\n|---|---|---|---|---|---|---|---|---|');
for (const h of [...fiveHeroes].sort((a, b) => b.red - a.red || a.faction.localeCompare(b.faction) || a.name.localeCompare(b.name)))
  md.push(heroLine(h));
const suspicious = realHeroes.filter((h) => (h.matchNote ?? '').includes('存疑') || (h.matchNote ?? '').includes('不符'));
if (suspicious.length) {
  md.push(`\n## 对齐存疑（${suspicious.length}）\n`);
  md.push('库里缺这一版，给的是最接近版本 —— 配将时按低置信处理：');
  for (const h of suspicious) md.push(`- **${h.name}** ${h.quality}★ → \`${h.libId ?? '未给'}\`：${h.matchNote}`);
}
md.push(`\n## 战法（${skillRows.length}）\n`);
md.push('| 战法 | 类型 | 研习 | 库内id | 备注 |\n|---|---|---|---|---|');
for (const s of skillRows) md.push(`| ${s.name} | ${s.type} | ${s.research}% | ${s.libId ?? '**未匹配**'} | ${s.matchNote || ''} |`);
if (flag('all')) {
  md.push(`\n## 四星武将（${fourHeroes.length}，不进配将池）\n`);
  md.push(`- 赛季构成：${seasonTally(fourHeroes)}`);
  md.push('| 武将 | 阵营 | 赛季 | 红度 | 觉醒 | cost | 库内id |\n|---|---|---|---|---|---|---|');
  for (const h of fourHeroes) md.push(`| ${h.name} | ${h.faction} | ${h.season} | ${h.red} | ${h.awake ? '觉醒' : '—'} | ${h.cost} | ${h.libId ?? '未匹配'} |`);
}
fs.writeFileSync(path.join(outDir, 'report.md'), md.join('\n'), 'utf8');

// ─────────────────────────── 控制台摘要 ───────────────────────────

console.log(`ordersn ${ordersn} · ${equip.server_name ?? serverid} · ¥${equip.price}`);
console.log(`五星武将 ${fiveHeroes.length}（对齐 ${box.heroIds.length}）｜战法 ${skillRows.length}（对齐 ${box.skillIds.length}）`);
console.log(`五星赛季：${seasonTally(fiveHeroes)}`);
console.log(`五星阵营：${factionTally(fiveHeroes)}`);
console.log(`待确认 ${box.unmatched.length}: ${box.unmatched.slice(0, 12).join(', ')}${box.unmatched.length > 12 ? ' …' : ''}`);
console.log(`输出 → ${outDir}`);
