/**
 * 攻略先验 → 配方库批量转换（`npm run teams:build`）
 * ---------------------------------------------------------------------------
 * 把 `lineups.ts` 的 140 条人工整理先验，转成 `web/data/teams/recipes.json`
 * 的 schema。手写过的 recipe（带 core 标注 / evidence）作为**覆盖层**，不丢。
 *
 * 自动能做到的：
 *   · slots / heroIds / 战法候选链 → peer
 *   · source 串 → guideIds（走 sourceLinks 的标题解析，能命中就给 url）
 *   · notes 里的「下替：A→B，C→D」「替换：…」「变种：…」→ heroAlt / skillAlt
 *   · 战法格数 > 2 → skillPick: 2（游戏每个武将只有 2 个战法位）
 *
 * 自动做不到、必须人标的：
 *   · `role: core` —— 机器不知道哪本是立队支点，一律 normal；
 *     手写层里标过的保留。宁可少标，也不乱标。
 *   · `evidence` 原文摘句 —— 自动层给不出来，只把 note 原文串塞进 notes。
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

import { HEROES } from '../web/heroes';
import { SKILL_REGISTRY } from '../src/data/skills';
import { TREASURES } from '../src/data/treasures';
import { OFFICIAL_LINEUPS, type LineupSlot } from './advisor/lineups';
import { resolveTitle } from './lib/sourceLinks';
import { LINEUP_ALIASES } from './advisor/lineupAlias';
import { DUP_SKILL_OK_RECIPES } from './lib/recipeSolver';

/** 养成字段正文补录表（_scan/field_extract.mts 抽取 → _scan/field_backfill_build.mts 终检生成） */
const FIELD_BACKFILL: Record<string, { hero: string; points?: string; troop?: string; treasure?: string; chenshou?: string; traits?: string; src?: string }> =
  existsSync('_scan/field_backfill.json')
    ? (JSON.parse(readFileSync('_scan/field_backfill.json', 'utf8')).fields ?? {})
    : {};

const OUT = 'web/data/teams/recipes.json';
const HANDCRAFTED = 'web/data/teams/recipes.hand.json';

/* ---------- 名称表 ---------- */
const heroNameToIds = new Map<string, string[]>();
for (const h of HEROES as Array<Record<string, unknown>>) {
  const nm = String(h.name ?? '').trim();
  if (!nm) continue;
  const arr = heroNameToIds.get(nm) ?? [];
  arr.push(String(h.id));
  heroNameToIds.set(nm, arr);
}
const heroIdToName = new Map<string, string>(
  (HEROES as Array<Record<string, unknown>>).map((h) => [String(h.id), String(h.name ?? '')]),
);
const heroCost = new Map<string, number>(
  (HEROES as Array<Record<string, unknown>>).map((h) => [String(h.id), Number(h.cost ?? 0)]),
);

/**
 * 统帅上限（2026-12-01 用户口径：超 10C 的口径统一，别再放 11C）。
 *
 *   配方硬上限 10C，无豁免。真实配置就 >10C 的队（如李儒太监·程昱版 11C）一律不出库。
 *   （曾经的「库缺版本名义虚高」豁免随 img_6aa3651f_44 曹纯修正一并删除，2026-12-02。）
 */
const COST_CAP = 10;
const skillNameToId = new Map<string, string>();
for (const [id, v] of Object.entries(SKILL_REGISTRY as unknown as Record<string, { name?: string }>)) {
  const nm = String(v?.name ?? '').trim();
  if (nm && !skillNameToId.has(nm)) skillNameToId.set(nm, id);
}
const skillIdToName = new Map<string, string>(
  Object.entries(SKILL_REGISTRY as unknown as Record<string, { name?: string }>).map(([k, v]) => [k, String(v?.name ?? k)]),
);

/** 攻略里的俗称 → 库内名（这些是 lineups 里已经约定俗成的写法） */
const HERO_ALIAS: Record<string, string> = {
  鬼吕: '吕布',
  汉荀: '荀彧',
  汉荀彧: '荀彧',
  魏贾: '贾诩',
  魏贾诩: '贾诩',
  晋懿: '司马懿',
  XP司马懿: '司马懿',
  晋司马懿: '司马懿',
  皇甫: '皇甫嵩',
  懿: '司马懿',
};
const SKILL_ALIAS: Record<string, string> = {
  众谋: '众谋不懈',
  河内: '河内世泽',
  神兵: '神兵天降',
  大赏: '大赏三军',
  反计: '反计之策',
  战必: '战必断金',
  磐阵: '磐阵善守',
  久战: '久战熟谋',
  一夫: '一夫当关',
  先驱: '先驱突击',
  先声: '先声夺人',
  望风: '望风而降',
  绝水: '绝水遏敌',
  三术: '三术奇谋',
  垒实: '垒实迎击',
  潋众: '敛众定气',
  敛众: '敛众定气',
  避其: '避其锋芒',
  无心: '无心恋战',
  深谋: '深谋远虑',
  正始: '正始之变',
  三军: '三军之众',
  浑水: '浑水摸鱼',
  利兵: '利兵谋胜',
  风声: '风声鹤唳',
  焰焚: '焰焚箕轸',
  胜兵: '胜兵求战',
  胜敌: '胜敌益强',
  兵无: '兵无常势',
  诱敌: '诱敌深入',
  令无: '令无空悬',
  当阳: '当阳桥',
  面和: '面和心阋',
  桃园: '桃园结义',
  十面: '十面埋伏',
  火烧: '火烧连营',
  垒石: '垒实迎击',
};

