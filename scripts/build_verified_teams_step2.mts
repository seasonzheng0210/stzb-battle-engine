/**
 * 队伍知识库构建 · 第 2 步：结构化
 * ---------------------------------------------------------------------------
 * 用户 2026-11-29 定的新范式（四个口径已确认）：
 *   · 战法**跨队互斥**，被占用走平替链
 *   · 库收 **80+ 支**（本脚本吃 step1 的 113 支候选）
 *   · 必备战法**我先抽 + 判断**（标 `来源`：原文 / 统计 / 推断），用户在 HTML 里改错
 *   · 标注结果导出 JSON 回读
 *
 * 三件套的初值规则（每条都要能解释，不能拍脑袋）：
 *   `required`   —— 缺一本就弃队，所以**宁可少标**：
 *                   ① 该格攻略只给了一本 → 原文必备
 *                   ② 同池 ≥50% 的队伍在该格都带这一本（样本 ≥4）→ 统计必备（⚠️ 体系概念 2026-12-04 作废，不再分组）
 *                   ③ 整队一本都没标出来 → 退一步把大营首格攻略首选标「推断必备」
 *                      （否则「必备」这个概念在这支队上完全空缺，用户无从改起）
 *   `priority`   —— 适配战法的**优先排位链**（用户要「优先排位」）：
 *                   必备 → 攻略原文候选（按原文顺序）→ 同类型同 tag 高频
 *                   上限 6 本，每本带 `tier` 说明它凭什么排在这
 *   `alternatives` —— 被占用时的平替候选（同类型 + 主 tag 相同，按全库热度），等用户排队
 *
 * 兵种/特性/宝物是**建议**（用户口径：不匹配也不弃队）。
 */
import { readFileSync, writeFileSync } from 'node:fs';

import { HEROES, isMainSkill } from '../web/heroes';
import { SKILL_REGISTRY } from '../src/data/skills';
import { FAMILY_TRAITS, SECONDARY_TROOPS, type TroopFamily } from '../src/engine/secondaryTroop';
import { resolveSource } from './lib/sourceLinks';
import { normalizeSlots } from './lib/normalizeSlots';

const skillById = SKILL_REGISTRY as Record<
  string,
  { id: string; name: string; type: string; tags?: string[]; range?: number }
>;
const skillNameToId = new Map<string, string>();
for (const s of Object.values(skillById)) if (!skillNameToId.has(s.name)) skillNameToId.set(s.name, s.id);

/**
 * 武将**自带战法**（主战法）—— 不可装配、不可替换，永远不参与配将。
 * 攻略里经常把「自带战法」和「需要搭配的战法」写在一句里（「配驱虎吞狼 + 三术奇谋」），
 * 抽出来会混进优先排位链和平替候选，必须整体剔除（判据见 `web/heroes.ts` 的 `isMainSkill`）。
 */
const MAIN_SKILL_NAMES = new Set(
  Object.values(skillById)
    .filter((s) => isMainSkill(s.id))
    .map((s) => s.name),
);
const isInnate = (name: string): boolean => MAIN_SKILL_NAMES.has(name);


const heroTroops = JSON.parse(readFileSync('web/data/hero_troops.json', 'utf8')) as Record<
  string,
  { n: string; b: string; o: string[] }
>;

type Tier = 'required' | '原文' | '统计' | '同功能';

interface CandSlot {
  pos: '大营' | '中军' | '前锋';
  heroName: string;
  heroIds: string[];
  faction: string;
  troop: string;
  skills: string[][];
  points: string;
  pointAlloc?: { attack: number; defense: number; strategy: number; speed: number };
  secondaryTroop?: string;
  secondaryTraits?: string[];
  treasure?: { name: string; affix?: string };
}
interface Cand {
  key: string;
  name: string;
  sources: string[];
  fromPreset: boolean;
  fromLineup: boolean;
  aliases?: string[];
  /** 攻略备注（「缺火烧连营则强度暴跌」这类），用来判核心战法 */
  notes?: string[];
  slots: CandSlot[];
}

