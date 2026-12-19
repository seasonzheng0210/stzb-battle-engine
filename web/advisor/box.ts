/**
 * AI 配将顾问 · 「我的 box」层（识图建档 → 按用户区分 → 每轮注入 → 硬约束）
 * ---------------------------------------------------------------------------
 * 用户口径（2026-09-29，见 `docs/AI配将顾问-设计.md` §15）：
 *   ① 用**用户当前接入的那个模型**（他自己的 ds flash，具备识图能力）读截图，不换模型；
 *   ② 截图内容 = 他账号里的**五星武将**与**五星战法**；
 *   ③ 识别结果汇总成这位用户的 box（**拥有哪些将 / 哪些战法**），是他后续配将的**前提条件**；
 *   ④ 之后的推荐**只能用 box 里的将法**（工具候选池收窄 + 校验门拒收，见 `tools.ts` / `gate.ts`）；
 *   ⑤ **每个用户的 box 都不同** → 多档案（`dsh-advisor-box-v1` 里按档案分开放，跟当前档案走）。
 *
 * 本文件只做三件事（**纯类型 + 纯函数 + 一把 localStorage 键**，不 import 引擎、不碰 DOM）：
 *   1. **档案存储**：`BoxStore`（多档案 + activeId）/ 容错读写 / 增删改；
 *   2. **确定性对齐**：`matchRecognition()` —— 视觉模型只负责"报名字"，**名字 → 库内 id 一律由这里定**
 *      （口径照 `web/teamScan.ts` 的截图识别规矩：名字唯一命中才算数，同名多版列候选让人来选，
 *      未命中**不静默丢**，进"待确认"区）。与 `teamScan` 一致：识别靠 AI、校验靠确定性代码。
 *   3. **注入块**：`renderBoxBlock()` → `<advisor_box>…</advisor_box>`，由 `loop.ts` 作为 system 块每轮注入。
 */
import { SKILL_REGISTRY } from '../../src/data/skills';
import { heroDisplayName, seasonOf } from '../../src/data/heroSeasons';
import { DEFENSE_LABEL, MAX_DEFENSE_TEAMS, packDefenseSystems } from '../defenseSystems';
import { ALL_HEROES, SKILL_GRADES, TROOP_CHAR, isDupNameHero, isHeroListed, isLearnableSkillListed, type HeroJson } from '../heroes';
import { BOX_TAG, defaultStore, type MemoryStore } from './memory';

// ─────────────────────────── 键名与上限（常量，测试直接锁） ───────────────────────────

export const BOX_KEY = 'dsh-advisor-box-v1';
/** 默认档案名（第一次打开就是这一份） */
export const DEFAULT_PROFILE_NAME = '我的号';
/** 注入块字数上限（超大 box 会在末尾提示用 `get_my_box` 取全量） */
export const BOX_BLOCK_MAX_CHARS = 4000;
/** 单份 box 最多记多少条（防御性上限：真出现重复堆积也不会把注入块撑爆） */
export const BOX_MAX_HEROES = 400;
export const BOX_MAX_SKILLS = 500;
/** 档案数量上限（界面上的下拉，不建议太多） */
export const BOX_MAX_PROFILES = 12;

// ─────────────────────────── 类型 ───────────────────────────

/** 一次识别的来源（**只记张数与模型名，不存图片本体**——localStorage 放不下，也不需要） */
export interface BoxMeta {
  /** 最近一次识别 / 编辑时间 */
  at: number;
  /** 识别用了几张截图（0 = 纯手工维护） */
  images: number;
  /** 识别时用的模型（用户当前接入的那个） */
  model: string;
}

/** 一位用户的 box：**拥有的**五星武将 / 可学战法（只存 id，名字与属性一律查库，避免快照漂移） */
export interface AdvisorBox {
  heroIds: string[];
  skillIds: string[];
  /** 识别出来但库里没有 / 没确认的原始名字（**如实保留**，复核面板上要看得见） */
  unmatched: string[];
  meta: BoxMeta | null;
}

export interface BoxProfile {
  id: string;
  name: string;
  box: AdvisorBox;
  updatedAt: number;
}

export interface BoxStore {
  v: 1;
  activeId: string;
  profiles: BoxProfile[];
}

/** 给工具 / 校验门 / loop 用的只读视图（Set 查得快；`strict=false` 时不收窄候选池） */
export interface BoxView {
  profileId: string;
  profileName: string;
  heroIds: Set<string>;
  skillIds: Set<string>;
  /** 严格模式：只在 box 内检索 + 方案里出现 box 外的将法直接拒收 */
  strict: boolean;
  /** 有没有东西（空 box 不进"严格"语义：什么都没识别到 ≠ 什么都不许用） */
  empty: boolean;
}

// ─────────────────────────── 构造 / 容错 ───────────────────────────

export function emptyBox(): AdvisorBox {
  return { heroIds: [], skillIds: [], unmatched: [], meta: null };
}

export function newProfileId(now = Date.now(), rand: number = Math.random()): string {
  return `p${now.toString(36)}${Math.floor(rand * 1e6).toString(36)}`;
}

export function newProfile(name = DEFAULT_PROFILE_NAME, now = Date.now(), id = newProfileId(now)): BoxProfile {
  return { id, name: name || DEFAULT_PROFILE_NAME, box: emptyBox(), updatedAt: now };
}

export function emptyBoxStore(now = Date.now()): BoxStore {
  const p = newProfile(DEFAULT_PROFILE_NAME, now);
  return { v: 1, activeId: p.id, profiles: [p] };
}

const strArray = (v: unknown, max: number): string[] => {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const x of v) {
    const s = typeof x === 'string' ? x : '';
    if (s && !out.includes(s)) out.push(s);
    if (out.length >= max) break;
  }
  return out;
};

function parseBox(v: unknown): AdvisorBox {
  const o = (v ?? {}) as Partial<AdvisorBox>;
  const meta = o.meta && typeof o.meta === 'object'
    ? {
        at: Number((o.meta as BoxMeta).at) || 0,
        images: Math.max(0, Number((o.meta as BoxMeta).images) || 0),
        model: String((o.meta as BoxMeta).model ?? ''),
      }
    : null;
  return {
    heroIds: strArray(o.heroIds, BOX_MAX_HEROES),
    skillIds: strArray(o.skillIds, BOX_MAX_SKILLS),
    unmatched: strArray(o.unmatched, 200),
    meta,
  };
}

/** 容错读：坏 JSON / 版本不符 / 结构不对 → null（当作"没有 box"，绝不抛） */
export function parseBoxStore(raw: string | null): BoxStore | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as Partial<BoxStore>;
    if (!p || !Array.isArray(p.profiles)) return null;
    const profiles: BoxProfile[] = [];
    for (const it of p.profiles) {
      const rec = it as Partial<BoxProfile>;
      if (!rec || typeof rec !== 'object') continue;
      const id = typeof rec.id === 'string' && rec.id ? rec.id : newProfileId();
      profiles.push({
        id,
        name: (typeof rec.name === 'string' && rec.name.trim()) || DEFAULT_PROFILE_NAME,
        box: parseBox(rec.box),
        updatedAt: Number(rec.updatedAt) || 0,
      });
      if (profiles.length >= BOX_MAX_PROFILES) break;
    }
    if (!profiles.length) return null;
    const activeId = typeof p.activeId === 'string' && profiles.some((x) => x.id === p.activeId) ? p.activeId : profiles[0].id;
    return { v: 1, activeId, profiles };
  } catch {
    return null;
  }
}