const resolveHero = (raw: string): { name: string; ids: string[] } | null => {
  const nm = (HERO_ALIAS[raw] ?? raw).trim();
  const ids = heroNameToIds.get(nm);
  if (!ids?.length) return null;
  return { name: nm, ids };
};
const resolveSkill = (raw: string): { name: string; id: string } | null => {
  const nm = (SKILL_ALIAS[raw] ?? raw).trim();
  const id = skillNameToId.get(nm);
  if (id) return { name: nm, id };
  // 「将名+战法简称」句式（2026-12-02 修：「庞统深谋」「刘备敛众」「司马懿无心」）：
  // 剥掉开头的武将名再按简称/全名解析；剥完还解不出才算失败。
  for (const heroName of heroNameToIds.keys()) {
    if (raw.length > heroName.length && raw.startsWith(heroName)) {
      const rest = raw.slice(heroName.length).trim();
      const nm2 = (SKILL_ALIAS[rest] ?? rest).trim();
      const id2 = skillNameToId.get(nm2);
      if (id2) return { name: nm2, id: id2 };
    }
  }
  return null;
};

/* ---------- 原文排名自动回填（2026-12-03） ----------
 * 大神《必读：最新垒石体系排名（25队）——2026年1月素颜出版》
 *   https://ds.163.com/article/69703f8d4111131f305cb04c
 * 全榜 25 队都有梯队/名次/综合评分。按**三将组合**（排序后全等）精确匹配配方，
 * 命中即写进 recipe.rank —— 只抄原文梯队/名次/短评，不脑补、不跨榜推断。
 * 名归一只为对上：XP司马懿≈司马懿（垒石榜语境同一将）、汉董→董卓、鬼吕→吕布、关妹→关银屏、弓诸葛→诸葛亮。
 */
const RANK_ARTICLE = '大神《必读：最新垒石体系排名（25队）》';
const RANK_NAME_NORM: Record<string, string> = { XP司马懿: '司马懿', 汉董: '董卓', 鬼吕: '吕布', 关妹: '关银屏', 弓诸葛: '诸葛亮' };
const RANKED_TRIOS: Array<[string, string, string, string]> = [
  ['庞统', '刘备', '司马懿', 'T1 梯队第 1 位（综合评分 T1+，攻防一体）'],
  ['庞统', '程昱', '张机', 'T1 梯队第 2 位（综合评分 T1+，「胖鱼队」，满红综合妥妥 T1+）'],
  ['大乔', '张机', '鲁肃', 'T1 梯队第 3 位（战力 T1、综合因素 T1+，平民转型首选）'],
  ['陆逊', '张机', 'XP周瑜', 'T1 梯队第 4 位（综合评分 T1，打火机，前期强势后期乏力）'],
  ['赵云', '张机', '严颜', 'T1 梯队第 5 位（战法调整后起码有 T1 战力，强烈推荐）'],
  ['大乔', '张机', '司马懿', 'T1 梯队第 6 位（高红顶配才算 T1，大乔非常吃红）'],
  ['吕布', '张机', '袁术', 'T1 梯队第 7 位（综合评分 T1，用的人非常少）'],
  ['吕布', '貂蝉', '张机', 'T1 梯队第 8 位（有正始就 T1，没正始就 T1- 或 T2+）'],
  ['司马懿', '张机', '程昱', 'T1 梯队第 9 位（新战法避锐治气加持下战法力有 T1 水平）'],
  ['大乔', '张机', '孙权', 'T1 梯队第 10 位（T1 守门员）'],
  ['司马懿', '贾充', '羊祜', 'T1 梯队第 11 位（综合评分 T1-，局限太多、占用司马懿、难红）'],
  ['甘宁', '司马炎', '孙权', 'T1 梯队第 12 位（综合评分 T1-，吃战法不吃红度，及锋/正始核心无法替换）'],
  ['司马懿', '贾充', '于禁', 'T1 梯队第 13 位（综合评分 T1-，吃红度吃武将，大佬的玩具）'],
  ['张飞', '诸葛亮', '孙权', 'T1 梯队第 14 位（综合评分 T1-，吃宝物、腾蛇一定要有）'],
  ['大乔', '程昱', '张机', 'T2 梯队第 15 位（综合评分 T2+，白板游戏体验为 0）'],
  ['庞统', '刘备', '董卓', 'T2 梯队第 16 位（综合评分 T2+，只能驻守；汉董可用周泰下替）'],
  ['吕布', '张机', '魏延', 'T2 梯队第 17 位（综合评分 T2-T2+）'],
  ['SP赵云', '张机', 'SP姜维', 'T2 梯队第 18 位（综合评分 T2）'],
  ['陆抗', '张机', '周泰', 'T2 梯队第 19 位（综合评分 T2，新版龟壳队）'],
  ['庞统', '刘备', '司马炎', 'T2 梯队第 20 位（综合评分 T2）'],
  ['庞统', '刘备', '严颜', 'T2 梯队第 21 位（综合评分 T2，配置太高浪费反计）'],
  ['关银屏', '张机', '严颜', 'T2 梯队第 22 位（综合评分 T2 左右）'],
  ['陆抗', '张机', '皇甫嵩', 'T2 梯队第 23 位（综合评分 T2，除恶务尽太难抽）'],
  ['大乔', '张机', '张昭', 'T2 梯队第 24 位（综合评分 T2-）'],
  ['孙权', '大乔', '严颜', 'T2 梯队第 25 位（综合评分 T2-/T3 左右）'],
];
const rankByTrio = new Map(
  RANKED_TRIOS.map(([a, b, c, desc]) => [
    [a, b, c].map((x) => RANK_NAME_NORM[x] ?? x).sort().join('|'),
    `${RANK_ARTICLE} ${desc}`,
  ]),
);
/** 三将组合 → 原文排名（未命中返回 null；手写层已给 rank 的优先，不覆盖） */
function rankOfHeroNames(names: string[]): string | null {
  const key = names.map((x) => RANK_NAME_NORM[x] ?? x).sort().join('|');
  return rankByTrio.get(key) ?? null;
}

