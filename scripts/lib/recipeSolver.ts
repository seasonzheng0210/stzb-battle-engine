/**
 * 配方可满足性求解（配将用的核心）
 * ---------------------------------------------------------------------------
 * 输入「玩家 box」，输出「这支队能不能配 / 差什么 / 用了哪些替代」。
 *
 * 三条硬语义（都来自用户 2026-11-29 的口径，别改）：
 *   ① **换将不换战法**。荀彧位换李儒，李儒照样带众谋+河内。所以武将替换只在
 *      该槽内部换，不影响 skills。
 *   ② **平替（peer）不扣分到不可用**。原文说"A/B 都行"，用了 B 也是满配方案，
 *      只是在 subs 里记一笔让人知道换了什么。
 *   ③ **下替（downgrade）必须标降级**。原文说"没有 X 就用 Y"是退路，强度必然掉，
 *      degradations 里必须列出来，前端要标红。
 *
 * 跨队互斥：同一本战法不能在两支队里同时出现（战法只有一本）。
 * 用贪心分配 —— 先满足分数最高的队，被抢的队退到 peer，peer 也没有就算冲突。
 */
import { readFileSync } from 'node:fs';

/**
 * ★ 双拆解豁免表（2026-12-01 用户拍板，build_recipes 的 dedupeSkills 同用这一份）。
 *   下列配方**原文/配图就是同一本战法两个武将各带一本**（非抄错）：
 *   · r_auto_lingdi_05：官网《分兵恐慌二连击》S1 阵容分享第 5 队 —— 灵帝【连战】【火积】/ 曹彰【连战】【温酒斩将】
 *   · r_img_69241dd7_07：《2025率土逆天新武将全汇总》配图 —— 蒋琬、贾充各带一本 B 级【安抚军心】
 *   双拆解游戏内合法（拆两本各带一本）。队内互斥对这两条不适用：同一 id 允许被
 *   本队两个槽各占用一次；**跨队互斥仍生效**（taken 里有的照样跳过）。
 */
export const DUP_SKILL_OK_RECIPES: ReadonlySet<string> = new Set(['r_auto_lingdi_05', 'r_img_69241dd7_07']);

export interface SkillRef {
  name: string;
  ids: string[];
  /** 平替 peer（原文并列）/ 下替 downgrade（原文说「没有X才用Y」）。缺省按 peer 处理 */
  kind?: 'peer' | 'downgrade';
  peer?: SkillRef[];
  /**
   * **开放槽**：原文只写了类别（「追击战法」「输出战法」），没点具体哪本。
   * 这时 `ids` 为空、`open` 记类别名，由玩家自己填 —— 这格算「已占位」，
   * 不能因为没写具体战法就把整支队判死。
   */
  open?: string;
}
export interface HeroAlt {
  name: string;
  ids: string[];
  kind: 'peer' | 'downgrade';
  rank?: number;
  cond?: string;
  note?: string;
}
export interface RecipeSlot {
  pos: string;
  hero: { name: string; ids: string[] };
  skills: SkillRef[];
  /**
   * 该武将实际能带的战法本数。
   *
   * ★ 游戏规则：每个武将 **2 个战法位**。但攻略常把候选池写成一串，例如
   *   「朱儁：空城+反计/战必+磐阵」—— 这 4 本里**挑 2 本**，不是三格都要。
   *   不写这个字段就按 `skills.length` 算（≤2 时天然正确）。
   *   原文写了几本候选就存几本，不要自己删 —— 删了平替链就断。
   */
  skillPick?: number;
  heroAlt?: HeroAlt[];
  // ⚠️ 副将（北伐兴汉剧本）2026-12-02 曾建模、同日按用户口径整机制撤掉，不设 deputy 字段。
}
export interface Recipe {
  id: string;
  lineupKey: string;
  guideIds: string[];
  name: string;
  system?: string;
  slots: RecipeSlot[];
  evidence?: string;
  caveat?: string[];
  weakness?: string[];
  source?: string;
  /** 原文排名（攻略原文给出的梯队/名次，仅展示；build_recipes 自动回填或手写层直给） */
  rank?: string;
  /** 队伍别名（攻略原文叫法，如「荀法关」「螃蟹队」；查不到就不填，2026-12-03 用户口径不按体系硬命名） */
  alias?: string;
}
export interface Guide {
  title: string;
  url?: string;
  site?: string;
  date?: string;
}
export interface RecipeStore {
  version: number;
  guides: Record<string, Guide>;
  recipes: Recipe[];
}

export interface Box {
  /** heroId 集合 */
  heroes: string[];
  /** skillId 集合 */
  skills: string[];
}