export function loadBoxStore(store: MemoryStore = defaultStore()): BoxStore {
  return parseBoxStore(store.get(BOX_KEY)) ?? emptyBoxStore();
}

export function saveBoxStore(s: BoxStore, store: MemoryStore = defaultStore()): BoxStore {
  const next: BoxStore = { v: 1, activeId: s.activeId, profiles: s.profiles.slice(0, BOX_MAX_PROFILES) };
  try {
    store.set(BOX_KEY, JSON.stringify(next));
  } catch {
    /* 序列化失败（不该发生）：忽略，不影响对话 */
  }
  return next;
}

export function clearBoxStore(store: MemoryStore = defaultStore()): BoxStore {
  store.remove(BOX_KEY);
  return emptyBoxStore();
}

// ─────────────────────────── 档案操作（纯函数，返回新对象） ───────────────────────────

export function activeProfile(s: BoxStore): BoxProfile {
  return s.profiles.find((p) => p.id === s.activeId) ?? s.profiles[0];
}

export function setActiveProfile(s: BoxStore, id: string): BoxStore {
  return s.profiles.some((p) => p.id === id) ? { ...s, activeId: id } : s;
}

/** 新建档案并切过去；超过上限时丢**最久没更新**的那份（当前 active 永不丢） */
export function addProfile(s: BoxStore, name: string, now = Date.now()): BoxStore {
  const p = newProfile(name.trim() || `档案 ${s.profiles.length + 1}`, now);
  let profiles = [...s.profiles, p];
  if (profiles.length > BOX_MAX_PROFILES) {
    const drop = profiles
      .filter((x) => x.id !== p.id)
      .sort((a, b) => a.updatedAt - b.updatedAt)[0];
    profiles = profiles.filter((x) => x.id !== drop.id);
  }
  return { v: 1, activeId: p.id, profiles };
}

export function renameProfile(s: BoxStore, id: string, name: string): BoxStore {
  const n = name.trim();
  if (!n) return s;
  return { ...s, profiles: s.profiles.map((p) => (p.id === id ? { ...p, name: n } : p)) };
}

/** 删档案（**至少留一份**：删掉最后一份 = 重置成一份空档案） */
export function removeProfile(s: BoxStore, id: string, now = Date.now()): BoxStore {
  const rest = s.profiles.filter((p) => p.id !== id);
  if (!rest.length) return emptyBoxStore(now);
  const activeId = s.activeId === id ? rest[0].id : s.activeId;
  return { v: 1, activeId, profiles: rest };
}

/** 改某一档的 box（唯一写入口，`updatedAt` 一并刷新） */
export function withBox(s: BoxStore, id: string, box: AdvisorBox, now = Date.now()): BoxStore {
  return { v: 1, activeId: s.activeId, profiles: s.profiles.map((p) => (p.id === id ? { ...p, box, updatedAt: now } : p)) };
}

// ─────────────────────────── box 内容的增删 ───────────────────────────

const pushUnique = (arr: string[], ids: string[], max: number): string[] => {
  const out = [...arr];
  for (const id of ids) if (id && !out.includes(id)) out.push(id);
  return out.slice(0, max);
};

export function boxAddHeroes(box: AdvisorBox, ids: string[]): AdvisorBox {
  return { ...box, heroIds: pushUnique(box.heroIds, ids, BOX_MAX_HEROES) };
}

export function boxAddSkills(box: AdvisorBox, ids: string[]): AdvisorBox {
  return { ...box, skillIds: pushUnique(box.skillIds, ids, BOX_MAX_SKILLS) };
}

export function boxRemoveHero(box: AdvisorBox, id: string): AdvisorBox {
  return { ...box, heroIds: box.heroIds.filter((x) => x !== id) };
}

export function boxRemoveSkill(box: AdvisorBox, id: string): AdvisorBox {
  return { ...box, skillIds: box.skillIds.filter((x) => x !== id) };
}

/** 箱子里有几个（界面 / 摘要文案共用） */
export function boxCount(box: AdvisorBox): { heroes: number; skills: number } {
  return { heroes: box.heroIds.length, skills: box.skillIds.length };
}

// ─────────────────────────── 名字归一化（对齐用） ───────────────────────────

/** 归一化：去空白（含全角）、**全角字母数字折半角**、去常见分隔符与书名号、统一大小写 —— **两边都用它**，口径一致 */
export function normalizeName(s: unknown): string {
  return String(s ?? '')
    .replace(/[\uFF01-\uFF5E]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)) // 全角 → 半角（ＳＰ → SP）
    .replace(/[\s\u3000]+/g, '')
    .replace(/[·・.．、,，:：;；/\\]/g, '')
    .replace(/[「」『』【】\[\]()（）<>《》]/g, '')
    .toUpperCase();
}

const TROOP_ALIAS: Record<string, string> = {
  骑: 'cavalry',
  骑兵: 'cavalry',
  cavalry: 'cavalry',
  步: 'infantry',
  步兵: 'infantry',
  infantry: 'infantry',
  弓: 'archer',
  弓兵: 'archer',
  archer: 'archer',
};

/** 「骑 / 骑兵 / cavalry」→ 引擎兵种键；认不出来返回 null */
export function normalizeTroop(s: unknown): string | null {
  const t = String(s ?? '').trim().toLowerCase();
  return TROOP_ALIAS[t] ?? TROOP_ALIAS[String(s ?? '').trim()] ?? null;
}

const FACTIONS = ['汉', '魏', '蜀', '吴', '群', '晋'];
/** 「魏 / 曹魏 / wei」→ 阵营字；认不出来返回 null */
export function normalizeFaction(s: unknown): string | null {
  const t = String(s ?? '').trim();
  if (!t) return null;
  const hit = FACTIONS.find((f) => t.includes(f));
  return hit ?? null;
}

// ─────────────────────────── 识别结果 → 库内 id（确定性对齐） ───────────────────────────

/** 视觉模型报的一条武将（**只报它看到的**：名字 + 卡面上的阵营 / 兵种，用于消歧） */
export interface RecognizedHero {
  name: string;
  faction?: string | null;
  troopType?: string | null;
  /** 卡面星级（5星/4星/3星）——同名多版的版本裁决依据，缺省 = 未知 */
  rarity?: string | null;
}

export interface RecognizedSkill {
  name: string;
  grade?: string | null;
}