/* ---------- 队伍别名（只从攻略原文抄，查不到留空） ---------- */
const TEAM_ALIASES = (JSON.parse(readFileSync('web/data/guides/team_aliases.json', 'utf8')) as {
  aliases: Array<{ alias: string; heroes: string[]; tier?: number; sources?: unknown[] }>;
}).aliases;
const aliasByNames = new Map<string, { alias: string; tier: number }>();
for (const a of TEAM_ALIASES) {
  if (a.heroes.length !== 3) continue;
  const key = [...a.heroes].sort().join('|');
  const tier = a.tier ?? 9;
  const prev = aliasByNames.get(key);
  if (!prev || tier < prev.tier) aliasByNames.set(key, { alias: a.alias, tier });
}
function aliasOfRecipe(rawId: string, ids: string[]): string | null {
  const byTrio = aliasOfHeroIds(ids);
  if (byTrio) return byTrio;
  // 手写 11 队的黑话（lineupAlias.ts，日志注明全部有攻略出处）
  return LINEUP_ALIASES[rawId]?.[0] ?? null;
}
function aliasOfHeroIds(ids: string[]): string | null {
  const names = ids.map((id) => heroIdToName.get(id) ?? id);
  return aliasByNames.get([...names].sort().join('|'))?.alias ?? null;
}

/* ---------- 出处 → guide ---------- */
interface Guide {
  title: string;
  url?: string;
  site?: string;
  date?: string;
  [k: string]: unknown;
}
const guides: Record<string, Guide> = {};
/** 标题（规范化前后都认）→ guideId */
const guideByTitle = new Map<string, string>();

function guideIdOf(title: string, url?: string): string {
  const known = guideByTitle.get(title);
  if (known) return known;
  // guideId 用 url 里的文章 id 前 8 位；没有 url 就用标题哈希
  let id: string;
  if (url) {
    const m = /article\/([0-9a-f]{8})/.exec(url);
    id = `g_ds_${m?.[1] ?? url.replace(/\W/g, '').slice(-8)}`;
  } else {
    let h = 0;
    for (const ch of title) h = (h * 31 + ch.codePointAt(0)!) | 0;
    id = `g_x_${(h >>> 0).toString(36)}`;
  }
  // 同 id 撞了不同标题 → 加后缀
  let final = id;
  let n = 2;
  while (guides[final] && guides[final]!.title !== title) final = `${id}_${n++}`;
  if (!guides[final]) {
    guides[final] = { title, ...(url ? { url } : {}), site: url?.includes('ds.163.com') ? '大神' : '其他' };
    guideByTitle.set(title, final);
  }
  return final;
}

/* ---------- 从 notes 抠替换 ---------- */
interface ExtractedAlt {
  from: string;
  to: string;
  kind: 'peer' | 'downgrade';
  raw: string;
}

/**
 * 句型（按出现次数排）：
 *   「下替：鬼吕→关银屏/甘宁/大乔，张机→刘备/甄洛」  ← 主力
 *   「替换：庞统深谋→令无空悬；刘备敛众→三军之众」
 *   「变种：一骑当千→人中吕布，浑水摸鱼→妖术」
 *   「可以换：A→B」「可换：A→B」
 *
 * kind 判定**按原文用词**，不按我的判断：
 *   下替 / 没有 / 缺 → downgrade（原文自己说是降级）
 *   替换 / 变种 / 可以换 / 可换 → peer
 */
