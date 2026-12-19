/**
 * 攻略原文 → 「阵容块」切分（2026-12-12 抽出）
 * ---------------------------------------------------------------------------
 * 起因（根因追溯，见 workspace `坏数据根因与补数可行性_20261212.md`）：
 * 「攻略转语料」的解析产物 `_out_cbg/guide_reg/<id>.json` 里，`teams[]` 是**一篇文章所有槽位的平铺数组**，
 * 只有 `pos/hero/main/learned`，**没有阵容块边界**。一篇攻略常写 4~6 套阵容
 * （小魏骑 / 郭狗 / 魏智 / 形兵…），边界在解析阶段就丢了，下游 `_register_guide_teams.mjs`
 * 只能靠「`pos==='大营'` 才开新队、否则顺次填空位」的状态机猜 —— 猜错就把两套阵容拼成一队，
 * 于是出现「荀彧同时占大营和中军」「同一本战法被两格必带」这类玩家根本组不出来的坏数据（42 支）。
 *
 * 这里给出**不依赖模型**的块切分：直接从原文文字按两种排版惯例识别阵容块
 *   ① 标位式：连续三行 `前锋/中军/大营 [:：] 武将 [：战法…]`（官方攻略与多数大神文都用这个）
 *   ② 无名连排式：连续三行 `武将 [：战法…]`（原文常用小标题分段，如「二赛季郭狗配置如下」后三行）
 * 每块带 `start/end` 偏移与原文片段（evidence），供注册器按块分组、供修复脚本回填 `blockId`。
 *
 * ⚠️ 只做结构识别，**不判断这队强不强、不猜武将版本**（那是卡表匹配与引擎的事）。
 * ⚠️ 识别不出的文章返回空数组 —— 宁可让调用方回退旧状态机，也不要瞎切。
 */

/** 一个阵容块里的单格（名字与战法保持原文写法，不做归一） */
export interface RawBlockSlot {
  pos: '大营' | '中军' | '前锋' | null;
  /** 原文武将名（含括注/别名，未归一） */
  hero: string;
  /** 原文战法写法（未归一，可能含「+」「、」「，」分隔或括注备选） */
  skills: string[];
  /** 该格原文整行（留证用） */
  raw: string;
}

export interface TeamBlock {
  /** 块序号（0 起），回填成槽位的 blockId */
  index: number;
  /** 块在原文中的字符偏移 */
  start: number;
  end: number;
  /** 块内三格（识别到几个给几个，通常 3） */
  slots: RawBlockSlot[];
  /** 块前一行原文（常是小标题，如「二赛季郭狗配置如下」）—— 人工核对时最有用的一句 */
  heading: string;
  /** 块原文片段 */
  evidence: string;
}

const POS = ['前锋', '中军', '大营'] as const;
type Pos = (typeof POS)[number];

/**
 * 一行里出现的位置词 → 位置。
 * ---------------------------------------------------------------------------
 * 支持四种写法（**2026-12-13 扩**：只认行首会漏掉大批规范攻略）：
 *   ① 行首标位：`大营：关羽  一骑当千` / `大营 关羽…`
 *   ② 括号标位：`XP关羽（大营）：【谋定后动】+【一骑当千】` ← 官方/大神常见体例
 *   ③ 行尾标位：`关羽 一骑当千（大营）`
 *   ④ 名后缀标位：`张机大营带这个印` / `祝融中军` / `曹操前锋` ← 名字后直接跟站位词
 * 括号里出现位置词时优先用它（②最明确，不会与武将名里的字冲突）。
 */
function posOf(line: string): Pos | null {
  // ② 括号标位（优先级最高）
  const paren = line.match(/[（(]\s*(前锋|中军|大营)\s*[）)]/);
  if (paren) return paren[1] as Pos;
  // ① 行首标位
  for (const p of POS) if (line.startsWith(p)) return p;
  // ③ 行尾标位（行末括号）
  const tail = line.match(/[（(]\s*(前锋|中军|大营)\s*[）)]\s*$/);
  if (tail) return tail[1] as Pos;
  // ④ 名后缀标位：武将名后紧跟站位词（「张机大营带这个印」「祝融中军」）
  const after = line.match(/^([一-龥A-Za-z]{2,5}?)(前锋|中军|大营)(.*)$/);
  if (after) return after[2] as Pos;
  return null;
}