/** 识图那一步的原始返回（模型照提示词吐的 JSON） */
export interface RecognitionRaw {
  heroes?: RecognizedHero[];
  skills?: RecognizedSkill[];
  /** 模型明确说"看不清"的原文片段（如实保留，复核面板上提示用户补图） */
  unrecognized?: string[];
}

export interface MatchCandidate {
  id: string;
  name: string;
  faction: string;
  troopType: string;
  rarity: string;
  /** 卡面统率值——SP张角(3C) vs 普通张角(2.5C) 这类主战法同名的版本对，C 值是唯一分辨信号 */
  cost?: number;
  listed: boolean;
}

/**
 * `ignored`：**玩家根本不可能拥有的东西** —— 攻城器械（冲车/投石轰击/云梯，D 级未实现）
 * 和 NPC 守城单位（侍卫/亲卫 等）。识别扫到了就记一笔、直接跳过，**不进待人工列表**
 * （2026-11-12 用户：这四个直接忽略）。它们出现在待复核里只会添噪。
 */
export type MatchStatus = 'ok' | 'ambiguous' | 'unknown' | 'main_skill' | 'ignored';

export interface HeroMatch {
  status: MatchStatus;
  raw: RecognizedHero;
  id?: string;
  candidates?: MatchCandidate[];
  note?: string;
}

export interface SkillMatch {
  status: MatchStatus;
  raw: RecognizedSkill;
  id?: string;
  grade?: string | null;
  /** `ambiguous` 时的候选（复核面板让人点一下） */
  candidates?: MatchCandidate[];
  note?: string;
}

export interface BoxMatchResult {
  heroIds: string[];
  skillIds: string[];
  /** 需要人来定的（同名多版 / 库里没有）——**不静默丢**，复核面板上逐条处理 */
  pendingHeroes: HeroMatch[];
  pendingSkills: SkillMatch[];
  /** 对齐过程中的提示（给用户看的一行行说明） */
  notes: string[];
}

const heroRow = (h: HeroJson): MatchCandidate => ({
  id: h.id,
  // 候选展示名带赛季前缀（S2·吕布 / XP·周瑜）——同名多版靠它区分（2026-12-05 用户定）
  name: heroDisplayName(h.id, h.name),
  faction: h.faction,
  troopType: TROOP_CHAR[h.troopType] ?? h.troopType,
  rarity: h.rarity,
  cost: Number(h.cost ?? 0) || undefined,
  listed: isHeroListed(h),
});

/** 重名武将补赛季（2026-12-16 用户口径：重名必须标 阵营·兵种·赛季） */
const dupSeason = (h: HeroJson): string => (isDupNameHero(h.name) ? `·${seasonOf(h.id, h.name)}` : '');

const heroMatchRow = (h: HeroJson) => `${heroDisplayName(h.id, h.name)}(${h.id}·${h.faction}·${TROOP_CHAR[h.troopType] ?? h.troopType}${dupSeason(h)})`;

/** 候选按「阵营 + 兵种」消歧：两个线索都用上，剩一个就确定，剩多个交给用户 */
function disambiguate(cands: HeroJson[], raw: RecognizedHero): HeroJson[] {
  let out = cands;
  const f = normalizeFaction(raw.faction);
  const t = normalizeTroop(raw.troopType);
  if (f) {
    const byFaction = out.filter((h) => h.faction === f);
    if (byFaction.length) out = byFaction;
  }
  if (t) {
    const byTroop = out.filter((h) => h.troopType === t);
    if (byTroop.length) out = byTroop;
  }
  return out;
}

/**
 * 一位武将对齐：
 *  1. 归一化后**同名**命中 → 唯一则定；多版用阵营 / 兵种消歧；还分不出 → `ambiguous`（列候选让人选）
 *  2. 同名没命中 → **近似**命中（含 SP / XP 前缀差异、包含关系）；唯一则定并记 note，否则 `ambiguous` / `unknown`
 *  ⚠️ 与 `teamScan` 同一条纪律：**绝不猜**——猜错会把别人的将写进 box，比报"待确认"危险得多。
 */
/**
 * 玩家拿不到的卡。官方数据 `scripts/_official_hero.json` 里 `is_release=0` 的玩家武将
 * （NPC 卡 黄巾军/亲卫 之类不在 web/data/heroes.json 里，所以这里只有玩家卡）：
 * 实测只有 **神吕布 h10**（is_release=0，NPC 专用，全库唯一一张未上线玩家卡）。
 * 不剔除的代价：识图报「群·吕布」时候选同时出现 h479（鬼吕）和 h10（神吕布），
 * 阵营消歧失败又被打回人工 —— 而用户根本不可能拥有 h10。
 */
const NON_PLAYER_HERO_IDS = new Set(['h10']);

/** 官方数据里的 NPC 守城/驻军单位名（`scripts/_official_hero.json`，is_release=0 那批） */
const NPC_UNIT_NAMES = ['侍卫', '亲卫', '守城精兵', '守城军士', '悍匪', '马贼', '流寇', '山贼', '强盗', '黄巾军', '官军逃兵', '贼酋'];

/** 星级归一：5/五星/5星 → 5星；其余原样（识别不出返回空） */
export function normalizeRarity(v: string): string {
  const n = v.trim();
  if (!n) return '';
  if (/^5$|^5星$|^五星$/.test(n)) return '5星';
  if (/^4$|^4星$|^四星$/.test(n)) return '4星';
  if (/^3$|^3星$|^三星$/.test(n)) return '3星';
  return n;
}

/**
 * ★ 复核逐图星级裁决（2026-12-05 四星关羽漏网）：复核拿到的卡面星级读数**一致为非 5星**
 *   → 这张卡就是四星及以下，铁律不进池，返回归一星级；有 5星 读数或读不出 → null（继续定版流程）。
 *   resolveByRecheck 的打分只用主战法/阵营/兵种，四星卡照样会被定成同名五星版——星级必须在定版前拦截。
 */
export function recheckRarityVerdict(got: Array<{ rarity?: string | null } | undefined> | undefined): string | null {
  const rars = (got ?? [])
    .map((g) => normalizeRarity(String(g?.rarity ?? '')))
    .filter(Boolean);
  if (rars.length && rars.every((r) => r !== '5星')) return rars[0]!;
  return null;
}