function extractAlts(notes: string[] | undefined): ExtractedAlt[] {
  if (!notes?.length) return [];
  const out: ExtractedAlt[] = [];
  // ⚠️ body 不能在 ；截断（2026-12-02 修）：「替换：庞统深谋→令无空悬；刘备敛众→三军之众」
  //   这种多组句式原来只抽出第一组，后面的组静默丢失。；交给下面的 pair split 处理。
  // ⚠️ head 别漏词（2026-12-02 修）：「平替：…」原来不在 head 表里，整条替换链静默不解析。
  const headRe = /(下替|平替|替换|变种|可以换|可换|没有[^：:]{0,12}|缺[^：:]{0,12})[：:]\s*([^。]+)/g;
  /** 括号保护切分：「曹纯→木鹿大王（曹彰撸铁，攻其+浑水）；令无空悬→击势」
   *  括号里的 ，;、 不算分隔符（2026-12-02 修，原来按字面切会把括号注释放进下一组）。 */
  const splitTop = (s: string): string[] => {
    const out: string[] = [];
    let depth = 0;
    let cur = '';
    for (const ch of s) {
      if (ch === '（' || ch === '(') depth += 1;
      else if (ch === '）' || ch === ')') depth = Math.max(0, depth - 1);
      if (depth === 0 && /[，,；;、]/.test(ch)) {
        if (cur.trim()) out.push(cur);
        cur = '';
        continue;
      }
      cur += ch;
    }
    if (cur.trim()) out.push(cur);
    return out;
  };
  for (const note of notes) {
    for (const m of note.matchAll(headRe)) {
      const word = m[1]!;
      const body = m[2]!;
      const kind: 'peer' | 'downgrade' = /下替|没有|缺/.test(word) ? 'downgrade' : 'peer';
      for (const pair of splitTop(body)) {
        const pm = /([^\s→→]+?)\s*(?:→|->)\s*([^\s→→]+)/.exec(pair);
        if (!pm) continue;
        // 类别式目标（「其他物理追击」「自选输出战法」）：不是具体战法，按「不编」口径不进替换链
        // （notes 原文照留在配方里，此处只是不生成解析不出的假告警）
        if (/其他|自选|任意/.test(pm[2]!)) continue;
        // 剥掉括号注释：「大乔（按实测胜率排）」→「大乔」
        const clean = (x: string): string => x.replace(/[（(][^）)]*[）)]/g, '').trim();
        out.push({ from: clean(pm[1]!), to: clean(pm[2]!), kind, raw: pair.trim() });
      }
    }
  }
  return out;
}

/* ---------- lineups → recipe ---------- */
/** 战法只有两种：攻略写的基本战法，和攻略给的平替/下替。不分「必备」。 */
interface RecipeSkill {
  name: string;
  ids: string[];
  peer?: Array<{ name: string; ids: string[]; kind: 'peer' | 'downgrade' }>;
  /** 开放槽：原文只给类别（「追击战法」「输出战法」），由玩家自选具体战法 */
  open?: string;
}
interface RecipeHeroAlt {
  name: string;
  ids: string[];
  kind: 'peer' | 'downgrade';
  rank?: number;
  note?: string;
}
interface RecipeSlot {
  pos: string;
  hero: { name: string; ids: string[] };
  skills: RecipeSkill[];
  skillPick?: number;
  heroAlt?: RecipeHeroAlt[];
  /** 以下四项是原文给的「养成配置」，只展示、不进引擎评分 —— 2026-11-30 加：
   *  用户指出《刘徽黄盖法刀全网最细攻略》里加点/兵种/特性/宝物/陈寿都写了，库里却丢了 */
  points?: string;
  troop?: string;
  traits?: string[];
  treasure?: { name: string; affix?: string };
  chenshou?: string;
}
interface Recipe {
  id: string;
  lineupKey: string;
  guideIds: string[];
  name: string;
  system?: string;
  section?: string;
  slots: RecipeSlot[];
  notes?: string[];
  evidence?: string;
  source?: string;
  /** 原文排名（攻略原文给出的梯队/名次，仅展示；见 lineups.ts OfficialLineup.rank） */
  rank?: string;
  [k: string]: unknown;
}

/**
 * 队内战法去重（同名战法默认只留一本）。
 *
 * 原始 `lineups.ts` 里有几处「大营和中军都带同一本」，默认按笔误处理：
 * 保留**先出现的**那本、去掉后面的，并把被去掉的打到 warning 里等人修源数据。
 *
 * ⚠️ 豁免表（2026-12-01 用户拍板）：下列两条**原文/配图就是双带**（非抄错）——
 *   · auto_lingdi_05：官网《分兵恐慌二连击》S1 阵容分享第 5 队，灵帝【连战】【火积】/ 曹彰【连战】【温酒斩将】
 *   · img_69241dd7_07：配图（部队阵容弹窗）蒋琬、贾充各带一本 B 级【安抚军心】
 * 双拆解同名战法游戏内合法（拆两本各带一本），引擎按原文放行，不报 warning。
 * （豁免表本体在 lib/recipeSolver.ts 的 DUP_SKILL_OK_RECIPES，求解器同用一份，防止两处漂移。）
 */
function dedupeSkills(slots: RecipeSlot[], id: string): void {
  const used = new Map<string, string>();
  for (const s of slots) {
    const keep: typeof s.skills = [];
    for (const sk of s.skills) {
      const sid = sk.ids[0];
      if (!sid) {
        keep.push(sk);
        continue;
      }
      const prev = used.get(sid);
      if (prev && !DUP_SKILL_OK_RECIPES.has(id)) {
        stats.dupSkills.push(`${id} ${prev} 与 ${s.pos} 都带「${sk.name}」→ 去掉 ${s.pos} 那本`);
        continue;
      }
      if (!prev) used.set(sid, s.pos);
      keep.push(sk);
    }
    s.skills = keep;
  }
}

const stats = {
  dupSkills: [] as string[],
  droppedHollow: [] as string[],
  droppedOverC: [] as string[],
  fieldBackfill: 0,
  total: 0,
  withGuide: 0,
  noGuide: 0,
  heroAlt: 0,
  skillPeer: 0,
  skillPool: 0,
  unresolvedHero: [] as string[],
  unresolvedSkill: [] as string[],
  altUnmatched: [] as string[],
};

