/**
 * 成型体系「黑话」→ 官方阵容 id
 * ---------------------------------------------------------------------------
 * 用户 2026-10-27：「我连接了云模型，问了流氓队，回答的东西不是我想要的」。
 *
 * 根因不是缺数据 —— `lineups.ts` 里本来就有 `guilv_liumang`（鬼吕流氓：
 * 孙权 + 张机 + 鬼吕，核心 始计 + 浑水摸鱼）。问题是**没有入口把用户的说法映射过去**：
 *   · `parseIntent` 不认识「流氓」二字 → 意图里没有任何体系线索；
 *   · 引擎把 11 支官方队**全都**当起点种子跑一遍 → 谁分高出谁；
 *   · 于是用户点名要流氓队，拿到的可能是三曹。
 *
 * 这里只做一件事：**文本 → 体系 id**，零依赖（不碰英雄表/战法表），
 * 所以浏览器和 node 都能用，也方便单测。
 *
 * 数据诚实：别名只收**攻略里真出现过**的叫法（网易大神《流氓队全面分析》
 * 《贫民配将法则——流氓队》《全面剖析流氓队》等标题与正文），不自己造。
 */

/** 体系 id → 玩家会怎么说（全部小写不敏感；匹配前会去掉空白） */
export const LINEUP_ALIASES: Record<string, string[]> = {
  sancao: ['三曹', '三曹队', '曹魏三曹', '攻其体系'],
  zhumadao: ['朱马刀', '朱马刀队'],
  pangliuma: ['庞刘马', '垒实队', '垒石队'],
  shuxingdao: ['属性刀'],
  yuanshu_liubei_dianwei: ['袁术刘备典韦', '百战队'],
  wangyi_fadao: ['王异法刀', '法刀'],
  pangzhangyu: ['胖章鱼', '肉法队'],
  baowendao: ['豹纹刀'],
  chengyu_weizhi: ['程昱魏智', '魏智', '双封队'],
  // 「流氓」是本项目最典型的黑话：孙权+张机+关银屏/鬼吕 + 始计/浑水
  guilv_liumang: ['流氓队', '流氓', '鬼吕流氓', '孙权流氓', '关妹流氓', '吕布流氓', '始计浑水', '始计队', '孙张关'],
  sanma: ['三马', '三马队', '马家军'],
};

/**
 * 否定词（体系名 / 武将名 / 机制词共用）。
 * `没带` 要排在 `没` 前面 —— 判断用 `includes`，长词先匹配才不会被拆碎。
 */
export const NEGATION_WORDS = ['不要', '别', '不想', '不需要', '去掉', '排除', '避免', '讨厌', '没有', '没带', '没', '缺', '少', '不带', '不用', '别用'];

/** 分句边界：否定词**不能跨分句**生效 */
const CLAUSE_BREAK = /[，,。；;、！!？?：:\s]/;

/**
 * 位置 `pos` 处的词是否被否定 —— 只看**同一分句内紧邻的 6 个字**。
 *
 * 为什么必须分句（2026-10-27 踩到）：
 *   「我没有吕布，**来个流氓队**」用旧的固定 8 字窗口会把「没有」算到「流氓队」头上
 *   → 用户点名要流氓队，却被解析成「排除流氓队」。否定词跨逗号就是另一个意思了。
 */
export function isNegatedAt(text: string, pos: number): boolean {
  const pre = text.slice(Math.max(0, pos - 6), pos);
  let seg = pre;
  for (let i = pre.length - 1; i >= 0; i -= 1) {
    if (CLAUSE_BREAK.test(pre[i]!)) {
      seg = pre.slice(i + 1);
      break;
    }
  }
  return NEGATION_WORDS.some((w) => seg.includes(w));
}

export interface LineupAliasHit {
  /** 命中的体系 id */
  id: string;
  /** 命中的那个说法（原样，便于回显「你说的『流氓队』= 鬼吕流氓」） */
  alias: string;
  /** 被否定词否掉了（「不要流氓队」） */
  negated: boolean;
}

/** 全部「别名 → id」，按别名长度**降序**（长的优先：`三曹队` 先于 `三曹`） */
const ALIAS_LIST: Array<{ alias: string; id: string }> = Object.entries(LINEUP_ALIASES)
  .flatMap(([id, list]) => list.map((alias) => ({ alias: alias.toLowerCase(), id })))
  .sort((a, b) => b.alias.length - a.alias.length);

/** 去掉空白 + 转小写（用户可能打「流氓 队」） */
function normalize(text: string): string {
  return text.replace(/\s+/g, '').toLowerCase();
}

/**
 * 从一句话里找用户点名的体系。
 * **最长别名优先**，且同一个位置被长别名吃掉后不再重复命中
 * （否则「鬼吕流氓」会同时命中「流氓」）。
 */
export function matchLineupAliases(text: string): LineupAliasHit[] {
  const norm = normalize(text);
  if (!norm) return [];
  const hits: LineupAliasHit[] = [];
  // 已被更长的别名占用的字符位
  const taken = new Array<boolean>(norm.length).fill(false);

  for (const { alias, id } of ALIAS_LIST) {
    let from = 0;
    for (;;) {
      const pos = norm.indexOf(alias, from);
      if (pos < 0) break;
      from = pos + 1;
      // 这一段已经被更长的别名吃掉了，跳过
      let overlap = false;
      for (let k = pos; k < pos + alias.length; k += 1) if (taken[k]) { overlap = true; break; }
      if (overlap) continue;
      for (let k = pos; k < pos + alias.length; k += 1) taken[k] = true;

      // 否定判断：**同一分句内**紧邻的 6 个字里有否定词
      const negated = isNegatedAt(norm, pos);
      if (!hits.some((h) => h.id === id)) hits.push({ id, alias, negated });
    }
  }
  return hits;
}

/** 只要**未被否定**的体系 id（parseIntent 用这个） */
export function matchedLineupIds(text: string): string[] {
  return matchLineupAliases(text).filter((h) => !h.negated).map((h) => h.id);
}

/** 测试用：拿别名表（校验每个 id 都真实存在） */
export function __lineupAliasTable(): Record<string, string[]> {
  return LINEUP_ALIASES;
}