export function matchHero(raw: RecognizedHero, all: HeroJson[] = ALL_HEROES): HeroMatch {
  const name = String(raw?.name ?? '').trim();
  if (!name) return { status: 'unknown', raw, note: '名字为空' };
  // NPC 守城单位：识图偶尔会把「武将」页旁边的驻军/城防图签也扫进来，名字照抄但玩家不可能拥有
  const npcUnit = NPC_UNIT_NAMES.find((k) => name.includes(k));
  if (npcUnit) return { status: 'ignored', raw, note: `「${name}」是 NPC 守城单位（命中的标记：${npcUnit}），已忽略` };
  const n = normalizeName(name);
  const exact = all.filter((h) => normalizeName(h.name) === n);
  let pool = exact.length ? exact : all.filter((h) => {
    const hn = normalizeName(h.name);
    if (hn.length < 2 || n.length < 2) return false;
    return hn.includes(n) || n.includes(hn) || hn.replace(/^(SP|XP)/, '') === n.replace(/^(SP|XP)/, '');
  });
  if (!pool.length) {
    // ★ 铁律延伸（2026-12-04 用户定）：错字 unknown 的近似候选**全是四星及以下** → 自动忽略，
    //   不进待定（「社氏/杜氐」→ 候选 杜氏/严氏/邹氏 全四星 → 忽略，不用玩家手点）。
    const fz = fuzzyHeroCandidates(name);
    const hasFive = fz.some((c) => ALL_HEROES.find((h) => h.id === c.id)?.rarity === '5星');
    if (fz.length && !hasFive) {
      return { status: 'ignored', raw, note: `「${name}」库里没有同名，近似候选（${fz.map((c) => c.name).join('、')}）全是四星及以下——不进池（铁律）` };
    }
    return { status: 'unknown', raw, candidates: fz, note: `库里没有「${name}」` };
  }
  // ★ **卡面星级裁决**（2026-11-12 用户抓出：缨宁关羽是四星 h65，却被配成五星 h451——第二次踩同一个坑）。
  //   OCR 报了卡面星级 → 直接裁决版本 + 执行「四星及以下武将不进池」铁律：
  //   报 4星/3星 → 这张卡是玩家的四星卡，整条忽略（不是选五星版！）；
  //   报 5星 → 只在五星版本里继续消歧（比「五星唯一」启发式更硬的证据）。
  const rar = normalizeRarity(String((raw as RecognizedHero).rarity ?? ''));
  if (rar) {
    const byRar = pool.filter((h) => h.rarity === rar);
    if (rar !== '5星') {
      return { status: 'ignored', raw, note: `「${name}」卡面是 ${rar}，四星及以下武将不进池（铁律）——已忽略` };
    }
    if (!byRar.length) {
      // ★ 铁律（2026-12-04 用户定）：报了 5星 但库里同名没有五星版 → 同名只有四星 → 自动忽略，
      //   不再打回待定让玩家点「忽略」。
      return { status: 'ignored', raw, note: `「${name}」按卡面 5星 在库里没有对应版本（同名只有四星）——四星及以下不进池（铁律）` };
    }
    if (byRar.length === 1) {
      const h = byRar[0]!;
      return { status: 'ok', raw, id: h.id, note: `按卡面五星唯一定 ${h.id}` };
    }
    pool = byRar; // 多张同名五星 → 收窄后继续走下面的消歧
  }
  // 玩家拿不到的卡先剔掉（神吕布 h10），不然阵营消歧永远差一口气
  const playerPool = pool.filter((h) => !NON_PLAYER_HERO_IDS.has(h.id));
  if (!playerPool.length) {
    return { status: 'unknown', raw, candidates: fuzzyHeroCandidates(name), note: `「${name}」命中的都是玩家拿不到的卡（NPC / 未上线），不进 box` };
  }
  // ★ 同名多张五星 = 真歧义，禁止自动定版（2026-12-04 用户踩雷）：
  //   模型报的阵营/兵种也会看错——刘备 h16(蜀·步)/h803(汉·步) 只差阵营、诸葛亮 h17(蜀·步)/h496(蜀·弓)
  //   只差兵种，元数据一错消歧就静默定成错的版本（蜀刘备/弓诸葛 被定成 汉刘备/步诸葛）。
  //   → 库里同名有 ≥2 张五星时，无论消歧收窄到几个，一律进待定让玩家点（候选带阵营·兵种标注）。
  const fiveVersions = playerPool.filter((h) => h.rarity === '5星');
  if (fiveVersions.length > 1) {
    return {
      status: 'ambiguous',
      raw,
      candidates: fiveVersions.map(heroRow),
      note: `「${name}」同名有 ${fiveVersions.length} 张五星（${fiveVersions.map(heroMatchRow).join(' / ')}），模型报的阵营/兵种不足为凭，请点选卡面实际版本`,
    };
  }
  const picked = playerPool.length === 1 ? playerPool : disambiguate(playerPool, raw);
  if (picked.length === 1) {
    const h = picked[0];
    // ★ 铁律补漏（2026-12-04，杜氏案例）：单候选若是四星及以下（官方无主战法），
    //   不能因为「唯一」就 ok 收进池——铁律只该在模型报星级时被绕过吗？不：铁律无例外。
    if (h.rarity !== '5星') {
      return { status: 'ignored', raw, note: `「${name}」库里只有 ${h.rarity} 版本（${h.id}），四星及以下武将不进池（铁律）——已忽略` };
    }
    const note = exact.length ? (pool.length > 1 ? '按卡面阵营 / 兵种消歧' : '') : `按近似名匹配到「${h.name}」（截图里可能是 ${name}）`;
    return { status: 'ok', raw, id: h.id, ...(note ? { note } : {}) };
  }
  // ★ **同名多版按「五星唯一」自动定**（2026-11-12）。
  //   铁律「四星及以下武将不进池」的推论：同名候选里若只有一张五星（有主战法）、其余全是四星，
  //   就不存在歧义 —— 识图只读「五星武将」页，四星版本根本不可能出现在截图里。
  //   实测代价：郭嘉/庞统/陈到/小乔/夏侯惇 每个都因为「同名多版」被打回人工，
  //   其实库里只有一张五星，用户还得去复核面板逐个点。
  //   多张五星同名（吕布 h3/h479、刘备 h16/h803）才是真歧义 → 仍然交给人。
  const five = picked.filter((h) => !!h.mainSkillId);
  if (five.length === 1) {
    const h = five[0]!;
    return { status: 'ok', raw, id: h.id, note: `同名多版按「五星唯一」自动定 ${h.id}（四星版本不进池）` };
  }
  // ★ 铁律补漏（2026-12-04）：OCR 没报星级、消歧后仍有多候选时，若全是四星及以下
  //   （官方 rarity 无一 5星），也明确忽略而不是 ambiguous 打回人工——玩家不可能收五张四星卡来点选。
  if (!picked.some((h) => h.rarity === '5星')) {
    const h = picked[0]!;
    return { status: 'ignored', raw, note: `「${name}」库里只有 ${h.rarity} 等非五星版本，四星及以下武将不进池（铁律）——已忽略` };
  }
  return {
    status: 'ambiguous',
    raw,
    candidates: picked.map(heroRow),
    note: `「${name}」库里有 ${picked.length} 个版本，需要你点一下是哪一个`,
  };
}

/**
 * 给窄问复核用的版本提示：把候选差异（阵营·兵种·主战法名）写明白，
 * 把「自由念卡面」的开放题变成「对着卡面选版本」的选择题——选择题可靠得多
 * （2026-12-04：吕布/董卓开放窄问模型全填 null，落到人工）。
 */