const recipes: Recipe[] = [];

for (const l of OFFICIAL_LINEUPS) {
  const slotHeroIds = l.slots.map((s) => s.heroIds[0] ?? '');
  if (slotHeroIds.some((x) => !x)) continue;

  // ★ 统帅上限：真实配置 >10C 的队不出配方（2026-12-01 用户口径）。主队与下替派生队都查。
  //   （曾经的「库缺版本名义虚高」豁免表已删：img_6aa3651f_44 大营实为曹纯 3.0C，整队 10C 整，
  //   豁免源于把曹纯误读成曹操——2026-12-02 用户原图复核纠正。）
  //   副将加价（北伐兴汉剧本）2026-12-02 曾建模、同日整机制撤掉，不计 C。
  const lineupCost = (ids: string[]) => ids.reduce((sum, id) => sum + (heroCost.get(id) ?? 0), 0);
  if (lineupCost(slotHeroIds) > COST_CAP) {
    stats.droppedOverC.push(
      `${l.id} ${l.name} → ${lineupCost(slotHeroIds)}C（${slotHeroIds.map((x) => heroIdToName.get(x) ?? x).join('+')}）`,
    );
    continue;
  }

  // ① 出处
  const guideIds: string[] = [];
  const srcTitles: string[] = [];
  for (const part of String(l.source ?? '').split('/')) {
    const p = part.trim();
    if (!p) continue;
    // URL 残渣过滤（2026-12-03）：source 里带链接时，`/` 切分会把 'https:'、'ds.163.com'、
    //   'article'、裸文章 id 等碎片当标题建出垃圾 guide。这里整段跳过。
    if (/^https?[:/]|^www\.|^m\.ds\.163\.com|^ds\.163\.com|^article$|^[0-9a-f]{16,}$/i.test(p)) continue;
    // 《标题》（来源）→ 只取书名号里那段，别把书名号本身当标题的一部分（否则输出成《《标题》》）
    const inner = /《([^》]+)》/.exec(p)?.[1]?.trim();
    const rawTitle = inner ?? p.replace(/^大神|^官网/, '').replace(/[（(][^）)]*[）)]/g, '').trim();
    if (rawTitle.length < 3 || /^用户手配$/.test(rawTitle)) continue;
    const links = resolveTitle(rawTitle);
    const title = rawTitle;
    if (!title || title.length < 3) continue;
    srcTitles.push(title);
    guideIds.push(guideIdOf(title, links.url));
  }
  if (guideIds.length) stats.withGuide += 1;
  else stats.noGuide += 1;

  // ② 从 notes 抠替换，先分好类
  const alts = extractAlts(l.notes);
  const heroAltBySlot = new Map<number, RecipeHeroAlt[]>();
  const skillPeerByKey = new Map<string, Array<{ name: string; ids: string[]; kind: 'peer' | 'downgrade' }>>();

  for (const a of alts) {
    // 武将？
    const fromHero = resolveHero(a.from);
    const fromSkill = resolveSkill(a.from);
    if (fromHero && !fromSkill) {
      const slotIdx = l.slots.findIndex((s: LineupSlot) =>
        s.heroIds.some((id) => fromHero.ids.includes(id)) || s.name === fromHero.name,
      );
      if (slotIdx < 0) {
        stats.altUnmatched.push(`${l.id}: 武将 ${a.from} 不在这三将里`);
        continue;
      }
      // 目标可能写了好几个：「关银屏/甘宁/大乔」
      for (const one of a.to.split(/[/／]/)) {
        const to = resolveHero(one.trim());
        if (!to) {
          stats.altUnmatched.push(`${l.id}: 找不到武将「${one.trim()}」`);
          continue;
        }
        const arr = heroAltBySlot.get(slotIdx) ?? [];
        if (arr.some((x) => x.ids.some((id) => to.ids.includes(id)))) continue;
        arr.push({ name: to.name, ids: to.ids, kind: a.kind, note: a.raw });
        heroAltBySlot.set(slotIdx, arr);
        stats.heroAlt += 1;
      }
    } else if (fromSkill) {
      const slotIdx = l.slots.findIndex((s: LineupSlot) => s.skills.some((row) => row.some((id) => id === fromSkill.id)));
      if (slotIdx < 0) {
        stats.altUnmatched.push(`${l.id}: 战法 ${a.from} 不在这三将身上`);
        continue;
      }
      for (const one of a.to.split(/[/／]/)) {
        const to = resolveSkill(one.trim());
        if (!to) {
          stats.altUnmatched.push(`${l.id}: 找不到战法「${one.trim()}」`);
          continue;
        }
        const key = `${slotIdx}:${fromSkill.id}`;
        const arr = skillPeerByKey.get(key) ?? [];
        if (arr.some((x) => x.ids.includes(to.id))) continue;
        // ⚠️ 2026-11-29 修：原来这里硬编码 'peer'，导致 notes 里写「下替：A→B」
        //    在 recipe 层全被当成平替，降级标记丢失（用户指出落雷其实是深谋的下替）。
        arr.push({ name: to.name, ids: [to.id], kind: a.kind });
        skillPeerByKey.set(key, arr);
        stats.skillPeer += 1;
      }
    } else if (/^没有|^缺/.test(a.from)) {
      // 「没有刘徽 → …」其实是标题式描述，不是可解析的替换对，跳过
    } else {
      stats.altUnmatched.push(`${l.id}: 「${a.from}」既不是武将也不是战法`);
    }
  }

  // ③ slots
  const slots: RecipeSlot[] = l.slots.map((s, i) => {
    const heroNameRaw = s.name;
    const heroName = heroIdToName.get(s.heroIds[0] ?? '') ?? heroNameRaw;
    const skills: RecipeSkill[] = s.skills
      .map((row) => row.filter(Boolean))
      .filter((row) => row.length)
      .map((row) => {
        // 开放槽：「@追击」= 原文只写了类别，占位等玩家填
        if (row.length === 1 && row[0]!.startsWith('@')) {
          const cat = row[0]!.slice(1);
          return { name: `${cat}（自选）`, ids: [], open: cat } as RecipeSkill;
        }
        const main = row[0]!;
        const peer = row
          .slice(1)
          .filter((id) => id && !(skillPeerByKey.get(`${i}:${main}`) ?? []).some((p) => p.ids.includes(id)))
          .map((id) => ({ name: skillIdToName.get(id) ?? id, ids: [id], kind: 'peer' as const }));
        const extra = skillPeerByKey.get(`${i}:${main}`) ?? [];
        const allPeer = [...peer, ...extra.filter((e) => !peer.some((p) => p.ids.some((x) => e.ids.includes(x))))];
        return {
          name: skillIdToName.get(main) ?? main,
          ids: [main],
          ...(allPeer.length ? { peer: allPeer } : {}),
        };
      });
    if (skills.length > 2) stats.skillPool += 1;
    stats.skillPeer += skills.reduce((n, sk) => n + (sk.peer?.length ?? 0), 0) - (skillPeerByKey.size ? 0 : 0);
    const alt = heroAltBySlot.get(i);
    return {
      pos: ['大营', '中军', '前锋'][i]!,
      hero: { name: heroName, ids: s.heroIds.slice() },
      skills,
      ...(skills.length > 2 ? { skillPick: 2 } : {}),
      ...(alt?.length ? { heroAlt: alt } : {}),
      ...(s.points ? { points: s.points } : {}),
      ...(s.troop ? { troop: s.troop } : {}),
      ...(s.traits?.length ? { traits: s.traits.slice() } : {}),
      ...(s.treasure ? { treasure: s.treasure } : {}),
      ...(s.chenshou ? { chenshou: s.chenshou } : {}),
    };
  });

  /* ④ fallbacks（结构化的下替，41 条）——
   *   没有 skills 的 = 「只换将」，进该槽的 heroAlt（符合「换将不换战法」）；
   *   带 skills 的 = 「整队另一套配法」，**单独成一条 recipe**（ID 加 __alt 后缀），
   *   因为它连战法都换了，塞进 heroAlt 会把语义搞错。
   */
  const derived: Recipe[] = [];
  let altSeq = 0;
  for (let i = 0; i < 3; i++) {
    for (const f of l.slots[i]?.fallbacks ?? []) {
      if (f.skills?.length) {
        altSeq += 1;
        const altSlots: RecipeSlot[] = slots.map((s, k) => {
          // ⚠️ 2026-11-29 修：原来非替换槽直接 `return s` 共享引用，
          //    于是 __alt 的 dedupeSkills 会**改掉主 recipe 的槽**。
          //    实例：李儒下替版（李儒带众谋不懈）去重时把主 recipe 中军十常侍的
          //    「众谋不懈」也删了 → 中军只剩 1 格 → 整支太监队·张角法刀被误剔。
          if (k !== i) return structuredClone(s);
          return {
            pos: s.pos,
            hero: { name: f.name, ids: f.heroIds.slice() },
            skills: f.skills!
              .map((row) => row.filter(Boolean))
              .filter((row) => row.length)
              .map((row) => ({
                name: skillIdToName.get(row[0]!) ?? row[0]!,
                ids: [row[0]!],
                ...(row.length > 1
                  ? { peer: row.slice(1).map((id) => ({ name: skillIdToName.get(id) ?? id, ids: [id], kind: 'peer' as const })) }
                  : {}),
              })),
            ...(f.skills!.length > 2 ? { skillPick: 2 } : {}),
          };
        });
        const altIds = altSlots.map((s) => s.hero.ids[0] ?? '');
        derived.push({
          id: `r_${l.id}__alt${altSeq}`,
          lineupKey: [...altIds].sort().join('+'),
          guideIds: guideIds.length ? guideIds : [],
          name: `${l.name}（${f.name} 下替版）`,
          slots: altSlots,
          tier: 'fallback',
          derivedFrom: `r_${l.id}`,
          ...(l.notes?.length ? { notes: l.notes.slice() } : {}),
          ...(guideIds[0] ? { source: guideIds[0] } : {}),
        });
        stats.heroAlt += 1;
      } else {
        const arr = heroAltBySlot.get(i) ?? [];
        const dup = arr.some((x) => x.ids.some((id) => f.heroIds.includes(id)));
        if (!dup) {
          arr.push({ name: f.name, ids: f.heroIds.slice(), kind: 'downgrade', note: `fallbacks：${f.name} 顶 ${l.slots[i]!.name}` });
          heroAltBySlot.set(i, arr);
          stats.heroAlt += 1;
        }
      }
    }
  }

  // 队内战法去重（源数据笔误兜底）
  dedupeSkills(slots, `r_${l.id}`);
  for (const dv of derived) dedupeSkills(dv.slots, dv.id);

  /**
   * ★ 战法不全就不出这支队（用户 2026-11-29：「如果连攻略里的基本战法和下替/平替都没有，
   *   就不要出这队了」）。
   *
   *   判据：**每个武将都要凑够 2 个战法位**（游戏规则就是 2 格）。
   *   攻略只写了 1 本、又没给平替/下替的，第二格永远是空的 ⇒ 这队配不出来，不该进库。
   *   候选池（原文写 3 本挑 2 本）按 `skillPick` 算，不误杀。
   *
   *   这条比「一本都没有」严：宁可少出，不要出半成品。
   */
  const thinOf = (ss: RecipeSlot[]): RecipeSlot[] => ss.filter((s) => s.skills.length < Math.min(2, s.skillPick ?? 2));
  const thin = thinOf(slots);
  if (thin.length) {
    stats.droppedHollow.push(
      `${l.id} ${l.name} → ${thin.map((s) => `${s.pos}:${s.hero.name}(${s.skills.length}本)`).join(', ')}`,
    );
    continue; // 主队不成立，派生队也一起丢
  }
  const derivedOk = derived.filter(
    (dv) =>
      thinOf(dv.slots).length === 0 &&
      // 下替版也可能换进更高费的将，同样受统帅上限约束
      lineupCost(dv.slots.map((s) => s.hero.ids[0] ?? '')) <= COST_CAP,
  );
  for (const dv of derived) {
    if (!derivedOk.includes(dv)) {
      const thin = thinOf(dv.slots).length ? '有槽位战法不足 2 本' : `统帅 ${lineupCost(dv.slots.map((s) => s.hero.ids[0] ?? ''))}C 超限`;
      stats.droppedHollow.push(`${dv.id} ${dv.name} → ${thin}`);
    }
  }

  // fallbacks 那一步可能新加了 heroAlt，这里贴回
  for (const [i, arr] of heroAltBySlot) {
    if (!arr.length) continue;
    const s = slots[i];
    if (!s) continue;
    s.heroAlt = arr;
  }

  recipes.push(...derivedOk);
  recipes.push({
    id: `r_${l.id}`,
    lineupKey: [...slotHeroIds].sort().join('+'),
    guideIds: guideIds.length ? guideIds : [],
    name: l.name,
    slots,
    ...(l.notes?.length ? { notes: l.notes.slice() } : {}),
    // ★ 原文排名：手写层已给的优先；否则按三将组合查带排名的攻略榜单（只抄原文）
    ...(l.rank ? { rank: l.rank } : rankOfHeroNames(slotHeroIds.map((id) => heroIdToName.get(id) ?? id)) ? { rank: rankOfHeroNames(slotHeroIds.map((id) => heroIdToName.get(id) ?? id))! } : {}),
    // ★ 队伍别名（2026-12-03 用户口径）：只从攻略原文抄（team_aliases.json），查不到就留空，不按体系硬命名
    ...(aliasOfRecipe(l.id, slotHeroIds) ? { alias: aliasOfRecipe(l.id, slotHeroIds)! } : {}),
    ...(l.source ? { source: guideIds[0] ?? undefined } : {}),
  });
  stats.total += 1;
}