/**
 * 拆出「武将名」与「战法串」：`大营：灵帝【帝临回光】+【火积】` / `荀彧:楚歌，深谋，轻骑`
 *
 * ⚠️ 2026-12-13 扩：站位可能写在**括号里**（`XP关羽（大营）：【谋定后动】…`），
 *   此时武将名在括号**之前**，不能按「行首站位」那套切法处理。
 *   做法：先定位站位括号，把括号**整体摘掉**再切武将名/战法串，位置单独记。
 */
function splitLine(line: string): { pos: Pos | null; hero: string; skills: string[] } | null {
  let rest = line;

  // ④ 名后缀标位：「张机大营带这个印」/「祝融中军」/「曹操前锋」
  //    站位词在**武将名后面**，必须在 pos 判断之前处理（否则会被当成行首标位切错）。
  //    名字限定 2~5 字纯中文/字母 —— 「礼包码」「1礼包内容」这类噪声不会命中。
  const after = rest.match(/^([一-龥A-Za-z]{2,5}?)(前锋|中军|大营)(.*)$/);
  if (after && !/^[（(]/.test(rest)) {
    const hero = after[1].trim();
    const tailRaw = after[3].replace(/^[\s:：]+/, '');
    return buildSlot(after[2] as Pos, hero, tailRaw);
  }

  const pos = posOf(line);

  if (pos) {
    // ②/③ 括号标位：摘掉「（大营）」这段，站位已由 posOf 记下
    const posPat = /[（(]\s*(前锋|中军|大营)\s*[）)]/;
    const m = rest.match(posPat);
    if (m && m.index !== undefined) {
      // 括号前的内容 = 武将名部分；括号后 = 战法部分
      const before = rest.slice(0, m.index).trim();
      const after = rest.slice(m.index + m[0].length);
      if (before) {
        // 「大营：关羽」行首写法：before 里可能还带站位词
        const lead = before.match(/^(前锋|中军|大营)\s*[:：]?\s*(.*)$/);
        const heroPart = lead ? lead[2].trim() : before;
        const colon = after.indexOf(':') >= 0 ? after.indexOf(':') : after.indexOf('：');
        const skillPart = colon >= 0 ? after.slice(colon + 1) : after;
        return buildSlot(pos, heroPart, skillPart);
      }
      // 括号在行首（行尾标位）：整个 rest 的冒号后是战法
      const colon = rest.indexOf(':') >= 0 ? rest.indexOf(':') : rest.indexOf('：');
      const heroPart = colon >= 0 ? rest.slice(0, colon).trim() : '';
      const skillPart = colon >= 0 ? rest.slice(colon + 1) : '';
      return buildSlot(pos, heroPart, skillPart);
    }

    // ① 行首标位
    rest = rest.slice(pos.length);
  }
  rest = rest.replace(/^[\s:：]+/, '');
  if (!rest) return null;
  /**
   * 武将名到第一个分隔点为止。分隔点有三种：
   *   ① `：`/`:`   —— 「大营：关羽」
   *   ② `【`      —— 「关羽【一骑当千】」
   *   ③ **空格**  —— 「大营 关羽 一骑当千」（官方/大神常见的空格式）
   * ③ 最容易漏：旧实现只认 ①②，导致「中军 张机 始计」这类**整行切不出**。
   */
  const m = rest.match(/^([^：:【\s]{2,10}?)(?:\s*[:：]|\s*【|\s+|$)/);
  if (!m) return null;
  const hero = m[1].trim();
  if (!hero || hero.length < 2) return null;
  // 名字之后的分隔符一并吃掉，【 要留着（它是第一本战法的左括号）
  const endedWithColon = /[:：]$/.test(m[0]);
  const tail = rest.slice(endedWithColon ? m[0].length : Math.max(0, m[0].length - 1));
  return buildSlot(pos, hero, tail);
}

/** 从「武将名 + 战法串」组装一格（战法按分隔符切，并滤掉说明性词） */
function buildSlot(pos: Pos | null, heroRaw: string, tailRaw: string): { pos: Pos | null; hero: string; skills: string[] } | null {
  // 武将名里可能带括注（「鬼吕（群）」）—— 括注去掉，但**不**把站位括注当武将名的一部分
  const hero = heroRaw.replace(/[（(][^）)]*[）)]/g, '').trim();
  if (!hero || hero.length < 2) return null;
  // 战法：去掉括注里的话（那是备选/说明），再按 + 、 ， / 空格 切成名字
  const noParen = tailRaw.replace(/（[^）]*）/g, '').replace(/\([^)]*\)/g, '');
  const skills = noParen
    .replace(/【|】/g, '|')
    // ⚠️ 空格也是分隔符（2026-12-13 补）：原文常写「大营张角 楚歌四起 深谋远虑/谋定后动」，
    //    不切空格会得到「楚歌四起 深谋远虑」这个 12 字的整串，被 length≤8 过滤掉 → **战法整条丢失**。
    .split(/[+＋、，,/／|｜\s]+/)
    .map((s) => s.trim())
    // 战法名不带口语标点 —— 这一条把「混乱:无法普攻！」这类**说明行**挡在块外
    // （原文解释控制效果时常写成「混乱：无法普攻！」「暴走：敌我不分」，与配置行同形）
    .filter((s) => s && s.length >= 2 && s.length <= 8 && !/[！？。；;!?~～…]/.test(s));
  return { pos, hero, skills };
}