export function variantHintsFor(cands: MatchCandidate[]): string[] {
  return cands
    .map((c) => ALL_HEROES.find((h) => h.id === c.id))
    .filter((h): h is HeroJson => !!h)
    // 带统率 C 值：SP张角(3C) vs 普通张角(2.5C) 主战法同名同阵营同兵种，C 值是复核唯一判据
    .map((h) => `${heroDisplayName(h.id, h.name)}·${h.faction}·${TROOP_CHAR[h.troopType] ?? h.troopType}${dupSeason(h)}（主战法「${h.mainSkillName ?? '未知'}」，统率${Number(h.cost ?? 0)}C）`);
}

/**
 * 用「窄问复核」结果裁决同名多版候选（2026-12-04 用户：不要让我点，你自己识别）。
 * 信号强度：**卡面主战法名**（不同版本名字完全不同，如 皇裔流离 vs 知人待士，误读率远低于
 * 阵营小徽章）> 阵营+兵种。**唯一命中才定版**；都对不上返回 null（留给人工）。
 * 四星裁决不在这里（调用方看到 rc.rarity 非 5星 直接按铁律忽略）。
 */
/**
 * 主战法名匹配（复核裁决用）：精确等值 > 编辑距离≤1 且**唯一最近**。
 * 卡面主战法是小字，模型常读出带一个错字的版本（威震河朔→威震河朔�8/威慑河朔），
 * 精确匹配会全部落空 → 平票 → 留人工。两个候选名字互相不同时，读入名只可能
 * 明显更接近其中一个，够出唯一裁决。
 */
function skillNameMatch(read: string, heroes: HeroJson[]): HeroJson | null {
  const norm = (s: string) => (s ?? '').replace(/\s+/g, '');
  const rn = norm(read);
  if (!rn) return null;
  const exact = heroes.filter((h) => norm(h.mainSkillName) === rn);
  if (exact.length === 1) return exact[0]!;
  if (exact.length > 1) return null;
  const near = heroes.filter((h) => editDistAtMost1(rn, norm(h.mainSkillName)));
  return near.length === 1 ? near[0]! : null;
}

export function resolveByRecheck(
  cands: MatchCandidate[],
  rc: {
    mainSkill?: string | null;
    faction?: string | null;
    troopType?: string | null;
    /** 逐图原始回答（平票/0 票时逐条信号裁决） */
    got?: Array<{ pick?: number | null; mainSkill?: string | null; faction?: string | null; troopType?: string | null; rarity?: string | null; cost?: string | null }>;
  },
): { id: string; how: string } | null {
  if (!cands.length) return null;
  const heroes = cands
    .map((c) => ALL_HEROES.find((h) => h.id === c.id))
    .filter((h): h is HeroJson => !!h);
  const ms = (rc.mainSkill ?? '').replace(/\s+/g, '');
  if (ms) {
    const bySkill = skillNameMatch(ms, heroes);
    if (bySkill) {
      return { id: bySkill.id, how: `卡面主战法「${bySkill.mainSkillName}」对上` };
    }
  }
  // ★ 逐图信号打分（2026-12-05，平票/无多数时的裁决）：主战法名 = 铁证（+2），
  //   阵营+兵种同时命中 = 次强（+1）；唯一最高分才定，两条信号打架（如辕门射戟 vs
  //   金吾飞将各被读出一次）→ 平分 → 留人工。
  const got = (rc.got ?? []).filter((g) => g && (g.mainSkill || g.faction || g.troopType || g.cost));
  if (got.length) {
    const score = new Map<string, { n: number; how: string }>();
    const bump = (id: string, n: number, how: string) => {
      const s = score.get(id) ?? { n: 0, how: '' };
      s.n += n;
      // 主战法名（铁证）的 how 优先展示；阵营/兵种只在还没有更强 how 时填
      if (n >= 2 || !s.how) s.how = how;
      score.set(id, s);
    };
    for (const g of got) {
      const gms = String(g.mainSkill ?? '').replace(/\s+/g, '');
      if (gms) {
        const bySkill = skillNameMatch(gms, heroes);
        if (bySkill) bump(bySkill.id, 2, `卡面主战法「${bySkill.mainSkillName}」对上`);
      }
      const gf = normalizeFaction(String(g.faction ?? ''));
      const gt = normalizeTroop(String(g.troopType ?? ''));
      if (gf && gt) {
        const byFT = heroes.filter((h) => h.faction === gf && h.troopType === gt);
        if (byFT.length === 1) bump(byFT[0]!.id, 1, `逐图阵营/兵种唯一（${byFT[0]!.faction}·${TROOP_CHAR[byFT[0]!.troopType] ?? byFT[0]!.troopType}）`);
      }
      // ★ 卡面统率 C 值（2026-12-05 SP张角 vs 普通张角）：主战法同名、阵营兵种相同的版本对，
      //   C 值是唯一分辨信号——读数与候选唯一吻合才计分（多图投票容错单张读错）
      const gc = parseFloat(String(g.cost ?? '').replace(/[^\d.]/g, ''));
      if (Number.isFinite(gc) && gc > 0) {
        const byCost = heroes.filter((h) => Math.abs(Number(h.cost ?? 0) - gc) < 0.01);
        if (byCost.length === 1) bump(byCost[0]!.id, 1, `卡面统率 ${gc}C 对上`);
      }
    }
    const arr = [...score.entries()].filter(([, s]) => s.n > 0).sort((a, b) => b[1].n - a[1].n);
    if (arr.length && (arr.length === 1 || arr[0]![1].n > arr[1]![1].n)) {
      return { id: arr[0]![0], how: arr[0]![1].how };
    }
    return null;
  }
  let rest = heroes;
  const f = normalizeFaction(rc.faction ?? '');
  if (f) rest = rest.filter((h) => h.faction === f);
  const t = normalizeTroop(rc.troopType ?? '');
  if (t) rest = rest.filter((h) => h.troopType === t);
  if (rest.length === 1) {
    const h = rest[0]!;
    return { id: h.id, how: `窄问阵营/兵种唯一（${h.faction}·${TROOP_CHAR[h.troopType] ?? h.troopType}）` };
  }
  return null;
}

/**
 * 一个战法对齐：只认**可学习战法**（武将主战法随武将自带，不进 box 的可学槽）。
 * 名字唯一命中即可；库里没有 → `unknown`（不静默丢）。
 */
/**
 * **OCR 混淆表**：模型把游戏里的生僻战法名「脑补」成常见词时的纠正对。
 * 每一条都来自**用户确认过的真实误读**（不是猜的），所以可以放心直改：
 *   火铳 → 火辎（2026-11-12）：C 级「火辎」和 火积(B)/火箭(C) 都是「火X」两字名，
 *   编辑距离全是 1，「唯一命中」规则救不了 —— 这种只能靠确认过的对照表。
 * 新误读出现时往这里加一条即可；顺手把 vision.ts 提示词里的「易脑补」警告保持最新。
 */
const OCR_NAME_FIXES: Record<string, string> = {
  火铳: '火辎',
};