/* ---------- 覆盖层：手写 recipe 优先 ---------- */
let handCount = 0;
if (existsSync(HANDCRAFTED)) {
  const hand = JSON.parse(readFileSync(HANDCRAFTED, 'utf8')) as { guides: Record<string, Guide>; recipes: Recipe[] };
  Object.assign(guides, hand.guides ?? {});
  const byKey = new Map(recipes.map((r, i) => [r.id, i]));
  for (const hr of hand.recipes ?? []) {
    handCount += 1;
    const at = byKey.get(hr.id);
    if (at === undefined) recipes.push(hr);
    else recipes[at] = hr; // 手写覆盖自动生成
  }
}

/**
 * 手写层（recipes.hand.json）里的 slots 是**旧快照**，只写了它想强调的战法/替换，
 * 养成字段（加点/兵种/特性/宝物/陈寿）会整块丢掉 —— 这里按 id 回 `lineups.ts` 补空缺。
 * （2026-11-30：司马懿 15 支在 hand 里，新入的宝物 chip 一开始全被吞了）
 */
const lineupById = new Map(OFFICIAL_LINEUPS.map((l) => [l.id, l]));
let backfilled = 0;
for (const r of recipes) {
  const lid = r.id.replace(/^r_/, '').replace(/__alt\d+$/, '');
  const src = lineupById.get(lid);
  if (!src) continue;
  r.slots.forEach((slot, i) => {
    const from = src.slots[i];
    if (!from) return;
    const sameHero =
      slot.hero?.name === from.name || (slot.hero?.ids ?? []).some((id) => from.heroIds.includes(id));
    if (!sameHero) return;
    let hit = false;
    if (!slot.points && from.points) (slot.points = from.points), (hit = true);
    if (!slot.troop && from.troop) (slot.troop = from.troop), (hit = true);
    if (!slot.traits?.length && from.traits?.length) (slot.traits = from.traits.slice()), (hit = true);
    if (!slot.treasure && from.treasure) (slot.treasure = { ...from.treasure }), (hit = true);
    if (!slot.chenshou && from.chenshou) (slot.chenshou = from.chenshou), (hit = true);
    if (hit) backfilled += 1;
  });
}