export interface SkillPick {
  want: string;
  got: string;
  gotId: string;
  via: 'primary' | 'peer' | 'downgrade' | 'open';
  note?: string;
}
export interface HeroPick {
  want: string;
  got: string;
  gotId: string;
  via: 'primary' | 'peer' | 'downgrade' | 'open';
  note?: string;
  cond?: string;
}
export interface SlotResult {
  pos: string;
  hero: HeroPick | null;
  skills: SkillPick[];
  missingSkills: string[];
  missingHero: string;
}
export interface SolveResult {
  recipeId: string;
  name: string;
  system?: string;
  guideId: string;
  guideTitle: string;
  guideUrl?: string;
  status: 'full' | 'sub' | 'blocked';
  score: number;
  slots: SlotResult[];
  /** 用了替代的地方（人话） */
  subs: string[];
  /** 降级（强度必掉） */
  degradations: string[];
  /** 候选池取舍（原文该格是 N 选 M，这套没上哪本）—— 不算降级，只是选择说明 */
  poolNotes: string[];
  /** 硬缺口（recoverable=false 时无解） */
  gaps: string[];
  /** 剧情属性透传 */
  caveat?: string[];
  weakness?: string[];
  evidence?: string;
  /** 若本条被同组更优版本取代（作者自评），指向那一条 */
  supersededBy?: string;
}

const WEIGHT = { primary: 1, peer: 0.88, downgrade: 0.55, open: 0.9, missing: 0 } as const;

export function loadRecipes(path = 'web/data/teams/recipes.json'): RecipeStore {
  return JSON.parse(readFileSync(path, 'utf8')) as RecipeStore;
}

/** 按 rank 排序：原文给了 rank 的按 rank，没给的保持数组顺序（并列） */
export function orderedAlts(alts: HeroAlt[] | undefined): HeroAlt[] {
  if (!alts?.length) return [];
  return alts
    .map((a, i) => ({ a, i }))
    .sort((x, y) => (x.a.rank ?? x.i + 1) - (y.a.rank ?? y.i + 1))
    .map((x) => x.a);
}

/**
 * 求单条配方的解。
 * `taken` = 本轮已被别的队占用的战法（跨队互斥用），会跳过这些。
 */