export function matchSkill(raw: RecognizedSkill, registry: typeof SKILL_REGISTRY = SKILL_REGISTRY, mainSkills?: Set<string>): SkillMatch {
  const name = String(raw?.name ?? '').trim();
  if (!name) return { status: 'unknown', raw, note: '名字为空' };
  const n = normalizeName(name);
  const entries = Object.entries(registry);
  const exact = entries.filter(([, def]) => normalizeName(def.name) === n);
  // OCR 混淆表优先于一切猜测：用户确认过的误读直改
  const fixedName = OCR_NAME_FIXES[name] ?? OCR_NAME_FIXES[n];
  if (fixedName) {
    const hit = entries.find(([, def]) => normalizeName(def.name) === normalizeName(fixedName));
    if (hit) {
      const [id, def] = hit;
      if (mainSkills?.has(id)) return { status: 'main_skill', raw, note: `「${name}」按混淆表是「${def.name}」，但那是武将主战法（随武将自带，不用进 box）` };
      return { status: 'ok', raw, id, grade: SKILL_GRADES[id] ?? null, note: `OCR 混淆（用户确认）：按「${name}」→「${def.name}」处理` };
    }
  }
  if (exact.length) {
    const learnable = exact.filter(([id]) => !(mainSkills?.has(id) ?? false));
    if (!learnable.length) return { status: 'main_skill', raw, note: `「${name}」是武将主战法（随武将自带，不用进 box）` };
    const [id] = learnable[0];
    return { status: 'ok', raw, id, grade: SKILL_GRADES[id] ?? null };
  }
  const near = entries.filter(([, def]) => {
    const dn = normalizeName(def.name);
    return dn.length >= 2 && n.length >= 2 && (dn.includes(n) || n.includes(dn));
  });
  if (near.length === 1) {
    const [id] = near[0];
    return { status: 'ok', raw, id, grade: SKILL_GRADES[id] ?? null, note: `按近似名匹配到「${near[0][1].name}」` };
  }
  if (near.length > 1) {
    return {
      status: 'ambiguous',
      raw,
      candidates: near.map(([id, def]) => ({ id, name: def.name, faction: '', troopType: SKILL_GRADES[id] ?? '?', rarity: '', listed: isLearnableSkillListed(id) })),
      note: `「${name}」有 ${near.length} 个相近战法，需要你确认`,
    };
  }
  // ★ **攻城器械先拦**（2026-11-12 踩过的坑）：「冲车」和真战法「冲锋」只差一个字，
  //   放在编辑距离兜底之后会被错纠成冲锋 —— 名单必须在 ed1 之前。
  const siege = SIEGE_SKIP.find((k) => n.includes(k) || k.includes(n));
  if (siege) return { status: 'ignored', raw, note: `「${name}」是攻城器械（D 级），引擎没实现 —— 已忽略` };
  // ★ **OCR 错字兜底：编辑距离 1**（2026-11-12）。
  //   实测：截图识别出「奇木折冲」「携兵不寡」—— 术/木、擅/携 一个字之差，包含关系匹配不到。
  //   多个候选时用**卡面品级字母**消歧：识别时 grade 抄的是图里真实印着的字母（如 火积=B），
  //   品级对不上的直接排除（火炽 距 火辎C/火积B/火箭C 都是 1，只有 grade 能分出 火积）。
  //   ⚠️ 两字名也参与（火炽/火铳 都是两字），但「冲车→冲锋」这类由 SIEGE_SKIP 在更早处拦住。
  const ed1 = entries.filter(([, def]) => {
    const dn = normalizeName(def.name);
    if (dn.length < 2 || n.length < 2 || Math.abs(dn.length - n.length) > 1) return false;
    if (dn === n) return false; // 相同的已经在上面 exact 里处理过
    return editDistanceAtMost1(dn, n);
  });
  const gradeFilter = (list: typeof ed1): typeof ed1 => {
    const g = String((raw as RecognizedSkill).grade ?? '').trim().toUpperCase();
    if (!g) return list;
    const hit = list.filter(([id]) => String(SKILL_GRADES[id] ?? '').toUpperCase() === g);
    return hit.length ? hit : list;
  };
  if (ed1.length === 1) {
    const [id, def] = ed1[0];
    if (mainSkills?.has(id)) return { status: 'main_skill', raw, note: `「${name}」按 OCR 纠错是「${def.name}」，但那是武将主战法（随武将自带，不用进 box）` };
    return { status: 'ok', raw, id, grade: SKILL_GRADES[id] ?? null, note: `OCR 错字：按「${name}」→「${def.name}」自动纠（差一个字且唯一命中）` };
  }
  if (ed1.length > 1) {
    const byGrade = gradeFilter(ed1);
    if (byGrade.length === 1) {
      const [id, def] = byGrade[0];
      if (mainSkills?.has(id)) return { status: 'main_skill', raw, note: `「${name}」按 OCR 纠错 + 品级 ${raw.grade} 是「${def.name}」，但那是武将主战法（随武将自带，不用进 box）` };
      return { status: 'ok', raw, id, grade: SKILL_GRADES[id] ?? null, note: `OCR 错字：按「${name}」→「${def.name}」自动纠（差一个字 + 品级 ${raw.grade} 消歧）` };
    }
    return {
      status: 'ambiguous',
      raw,
      candidates: byGrade.map(([id, def]) => ({ id, name: String(def.name), faction: '', troopType: SKILL_GRADES[id] ?? '?', rarity: '', listed: isLearnableSkillListed(id) })),
      note: `「${name}」按一个字之差有 ${byGrade.length} 个候选（品级都对得上），需要你确认`,
    };
  }
  return { status: 'unknown', raw, note: `库里没有「${name}」` };
}

/** 编辑距离 ≤1：等长比不同字数，差一位比删/插一个字。只服务 OCR 错字，别拿去干别的。 */
function editDistanceAtMost1(a: string, b: string): boolean {
  if (a.length === b.length) {
    let diff = 0;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff++;
    return diff === 1;
  }
  const [shorter, longer] = a.length < b.length ? [a, b] : [b, a];
  if (longer.length - shorter.length !== 1) return false;
  let i = 0;
  while (i < shorter.length && shorter[i] === longer[i]) i++;
  return shorter.slice(i) === longer.slice(i + 1);
}

/** D 级攻城器械：引擎没实现，识图扫到就明确说「忽略即可」，别让它看起来像错误 */
const SIEGE_SKIP = ['冲车', '投石轰击', '云梯', '盾车', '井栏'];

/**
 * 一次识别结果 → 可直接入库的 id 清单（**对齐的唯一入口**）。
 * 已确定的进 `heroIds` / `skillIds`；分不出的进 `pending*`（复核面板上人工定）；重复条目自动去重。
 */