/* ---------- 输出 ---------- */
const out = {
  version: 1,
  generatedAt: new Date().toISOString(),
  _doc: {
    三层模型: 'Guide（攻略·证据层）1 ──< Recipe（配方·可执行原子）n ──1 lineupKey（三将骨架·聚合/互斥）',
    自动层与手写层: 'recipes.json 由 build_recipes 生成；手写覆盖放在 recipes.hand.json（core 标注 / evidence 只在这里）。',
    '战法分级': '不设「必备/核心」（用户 2026-11-29 明确去掉）。只有：基本战法（攻略写的）、平替 peer（原文并列）、下替 downgrade（原文说没有X就用Y）。',
    '出战条件': '每个武将必须凑满 2 个战法位（候选池按 skillPick 算）。凑不满就是配不出来的半成品，整支不出。',
    kind: 'peer=平替（原文并列，强度相当）；downgrade=下替（原文说「下替/没有/缺」，强度必降）。',
    skillPick: '武将只有 2 个战法位；原文写超过 2 本的是候选池，skillPick=2。',
  },
  guides,
  recipes,
};
console.log(`手写层回填养成字段 ${backfilled} 格`);

/* ---------- 养成字段正文补录（2026-12-01，只填空格，已有值一律不覆盖） ----------
 * 放在**手写覆盖之后**：手写 recipe 是旧快照、会整条覆盖自动版，
 * pre-push 阶段补的字段会被冲掉（实测 15 条卡死于此），所以统一后处理。 */