const cands = JSON.parse(readFileSync('scripts/_verified_candidates.json', 'utf8')) as Cand[];

// ── 全库战法热度 + 武将→宝物惯例 ──
const heroTreasure = new Map<string, Map<string, number>>();
for (const c of cands) {
  for (const s of c.slots) {
    if (s.treasure?.name) {
      for (const hid of s.heroIds) {
        const m = heroTreasure.get(hid) ?? new Map<string, number>();
        m.set(s.treasure.name, (m.get(s.treasure.name) ?? 0) + 1);
        heroTreasure.set(hid, m);
      }
    }
  }
}


const FAMILY_OF: Record<string, TroopFamily> = { 步: '步兵系', 弓: '弓兵系', 骑: '骑兵系' };

/**
 * 平替候选 —— 用户 2026-11-29 定死：**没有攻略出处就不要**。
 * 所以只留一种来源：攻略原文在**同一槽位**给出的备选（「枭雄/击势」里的第二个、
 * 或攻略备注里的「下替」）。统计推断、同类型推断一律不进库。
 */
interface AltCand {
  name: string;
  /** 出处标题（攻略原文），前端据此挂链接 */
  title: string;
  url?: string;
  /** 原文里怎么写的，给用户复核 */
  evidence: string;
}

/** 被剔除的武将自带战法（只用于构建日志，告诉用户挡掉了多少） */
const innateSkipped = new Set<string>();

/**
 * 平替：**只从攻略原文取**。`origAlts` 就是该槽原文备选链里除首选以外的写法
 * （「枭雄/击势」→ 击势 是枭雄的平替），每个候选都带上该队攻略的标题与链接。
 */
function altCands(
  name: string,
  exclude: Set<string>,
  ctx: { origAlts: Map<string, string[]>; srcTitle: string; srcUrl?: string },
  limit = 3,
): AltCand[] {
  const opts = ctx.origAlts.get(name) ?? [];
  const out: AltCand[] = [];
  for (const o of opts) {
    if (!o || o === name || exclude.has(o) || isInnate(o)) continue;
    if (!skillNameToId.has(o)) continue;
    out.push({
      name: o,
      title: ctx.srcTitle,
      ...(ctx.srcUrl ? { url: ctx.srcUrl } : {}),
      evidence: ctx.srcTitle ? `《${ctx.srcTitle}》原文把「${name}/${o}」并列为该槽可带` : `攻略原文把「${name}/${o}」并列为该槽可带`,
    });
    if (out.length >= limit) break;
  }
  return out;
}