export function checkRecipe(
  recipe: Recipe,
  box: Box,
  store: RecipeStore,
  taken: Set<string> = new Set(),
): SolveResult {
  const heroes = new Set(box.heroes);
  const skills = new Set(box.skills);
  /**
   * ★ 队内也要互斥（2026-11-29 实证）：一本战法不可能同时给两个武将带。
   *   原来只挡跨队（taken），于是候选链退到 peer 时同一队两个槽撞了同一本
   *   （现场：程昱魏智的中军/前锋都选了【磐阵善守】）。
   *   这里把「已占用」统一成一个集合，跨队的 taken 预置进去，选一本就加一本。
   */
  const used = new Set<string>(taken);
  // 双拆解豁免：豁免表内的配方，同一本战法允许本队两个槽各带一次（只豁免队内占用，不豁免跨队 taken）
  const dupOkIds = DUP_SKILL_OK_RECIPES.has(recipe.id)
    ? new Set(
        recipe.slots
          .flatMap((s) => s.skills.map((sk) => sk.ids[0]))
          .filter((id, i, arr): id is string => !!id && arr.indexOf(id) !== i),
      )
    : new Set<string>();
  const guideId = recipe.guideIds[0] ?? recipe.source ?? '';
  const guide = store.guides[guideId];

  const slots: SlotResult[] = [];
  const subs: string[] = [];
  const degradations: string[] = [];
  const poolNotes: string[] = [];
  const gaps: string[] = [];
  let scoreSum = 0;
  let cells = 0;

  for (const slot of recipe.slots) {
    // ① 武将：主选 → heroAlt（peer 优先，其次 downgrade）
    let hero: HeroPick | null = null;
    const primaryHit = slot.hero.ids.find((id) => heroes.has(id));
    if (primaryHit) {
      hero = { want: slot.hero.name, got: slot.hero.name, gotId: primaryHit, via: 'primary' };
    } else {
      const alts = orderedAlts(slot.heroAlt);
      const peer = alts.find((a) => a.kind === 'peer' && a.ids.some((id) => heroes.has(id)));
      const down = alts.find((a) => a.kind === 'downgrade' && a.ids.some((id) => heroes.has(id)));
      const pick = peer ?? down;
      if (pick) {
        const id = pick.ids.find((x) => heroes.has(x))!;
        hero = { want: slot.hero.name, got: pick.name, gotId: id, via: pick.kind, note: pick.note, cond: pick.cond };
        const line = `${slot.pos}：${slot.hero.name} → ${pick.name}${pick.cond ? `（${pick.cond}）` : ''}`;
        if (pick.kind === 'peer') subs.push(line);
        else degradations.push(line + (pick.note ? ` —— ${pick.note}` : ''));
      }
    }
    if (!hero) {
      // 该格没有任何可选将 → 整队不可配，但要按「有 peer / 只有 downgrade」区分可救性
      const recoverable = orderedAlts(slot.heroAlt).filter((a) => a.kind === 'peer');
      gaps.push(
        `${slot.pos} 缺武将：${slot.hero.name}` +
          (recoverable.length ? `（可换：${recoverable.map((a) => a.name).join('/')}，但你也没有）` : '（无可用替代）'),
      );
    }

    // ② 战法：主选 → peer。注意**不因换将而变**（换将不换战法）
    //
    //   ★ 候选池语义（2026-11-29 修正）：攻略「空城+反计/战必+磐阵」是 4 本挑 2 本。
    //     先逐本求可用解，再按「核心优先 → 能命中优先 → 原文顺序」截断到 skillPick 本。
    //     被截掉的不是"缺"，是"这格本来就不装"。
    const pickN = slot.skillPick ?? slot.skills.length;
    interface Cell {
      sk: SkillRef;
      order: number;
      hit: SkillPick | null;
      rankScore: number;
    }
    const cellsArr: Cell[] = slot.skills.map((sk, order) => {
      // ⚠️ 2026-11-29 修：原来强制写成 'peer'，战法下替（如「没深谋才用落雷」）
      //    在求解器里与平替同权重 0.88，降级不被计入。保留原文 kind。
      const peers = (sk.peer ?? []).map((p) => ({ ...p, kind: (p.kind ?? 'peer') as 'peer' | 'downgrade' }));
      const own = sk.ids.find(
        (id) => skills.has(id) && (!used.has(id) || (dupOkIds.has(id) && !taken.has(id))),
      );
      if (own) {
        return { sk, order, hit: { want: sk.name, got: sk.name, gotId: own, via: 'primary' }, rankScore: 3 };
      }
      const alt = peers.find(
        (a) =>
          a.ids.some((id) => skills.has(id) && (!used.has(id) || (dupOkIds.has(id) && !taken.has(id)))),
      );
      if (alt) {
        const id = alt.ids.find((x) => skills.has(x) && !used.has(x))!;
        return {
          sk,
          order,
          hit: { want: sk.name, got: alt.name, gotId: id, via: alt.kind, note: alt.name },
          rankScore: 2,
        };
      }
      // 开放槽：原文只给类别 → 占位，等玩家填；不算缺格，也不扣到 0
      if (sk.open) {
        return {
          sk,
          order,
          hit: { want: sk.name, got: `${sk.open}（自选）`, gotId: '', via: 'open', note: 'open' },
          rankScore: 1,
        };
      }
      return { sk, order, hit: null, rankScore: 0 };
    });

    // 截断（不设必备等级）：能命中优先 → 原文顺序
    const chosen = [...cellsArr]
      .sort((a, b) => (a.rankScore !== b.rankScore ? b.rankScore - a.rankScore : a.order - b.order))
      .slice(0, pickN);
    const chosenOrder = new Set(chosen.map((c) => c.order));

    const skillPicks: SkillPick[] = [];
    const missingSkills: string[] = [];
    for (const c of chosen) {
      if (c.hit) {
        if (c.hit.gotId) used.add(c.hit.gotId);
        skillPicks.push(c.hit);
        if (c.hit.via === 'primary') scoreSum += WEIGHT.primary;
        else if (c.hit.via === 'open') scoreSum += WEIGHT.open;
        else {
          // 平替 0.88 / 下替 0.55 —— 原文说「没有X才用Y」的必须扣分，不能和平替同权
          scoreSum += WEIGHT[c.hit.via];
          subs.push(`${slot.pos}：${c.sk.name} → ${c.hit.got}${c.hit.via === 'downgrade' ? '（下替·强度降）' : ''}`);
        }
      } else {
        const conflict = c.sk.ids.some((id) => used.has(id));
        skillPicks.push({ want: c.sk.name, got: '', gotId: '', via: 'primary' });
        missingSkills.push(c.sk.name);
        gaps.push(`${slot.pos} 缺战法：${c.sk.name}${conflict ? '（同一本战法已被占用）' : ''}`);
        scoreSum += WEIGHT.missing;
      }
      cells += 1;
    }
    // 候选池里没被选中的：记入 poolNotes（不是降级，是「原文该格本来就要挑」）
    for (const d of cellsArr) {
      if (chosenOrder.has(d.order)) continue;
      poolNotes.push(`${slot.pos} 未上 ${d.sk.name}（原文该格 ${cellsArr.length} 选 ${pickN}）`);
    }

    if (hero) scoreSum += WEIGHT[hero.via];
    else scoreSum += 0;
    cells += 1;

    slots.push({
      pos: slot.pos,
      hero,
      skills: skillPicks,
      missingSkills,
      missingHero: hero ? '' : slot.hero.name,
    });
  }

  const score = cells ? scoreSum / cells : 0;
  const status: SolveResult['status'] = gaps.length ? 'blocked' : subs.length || degradations.length ? 'sub' : 'full';

  return {
    recipeId: recipe.id,
    name: recipe.name,
    system: recipe.system,
    guideId,
    guideTitle: guide?.title ?? '(出处缺失)',
    guideUrl: guide?.url,
    status,
    score: Number(score.toFixed(3)),
    slots,
    subs,
    degradations,
    poolNotes,
    gaps,
    caveat: recipe.caveat,
    weakness: recipe.weakness,
    evidence: recipe.evidence,
    supersededBy: (recipe as { supersededBy?: string }).supersededBy,
  };
}