/**
 * 非配置行的噪声词（2026-12-13 补）
 * ---------------------------------------------------------------------------
 * 官网文章的固定模板（礼包码、FAQ、问卷、攻略目录）会混进正文，
 * 实测官网 661 个「无站位三格块」里 **595 个是纯噪声**（礼包码/礼包内容/领取说明…）。
 * 这些行形如「礼包码：ST666」，与配置行同形，靠标点排不掉，必须按词表挡。
 */
const NOISE_LINE = [
  '礼包码', '礼包内容', '领取说明', '安卓用户', 'ios用户', '预约', '下载', '安装',
  '客服', '反馈', '举报', '邮箱', '群号', 'qq群', '公众号', '关注',
  '选项', '单选', '多选', '性别是', '年龄是', '大世界', '无界', '混战',
  '名将', '养成', '军士', '追击', '本内容', '如下所示', '点击', '扫码',
];

/** 判断某行是否像「武将[：战法]」的配置行（排除纯说明文字） */
function looksLikeConfig(line: string, opts: { allowNoPos: boolean }): { pos: Pos | null; hero: string; skills: string[] } | null {
  const t = line.trim();
  if (!t || t.length > 80) return null;
  // 说明性文字常见标记，直接排掉
  if (/[。，、；]第|[。]$|如下|配置|搭配|思路|总结|推荐|注意|可以|如果|建议/.test(t) && !/[:：]/.test(t)) return null;
  // 官网模板噪声（礼包码/FAQ/问卷…）
  for (const w of NOISE_LINE) if (t.includes(w)) return null;
  const r = splitLine(t);
  if (!r) return null;
  // 无标位的行更像是散文里提到武将，收紧：必须带冒号 + 有战法
  if (!r.pos && (!opts.allowNoPos || !r.skills.length)) return null;
  return r;
}

/**
 * 把原文切成阵容块。
 * @param text 攻略正文（`ds_articles` / `articles` 等库里的 `text`）
 * @param opts.maxSpan 三格之间的最大字符跨度，缺省 400（超过说明是两套阵容被空行隔开）
 */