const teams = cands.map((c, idx) => {
  // 出处解析成带链接的结构（用户 2026-11-29：出处要有链接）
  const links = (c.sources ?? []).flatMap((raw) => resolveSource(raw));
  const firstLinked = links.find((l) => l.url);
  const srcTitle = firstLinked?.title ?? links[0]?.title ?? '';
  const srcUrl = firstLinked?.url;

  const slots = c.slots.map((s, i) => {
    // 自带战法整体剔除：它不是「要搭配的战法」，留在链里会占排位、还会被当平替候选
    const chain = s.skills
      .map((r) => r.filter((n) => n && !isInnate(n)))
      .filter((r) => r.length);
    const flat = chain.map((r) => r[0]!);

    /**
     * 用户 2026-11-29：「带什么战法要按攻略固定」——
     * 排位链**只放攻略原文给的**，不再注入同体系统计/同类型候选。
     */
    const required: string[] = [];
    const requiredSource: Record<string, '原文'> = {};

    // 核心（必备）判据，只用攻略能作证的两条：
    // ① 该武将攻略只给了一本战法（另一格没写）→ 这本就是它的定位核心
    if (flat.length === 1) {
      required.push(flat[0]!);
      requiredSource[flat[0]!] = '原文';
    }
    // ② 攻略备注点名「缺 X 则强度暴跌 / 没 X 不行」→ X 也是核心
    for (const note of c.notes ?? []) {
      for (const m of note.matchAll(/(?:缺|没有|没)[\s「【]?([^\s，,。；;、/「」【】）)]{2,8})/g)) {
        const nm = m[1]!.trim();
        if (nm && flat.includes(nm) && !required.includes(nm)) {
          required.push(nm);
          requiredSource[nm] = '原文';
        }
      }
    }

    // 优先排位链 = 核心 + 攻略原文顺序（每槽首选），不加任何推断项
    const tiers: Record<string, Tier> = {};
    const priority: string[] = [];
    const push = (n: string | undefined, tier: Tier): void => {
      if (!n || isInnate(n) || priority.includes(n)) return;
      if (priority.length >= 6) return;
      priority.push(n);
      tiers[n] = tier;
    };
    for (const n of required) push(n, 'required');
    for (const n of flat) push(n, '原文');

    // 平替 = 攻略原文该槽的备选写法（「枭雄/击势」→ 击势），带原文出处
    const origAlts = new Map<string, string[]>();
    for (const r of chain) {
      const [head, ...rest] = r;
      if (head && rest.length) origAlts.set(head, [...(origAlts.get(head) ?? []), ...rest]);
    }
    const usedElsewhere = new Set(
      c.slots
        .filter((_, j) => j !== i)
        .map((x) => x.skills.map((r) => r.filter((n) => n && !isInnate(n))[0]).filter(Boolean) as string[])
        .flat(),
    );
    const altCtx = { origAlts, srcTitle, srcUrl };
    // 平替挂在**每一个**攻略原文战法上（不只是核心）：
    // 攻略写「枭雄/击势」时，枭雄被占用就该能换成击势，这跟它是不是核心无关
    const alternatives = priority
      .map((n) => ({ from: n, to: altCands(n, new Set([...priority, ...usedElsewhere]), altCtx) }))
      .filter((a) => a.to.length);

    // 兵种 / 特性 / 宝物
    const hid = s.heroIds[0] ?? '';
    const family = FAMILY_OF[s.troop] ?? null;
    const troopCands = heroTroops[hid]?.o ?? [];
    const suggestTroop = s.secondaryTroop
      ? { value: s.secondaryTroop, source: '预设' as const }
      : troopCands[0]
        ? { value: troopCands[0], source: '推断' as const }
        : undefined;
    const troopFamily =
      (suggestTroop && (SECONDARY_TROOPS as Record<string, { family?: TroopFamily }>)[suggestTroop.value]?.family) ||
      family;
    const suggestTraits = s.secondaryTraits?.length
      ? { value: s.secondaryTraits, source: '预设' as const }
      : troopFamily && FAMILY_TRAITS[troopFamily]
        ? { value: FAMILY_TRAITS[troopFamily].slice(0, 2), source: '推断' as const }
        : undefined;
    const treasure = (() => {
      if (s.treasure) return { name: s.treasure.name, ...(s.treasure.affix ? { affix: s.treasure.affix } : {}), source: '预设' as const };
      const m = heroTreasure.get(hid);
      if (!m?.size) return undefined;
      const top = [...m.entries()].sort((a, b) => b[1] - a[1])[0]!;
      return { name: top[0], source: '推断·同武将惯例' as const };
    })();

    const todo: string[] = [];
    if (!required.length) todo.push('必备战法');
    if (priority.length < 2) todo.push('适配战法');
    if (!suggestTroop) todo.push('二级兵种');
    if (!suggestTraits) todo.push('特性');
    if (!treasure) todo.push('宝物');

    return {
      pos: s.pos,
      heroName: s.heroName,
      heroIds: s.heroIds,
      faction: s.faction,
      troop: s.troop,
      required,
      requiredSource,
      priority,
      tiers,
      alternatives,
      points: s.points,
      ...(s.pointAlloc ? { pointAlloc: s.pointAlloc } : {}),
      suggest: {
        ...(suggestTroop ? { secondaryTroop: suggestTroop } : {}),
        ...(suggestTraits ? { traits: suggestTraits } : {}),
        ...(treasure ? { treasure } : {}),
      },
      todo,
    };
  });

  // 用户 2026-11-29：「带什么战法要按攻略固定」——
  // 攻略没点名核心的队，就**不硬塞一个推断必备**，留给用户在标注页点 ★。

  return {
    id: `vt-${String(idx + 1).padStart(3, '0')}`,
    name: c.name,
    aliases: c.aliases ?? [],
    sources: links,
    confidence: (c.fromPreset && c.sources.length ? '高' : c.sources.length ? '中' : '低') as '高' | '中' | '低',
    key: c.key,
    slots,
    rank: 0,
    engineScore: null as null | { winRate: number; halfWidth: number; battles: number; error?: string },
  };
});