export function matchRecognition(
  raw: RecognitionRaw,
  opts: { heroes?: HeroJson[]; registry?: typeof SKILL_REGISTRY; mainSkills?: Set<string> } = {}
): BoxMatchResult {
  const all = opts.heroes ?? ALL_HEROES;
  const heroIds: string[] = [];
  const skillIds: string[] = [];
  const pendingHeroes: HeroMatch[] = [];
  const pendingSkills: SkillMatch[] = [];
  const notes: string[] = [];
  // 零信息量的note不逐条刷屏（30条「按卡面五星唯一定」会把吕布/杜氏这种关键结论淹没），
  // 计数后汇总一条
  let autoFive = 0;
  let mainSkipped = 0;
  const seenHero = new Set<string>();
  const seenSkill = new Set<string>();

  for (const h of Array.isArray(raw?.heroes) ? raw.heroes : []) {
    const m = matchHero(h, all);
    if (m.status === 'ok' && m.id) {
      if (!seenHero.has(m.id)) {
        seenHero.add(m.id);
        heroIds.push(m.id);
      }
      if (m.note?.startsWith('按卡面五星唯一定')) autoFive++;
      else if (m.note) notes.push(`${m.raw.name}：${m.note}`);
    } else if (m.status === 'ignored') {
      notes.push(`${m.raw.name}：${m.note}`);
    } else {
      pendingHeroes.push(m);
    }
  }
  for (const s of Array.isArray(raw?.skills) ? raw.skills : []) {
    const m = matchSkill(s, opts.registry ?? SKILL_REGISTRY, opts.mainSkills);
    if (m.status === 'ok' && m.id) {
      if (!seenSkill.has(m.id)) {
        seenSkill.add(m.id);
        skillIds.push(m.id);
      }
      if (m.note) notes.push(`${m.raw.name}：${m.note}`);
    } else if (m.status === 'ignored') {
      notes.push(`${m.raw.name}：${m.note}`);
    } else if (m.status !== 'main_skill') {
      pendingSkills.push(m);
    } else {
      mainSkipped++;
    }
  }
  if (autoFive) notes.unshift(`其余 ${autoFive} 将按卡面五星唯一直接入库（无歧义，不逐条列）`);
  if (mainSkipped) notes.unshift(`跳过 ${mainSkipped} 个武将主战法（随武将自带，不进战法槽）`);
  return { heroIds, skillIds, pendingHeroes, pendingSkills, notes };
}

/** 把一次识别合并进 box（**并集** + 去重；`unmatched` 记下还没确认的原始名字，不静默丢） */
export function mergeRecognition(
  box: AdvisorBox,
  res: BoxMatchResult,
  meta: { at: number; images: number; model: string }
): AdvisorBox {
  const unmatched = [
    ...box.unmatched,
    ...res.pendingHeroes.map((p) => p.raw.name),
    ...res.pendingSkills.map((p) => p.raw.name),
  ].filter((x, i, a) => Boolean(x) && a.indexOf(x) === i);
  return {
    heroIds: pushUnique(box.heroIds, res.heroIds, BOX_MAX_HEROES),
    skillIds: pushUnique(box.skillIds, res.skillIds, BOX_MAX_SKILLS),
    unmatched,
    meta,
  };
}

// ─────────────────────────── 只读视图 + 注入块 ───────────────────────────

/** box → 工具 / 校验门 / loop 用的只读视图（`strict` 由界面上的「严格模式」决定，缺省开） */
export function boxViewOf(profile: BoxProfile, strict = true): BoxView {
  const heroIds = new Set(profile.box.heroIds);
  const skillIds = new Set(profile.box.skillIds);
  return {
    profileId: profile.id,
    profileName: profile.name,
    heroIds,
    skillIds,
    strict: strict && (heroIds.size > 0 || skillIds.size > 0),
    empty: heroIds.size === 0 && skillIds.size === 0,
  };
}

const boxHeroLine = (id: string): string => {
  const h = ALL_HEROES.find((x) => x.id === id);
  return h ? `${h.name}(${h.id}·${h.faction}·${TROOP_CHAR[h.troopType] ?? h.troopType}${dupSeason(h)})` : `${id}(库内已无此将)`;
};

const boxSkillLine = (id: string): string => {
  const def = SKILL_REGISTRY[id];
  const g = SKILL_GRADES[id];
  return def ? `${def.name}(${id}${g ? `·${g}` : ''})` : `${id}(库内已无此战法)`;
};

/**
 * 注入块（`<advisor_box>…</advisor_box>`，与 `<advisor_prefs>` 同款：**每轮**进 system，
 * 摆在 `SYSTEM_PROMPT → budgetHint → box → prefs → history → 本轮提问`）。
 *
 * ⚠️ 口径（用户 2026-09-29 修正）：box 是**「给这位用户配将」时的范围**，不是"什么都得先传截图"——
 * 比较 / 测算 / 查机制照常，不受清单限制；所以这里写的是"什么时候必须只用清单里的"，
 * 而不是"清单外的一律不许提"。空 box 也注入一小段：**只在配将时才**请他传截图。
 */
export function renderBoxBlock(
  view: BoxView,
  opts: { maxChars?: number; now?: number; model?: string } = {}
): string {
  const maxChars = Math.max(200, opts.maxChars ?? BOX_BLOCK_MAX_CHARS);
  const stamp = new Date(opts.now ?? Date.now());
  const p = (x: number): string => String(x).padStart(2, '0');
  const at = `${p(stamp.getMonth() + 1)}-${p(stamp.getDate())} ${p(stamp.getHours())}:${p(stamp.getMinutes())}`;

  if (view.empty) {
    return [
      `<${BOX_TAG}>`,
      `（「${view.profileName}」这个档案**还没有 box**：不知道他有哪些五星武将 / 战法。）`,
      '（**只有当他明确要你「给他自己配将 / 出方案」时**才需要它：那时先请他把「五星武将」与「五星战法」的截图发到抽屉的「我的 box」面板识别一次，别按通用池假设他有什么。）',
      '（其它问题——比较两个战法 / 某个将什么机制 / 帮我算一算 / 这队为什么低——**照常回答，不受 box 限制**，不要拿 box 当借口拒绝或反过来要求他先传截图。）',
      `</${BOX_TAG}>`,
    ].join('\n');
  }

  const head =
    `（这是「${view.profileName}」这位用户账号**实际拥有**的五星武将 / 战法清单，来自他上传的截图识别 + 人工复核；**每个用户的 box 都不同**。` +
    '**当他明确要你给他自己配将 / 出方案时**，方案里的每一个武将、每一个战法都必须在这份清单里；' +
    '只是比较、测算、查资料时不受这份清单限制。）';
  const strictLine = view.strict
    ? '（**严格模式：开** —— 配将类搜索（optimize_*）已经只在他有的将法里选；方案里出现清单外的将法会被标出来并禁用「应用」（**不算不合法**，对比/参考照看）。）'
    : '（严格模式：关 —— 清单只作事实参考；给他配将时仍优先用清单里的，用到清单外的要**明确标注**「这是你没有的」。）';

  const heroLines: string[] = [];
  const skillLines: string[] = [];
  let len = head.length + strictLine.length + 60;
  let heroShown = 0;
  for (const id of view.heroIds) {
    const line = boxHeroLine(id);
    if (len + line.length + 1 > maxChars) break;
    heroLines.push(line);
    len += line.length + 1;
    heroShown += 1;
  }
  const heroSkipped = view.heroIds.size - heroShown;
  for (const id of view.skillIds) {
    const line = boxSkillLine(id);
    if (len + line.length + 1 > maxChars) break;
    skillLines.push(line);
    len += line.length + 1;
  }
  const skillShown = skillLines.length;
  const skillSkipped = view.skillIds.size - skillShown;

  const foot =
    heroSkipped || skillSkipped
      ? `（清单较长只列了前一部分：武将还有 ${heroSkipped} 个、战法还有 ${skillSkipped} 个 —— 要全量就调 get_my_box 工具。）`
      : `（识别于 ${at}${view.profileName ? ` · 档案「${view.profileName}」` : ''}。）`;
  const packed = packDefenseSystems([...view.skillIds]);
  const teamLine = packed.length
    ? `可出队伍 ${packed.length}（最多 ${MAX_DEFENSE_TEAMS}）：${packed.map((id) => DEFENSE_LABEL[id]).join('、')}。配将时一套出一队，A/S 不重复使用。`
    : `可出队伍 0：清单里凑不齐战磐 / 神赏 / 双减 / 百战 / 双封 / 垒石。`;

  return [
    `<${BOX_TAG}>`,
    head,
    teamLine,
    `武将 ${view.heroIds.size}：${heroLines.join(' ')}`,
    `战法 ${view.skillIds.size}：${skillLines.join(' ')}`,
    strictLine,
    foot,
    `</${BOX_TAG}>`,
  ].join('\n');
}