/**
 * 全库独立求解（**不考虑跨队互斥**）。
 *
 * 回答的是「这些队，我分别能不能配出来、差什么」—— 玩家拿着自己的 box 问
 * 「我能出哪几支」时用的就是这个。同一本战法在这里可以被多支队同时"预支"，
 * 因为还没决定要哪几支。
 *
 * 真要组主城 N 队（一本战法只能进一支），用 `solveMultiTeams`。
 */
export function solveBox(store: RecipeStore, box: Box): SolveResult[] {
  const out = store.recipes.map((r) => checkRecipe(r, box, store));
  out.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  return out;
}

/**
 * 组队模式：一本战法只能进一支队，求「最多能凑出几支」。
 *
 * 贪心：分数高的先占资源。被抢走的队会尝试退到平替，退不了就 blocked。
 * 这里刻意**不做全排列最优**（16 条 × 5 队已经算得动，140 条会炸），
 * 贪心的结果对玩家足够用：想做最优就直接换首批队。
 */
export function solveMultiTeams(
  store: RecipeStore,
  box: Box,
  maxTeams = 5,
): { teams: SolveResult[]; skipped: SolveResult[] } {
  const ranked = store.recipes.map((r) => checkRecipe(r, box, store));
  // 同组里被作者自评取代的版本排后面（E2 初版不该抢先占走定稿版的战法）
  ranked.sort(
    (a, b) =>
      Number(!!a.supersededBy) - Number(!!b.supersededBy) || b.score - a.score || a.name.localeCompare(b.name),
  );

  const taken = new Set<string>();
  const teams: SolveResult[] = [];
  const skipped: SolveResult[] = [];
  for (const base of ranked) {
    const recipe = store.recipes.find((r) => r.id === base.recipeId)!;
    if (teams.length >= maxTeams) {
      skipped.push(base);
      continue;
    }
    const res = checkRecipe(recipe, box, store, taken);
    if (res.status === 'blocked') {
      skipped.push(res);
      continue;
    }
    for (const s of res.slots) for (const p of s.skills) if (p.gotId) taken.add(p.gotId);
    teams.push(res);
  }
  return { teams, skipped };
}

/** 人类可读的一段报告 */
export function renderResults(results: SolveResult[], limit = 0): string {
  const L: string[] = [];
  const full = results.filter((r) => r.status === 'full');
  const sub = results.filter((r) => r.status === 'sub');
  const blocked = results.filter((r) => r.status === 'blocked');
  L.push(`可满配 ${full.length} 支 · 需替代 ${sub.length} 支 · 缺件 ${blocked.length} 支`);

  const show = limit > 0 ? results.slice(0, limit) : results;
  for (const r of show) {
    const tag = r.status === 'full' ? '★满配' : r.status === 'sub' ? '△替代' : '✗缺件';
    L.push('');
    L.push(`${tag} [${(r.score * 100).toFixed(0)}] ${r.name}（${r.system}）`);
    L.push(`   出处：《${r.guideTitle}》${r.guideUrl ? ' ' + r.guideUrl : ''}`);
    for (const s of r.slots) {
      const h = s.hero ? s.hero.got + (s.hero.via !== 'primary' ? `(替${s.hero.want})` : '') : `缺${s.missingHero}`;
      const sk = s.skills
        .map((p) =>
          p.gotId
            ? p.got + (p.via === 'peer' ? `(替${p.want})` : p.via === 'downgrade' ? `(下替${p.want})` : '')
            : `缺${p.want}`,
        )
        .join(' / ');
      L.push(`   ${s.pos} ${h}：${sk}`);
    }
    for (const g of r.gaps) L.push(`   ✗ ${g}`);
    for (const d of r.degradations) L.push(`   ↓ 降级：${d}`);
    for (const n of r.poolNotes) L.push(`   · ${n}`);
  }
  return L.join('\n');
}