// ── 统计 ──
const slotsAll = teams.flatMap((t) => t.slots);
const slotCount = slotsAll.length;
const withRequired = slotsAll.filter((s) => s.required.length).length;
const teamWithRequired = teams.filter((t) => t.slots.some((s) => s.required.length)).length;
const withAlt = slotsAll.filter((s) => s.alternatives.length).length;
const withTroop = slotsAll.filter((s) => s.suggest.secondaryTroop).length;
const withTraits = slotsAll.filter((s) => s.suggest.traits).length;
const withTreasure = slotsAll.filter((s) => s.suggest.treasure).length;
const presetTreasure = slotsAll.filter((s) => s.suggest.treasure?.source === '预设').length;
const avgChain = slotsAll.reduce((a, s) => a + s.priority.length, 0) / slotCount;
const altCandsAll = slotsAll.flatMap((s) => s.alternatives.flatMap((a) => a.to));
const altWithUrl = altCandsAll.filter((a) => a.url).length;

console.log(`队伍 ${teams.length} 支 / ${slotCount} 槽位`);
console.log(`有必备战法的队 ${teamWithRequired}/${teams.length}，槽位覆盖 ${withRequired}/${slotCount}`);
console.log(`适配战法排位链：平均 ${avgChain.toFixed(1)} 本/槽（只含攻略原文）`);
console.log(`平替 ${withAlt}/${slotCount} 槽，共 ${altCandsAll.length} 条（全部来自攻略原文，其中带链接 ${altWithUrl} 条）`);
const linkStat = { 有链接: 0, 仅标题: 0, 无出处: 0 };
for (const t of teams) {
  const ls = t.sources;
  if (!ls.length) linkStat['无出处']++;
  else if (ls.some((x: { url?: string }) => x.url)) linkStat['有链接']++;
  else linkStat['仅标题']++;
}
console.log('队伍出处:', JSON.stringify(linkStat));
console.log(`剔除武将自带战法 ${innateSkipped.size} 本（${[...innateSkipped].slice(0, 8).join('、')}…），不进排位链也不进平替`);
console.log(`兵种 ${withTroop} / 特性 ${withTraits} / 宝物 ${withTreasure}（预设实测 ${presetTreasure}）`);
console.log(`待用户标 ${slotsAll.reduce((a, s) => a + s.todo.length, 0)} 格`);

// ⚠ 写盘前归一化：非法二级兵种清空 + 阵营/兵种回显同步（否则会被下游当成事实）
const norm = normalizeSlots({ teams: teams as unknown as Parameters<typeof normalizeSlots>[0]['teams'] });
console.log(
  `槽位归一化：清空非法二级兵种 ${norm.clearedSecondaryTroop} · 同步阵营 ${norm.syncedFaction} · 同步兵种 ${norm.syncedTroop}`,
);

writeFileSync(
  'web/data/guides/verified_teams.json',
  JSON.stringify(
    {
      version: '2026-11-29.2',
      generatedAt: new Date().toISOString(),
      scoring: { engine: 'battleCheck', level: 45, redness: 0, runs: 20, note: '固定对手池，按 winRate 降序排名' },
      teams,
    },
    null,
    1,
  ),
  'utf8',
);
console.log('\n已写 web/data/guides/verified_teams.json（引擎评分待下一步）');