/** 界面 / 工具共用的一行摘要：`武将 37 · 战法 22 · 识别于 09-29 14:03（3 张图 · ds-flash）` */
export function boxSummaryText(profile: BoxProfile): string {
  const { heroes, skills } = boxCount(profile.box);
  const m = profile.box.meta;
  let when = '';
  if (m?.at) {
    const d = new Date(m.at);
    const p = (x: number): string => String(x).padStart(2, '0');
    when = ` · 识别于 ${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }
  const src = m ? `（${m.images} 张图${m.model ? ` · ${m.model}` : ''}）` : '';
  return `武将 ${heroes} · 战法 ${skills}${when}${src}`;
}

// ─────────────────────────── 界面用的可读清单（复核面板） ───────────────────────────

export interface BoxRow {
  id: string;
  name: string;
  /** 右边的小字：`魏·骑` / `主动·S` */
  sub: string;
  /** 库里暂时不可用（下架 / 主战法未实现）→ 界面标一下，避免"识别对了但搜不到"的困惑 */
  warn?: string;
}

export function heroRows(box: { heroIds: string[] }): BoxRow[] {
  return box.heroIds.map((id) => {
    const h = ALL_HEROES.find((x) => x.id === id);
    if (!h) return { id, name: id, sub: '（库内已无此将）', warn: '库里没有这条，可能已改名' };
    const listed = isHeroListed(h);
    return {
      id,
      name: h.name,
      sub: `${h.faction}·${TROOP_CHAR[h.troopType] ?? h.troopType}${dupSeason(h)}`,
      ...(listed ? {} : { warn: h.mainSkillId ? '主战法已实现但暂时下架（模拟偏低）' : '主战法未实现（不能进模拟）' }),
    };
  });
}

export function skillRows(box: { skillIds: string[] }): BoxRow[] {
  return box.skillIds.map((id) => {
    const def = SKILL_REGISTRY[id];
    if (!def) return { id, name: id, sub: '（库内已无此战法）', warn: '库里没有这条，可能已改名' };
    const g = SKILL_GRADES[id] ?? '?';
    return {
      id,
      name: def.name,
      sub: `${def.type}·${g}`,
      ...(isLearnableSkillListed(id) ? {} : { warn: '该战法已下架（不能进模拟）' }),
    };
  });
}

/** 库里能搜到的武将候选（复核面板「搜名字换一个」用）：按名字 / 拼音子串过滤 */
export function searchHeroCandidates(q: string, limit = 20): MatchCandidate[] {
  const n = normalizeName(q);
  if (!n) return [];
  return ALL_HEROES.filter((h) => normalizeName(h.name).includes(n) || h.id.includes(q.trim().toLowerCase()))
    .slice(0, limit)
    .map(heroRow);
}

/**
 * unknown 错字兜底：OCR 把名字读错一个字（杜氐→杜氏、社氏→杜氏）时，
 * 子串搜索救不了 —— 按**编辑距离 ≤1**（替换/插入/删除各一档）找库里近似名。
 * 返回给待定面板直接点选，玩家不用再猜正确写法。
 */
function editDistAtMost1(a: string, b: string): boolean {
  if (a === b) return false;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  if (la === lb) {
    let diff = 0;
    for (let i = 0; i < la; i++) if (a[i] !== b[i] && ++diff > 1) return false;
    return diff === 1;
  }
  // 长度差 1：短串在长串里跳过一个字符后应完全相等
  const [short, long] = la < lb ? [a, b] : [b, a];
  let i = 0;
  let j = 0;
  let skipped = false;
  while (i < short.length && j < long.length) {
    if (short[i] === long[j]) {
      i++;
      j++;
    } else if (!skipped) {
      skipped = true;
      j++;
    } else {
      return false;
    }
  }
  return true;
}

export function fuzzyHeroCandidates(q: string, limit = 4): MatchCandidate[] {
  const n = normalizeName(q);
  if (!n || n.length < 2) return [];
  const hits: Array<{ h: HeroJson; sameLen: boolean }> = [];
  for (const h of ALL_HEROES) {
    const hn = normalizeName(h.name);
    if (!hn || hn === n || Math.abs(hn.length - n.length) > 1) continue;
    if (editDistAtMost1(n, hn)) hits.push({ h, sameLen: hn.length === n.length });
  }
  // 同长度一字之差（替换）排前面，增删一字靠后；再按官方稀有度兜一层
  return hits
    .sort((x, y) => Number(y.sameLen) - Number(x.sameLen) || x.h.id.localeCompare(y.h.id))
    .slice(0, limit)
    .map((x) => heroRow(x.h));
}

/** 库里能搜到的**可学习**战法候选（同上） */
export function searchSkillCandidates(q: string, limit = 20, mainSkills?: Set<string>): MatchCandidate[] {
  const n = normalizeName(q);
  if (!n) return [];
  const out: MatchCandidate[] = [];
  for (const [id, def] of Object.entries(SKILL_REGISTRY)) {
    if (mainSkills?.has(id)) continue;
    if (normalizeName(def.name).includes(n) || id.includes(q.trim().toLowerCase())) {
      out.push({ id, name: def.name, faction: '', troopType: SKILL_GRADES[id] ?? '?', rarity: '', listed: isLearnableSkillListed(id) });
    }
    if (out.length >= limit) break;
  }
  return out;
}