let fieldBackfill = 0;
for (const r of recipes) {
  if (String(r.id).includes('__alt')) continue;
  const lid = String(r.id).replace(/^r_/, '');
  const got: string[] = [];
  (r.slots as RecipeSlot[]).forEach((s, i) => {
    const e = FIELD_BACKFILL[`${lid}#${i}`];
    if (!e) return;
    const g: string[] = [];
    if (e.points && !s.points) (s.points = e.points), g.push(`加点=${e.points}`);
    if (e.troop && !s.troop) (s.troop = e.troop), g.push(`兵种=${e.troop}`);
    if (e.chenshou && !s.chenshou) (s.chenshou = e.chenshou), g.push(`陈寿=${e.chenshou}`);
    if (e.treasure && !s.treasure) {
      const [n, a] = e.treasure.split('·');
      const tre = TREASURES.find((x) => x.name === n);
      if (tre) {
        const affixOk = a && tre.affixPool?.includes(a) ? a : undefined;
        s.treasure = affixOk ? { name: n!, affix: affixOk } : { name: n! };
        g.push(`宝物=${e.treasure}`);
      }
    }
    if (e.traits && !s.traits?.length) (s.traits = e.traits.split('+')), g.push(`特性=${e.traits}`);
    if (g.length) {
      got.push(`${s.hero?.name ?? ''}（${e.src ?? ''}）：${g.join('、')}`);
      fieldBackfill += 1;
    }
  });
  if (got.length) {
    r.notes = [...(r.notes ?? []), '—— 养成字段正文补录（只填空格，证据句见 _scan/field_backfill.json）', ...got];
  }
}
console.log(`正文补录养成字段 ${fieldBackfill} 格（只填空格，证据句见 _scan/field_backfill.json）`);

writeFileSync(OUT, JSON.stringify(out, null, 2), 'utf8');

console.log(`攻略 ${Object.keys(guides).length} 篇（其中无链接 ${Object.values(guides).filter((g) => !g.url).length} 篇）`);
console.log(`配方 ${recipes.length} 条（自动 ${stats.total} + 手写覆盖 ${handCount}）`);
console.log(`自动抠出：武将替换 ${stats.heroAlt} 条 · 战法平替 ${stats.skillPeer} 条 · 候选池 ${stats.skillPool} 格`);
console.log(`出处：有 guideId ${stats.withGuide} 条 / 没解析到 ${stats.noGuide} 条`);
if (stats.droppedHollow.length) {
  console.log(`\n战法不全、整支不出 ${stats.droppedHollow.length} 条（某位武将凑不满 2 个战法位，也没给平替/下替）：`);
  for (const m of stats.droppedHollow) console.log('  · ' + m);
}
if (stats.droppedOverC.length) {
  console.log(`\n统帅超 ${COST_CAP}C、整支不出 ${stats.droppedOverC.length} 条（2026-12-01 用户口径，豁免仅限库缺版本的名义虚高）：`);
  for (const m of stats.droppedOverC) console.log('  · ' + m);
}
if (stats.dupSkills.length) {
  console.log(`\n队内战法重复已自动去除 ${stats.dupSkills.length} 处（源数据要修）：`);
  for (const m of stats.dupSkills) console.log('  · ' + m);
}
if (stats.altUnmatched.length) {
  console.log(`\n没抠准的替换 ${stats.altUnmatched.length} 条（要靠人补）：`);
  for (const m of stats.altUnmatched.slice(0, 25)) console.log('  · ' + m);
}
if (stats.unresolvedHero.length) console.log('\n武将查不到：' + [...new Set(stats.unresolvedHero)].join(', '));
if (stats.unresolvedSkill.length) console.log('战法查不到：' + [...new Set(stats.unresolvedSkill)].join(', '));
console.log(`\n已写 ${OUT}`);