export function parseTeamBlocks(
  text: string,
  opts: { maxSpan?: number; allowNoPos?: boolean } = {},
): TeamBlock[] {
  const maxSpan = opts.maxSpan ?? 400;
  const allowNoPos = opts.allowNoPos ?? true;
  if (!text || text.length < 20) return [];
  const lines = text.split('\n');

  // 先算出每行的偏移，便于把块映射回原文
  const offsets: number[] = [];
  let acc = 0;
  for (const l of lines) {
    offsets.push(acc);
    acc += l.length + 1;
  }

  const rows: Array<{ i: number; pos: Pos | null; hero: string; skills: string[]; raw: string; off: number }> = [];
  for (let i = 0; i < lines.length; i++) {
    const r = looksLikeConfig(lines[i], { allowNoPos });
    if (r) rows.push({ i, pos: r.pos, hero: r.hero, skills: r.skills, raw: lines[i].trim(), off: offsets[i] });
  }

  const blocks: TeamBlock[] = [];
  const used = new Set<number>();
  const push = (win: typeof rows, startOff: number, headingIdx: number) => {
    if (win.length < 3) return;
    const start = startOff;
    const end = win[win.length - 1].off + win[win.length - 1].raw.length;
    blocks.push({
      index: blocks.length,
      start,
      end,
      slots: win.map((r) => ({ pos: r.pos, hero: r.hero, skills: r.skills, raw: r.raw })),
      heading: headingIdx >= 0 ? lines[headingIdx].trim().slice(0, 60) : '',
      evidence: text.slice(start, end).slice(0, 400),
    });
    for (const r of win) used.add(r.i);
  };

  // ① 优先：带标位的三连（前锋/中军/大营 各一次，顺序任意）
  let i = 0;
  while (i < rows.length - 2) {
    const win = rows.slice(i, i + 3);
    const span = win[2].off - win[0].off;
    if (win.every((r) => r.pos) && new Set(win.map((r) => r.pos)).size === 3 && span <= maxSpan && !win.some((r) => used.has(r.i))) {
      push(win, win[0].off, win[0].i - 1);
      i += 3;
      continue;
    }
    i += 1;
  }
  // ② 其次：无标位三连（原文常以「XX配置如下」开场，连续三行写将+战法）
  i = 0;
  while (i < rows.length - 2) {
    const win = rows.slice(i, i + 3);
    const span = win[2].off - win[0].off;
    const heroes = new Set(win.map((r) => r.hero));
    const skillTotal = win.reduce((n, r) => n + r.skills.length, 0);
    if (
      win.every((r) => !r.pos || allowNoPos) &&
      win.filter((r) => !r.pos).length >= 2 &&
      heroes.size === 3 &&
      span <= maxSpan &&
      !win.some((r) => used.has(r.i)) &&
      win.every((r) => r.skills.length) &&
      // 真配置每将至少写一本战法、三格合计明显多于「一人一句说明」；这条配合上面的标点过滤
      // 把「混乱：无法普攻！/ 暴走：敌我不分 / 怯战：不能普攻」这类同形说明行拒掉
      skillTotal >= 4
    ) {
      push(win, win[0].off, win[0].i - 1);
      i += 3;
      continue;
    }
    i += 1;
  }

  return blocks.sort((a, b) => a.start - b.start).map((b, k) => ({ ...b, index: k }));
}

/**
 * 在块列表里找「恰好覆盖这三将」的那一块（顺序无关）。
 * 用于修复脚本：给定语料登记的三将，返回原文里真正写它们的那一块。
 */
export function findBlockForHeroes(blocks: readonly TeamBlock[], heroes: readonly string[]): TeamBlock | null {
  const want = heroes.map((h) => h.trim()).filter(Boolean);
  if (want.length !== 3) return null;
  const hit = blocks.find((b) => {
    const got = b.slots.map((s) => s.hero);
    return want.every((h) => got.some((g) => g === h || g.includes(h) || h.includes(g)));
  });
  return hit ?? null;
}
