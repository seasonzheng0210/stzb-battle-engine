/**
 * 出处 → 原文链接解析
 * ---------------------------------------------------------------------------
 * 队伍库里的出处是「《标题》（来源）」这种人工摘要串，**没有 URL**。
 * 用户 2026-11-29 要求「队伍和平替出处要有链接」，所以这里把摘要串解析成结构：
 *
 *   `《三月最强六队》（网易大神）` → { title: '三月最强六队', url: 'https://ds.163.com/article/...', how: 'exact' }
 *
 * 解析三层（宁可少给链接，也不给错链接）：
 *   ① exact  —— 标题与语料条目规范化后完全一致
 *   ② fuzzy  —— bigram 覆盖率 ≥0.86（标题被改写一点点，主题仍是同一篇）
 *   ③ 没有   —— url 留空，前端标「无链接」，绝不猜
 *
 * 语料来源：articles / ds_articles / zhihu_articles 三份抓取结果 + cards.json 的 evidence。
 */
import { readFileSync } from 'node:fs';

export interface SourceLink {
  /** 出处标题（取自出处串里的《…》，没有书名号就用整串） */
  title: string;
  /** 原文链接；undefined = 没解析到，不要伪造 */
  url?: string;
  /** 解析方式 */
  how: 'exact' | 'fuzzy' | 'none';
  /** 相似度（exact = 1） */
  score: number;
  /** 语料里那篇的标题（fuzzy 时用来给用户核对） */
  articleTitle?: string;
}

const norm = (s: string): string =>
  s
    .replace(/[《》「」“”"'（）()【】\s·、,，.。!！?？:：\-—/|_]/g, '')
    .replace(/来自大神率土之滨圈子|网易大神|大神$/g, '')
    .toLowerCase();

/**
 * 去掉括号里的「来源 / 计数 / 作者」尾巴。
 *
 * ★ 为什么需要（2026-11-29）：`norm()` 只删括号**符号**、不删括号**内容**，
 *   于是 evidence 里的「（1 篇提及）」「（网易大神 2025）」「（多篇一致）」
 *   会被当成标题的一部分，把 20 多篇本来能 exact 命中的文章挤到 fuzzy 0.83 以下，
 *   白白丢掉链接。
 *   但不能无脑删所有括号 —— 「（白板攻略来了！）」「（低成本乱杀）」这种是标题主体。
 *   所以这里只删「短、且像来源标注」的括号：≤8 字、不含感叹/问号。
 */
const stripSourceParen = (s: string): string =>
  s
    .replace(/[（(]([^）)]{0,12})[）)]/g, (whole, inner: string) =>
      /篇提及|网易大神|微信|官网|多篇|率土之滨|周刊|观察|@|一致|知乎|大神/.test(inner) ||
      (inner.length <= 8 && !/[！!？?]/.test(inner))
        ? ''
        : whole,
    )
    .replace(/@\S+/g, '');

interface Entry {
  k: string;
  /** 去掉来源尾巴后的 key（用户写「（1 篇提及）」，语料里没有） */
  k2: string;
  url: string;
  title: string;
}

let cache: Entry[] | null = null;

/**
 * 把三份语料文件里的「文章数组」取出来。
 *
 * ★★ **坑（2026-11-29 实证）**：`articles.json` / `ds_articles.json` 是
 *    `{ generatedAt, articles: { <id>: {...} } }` 的**嵌套对象**，不是裸数组。
 *    旧代码 `Object.values(d)` 拿到的是 `[generatedAt 字符串, articles 对象]`，
 *    `a?.title` 全是 undefined ⇒ **大神 512 篇一篇都没进索引**，
 *    于是所有「公众号/大神」出处的下载链接全部解析失败（97 条只有标题）。
 *    `zhihu_articles.json` 又把数组放在 `items` 里。三种形状都要认。
 */
function listOf(d: unknown): Array<{ title?: string; url?: string }> {
  if (Array.isArray(d)) return d as Array<{ title?: string; url?: string }>;
  const o = d as Record<string, unknown> | null;
  for (const k of ['articles', 'items', 'cards', 'list']) {
    const v = o?.[k];
    if (v && typeof v === 'object') return Object.values(v as Record<string, unknown>) as Array<{ title?: string; url?: string }>;
  }
  return Object.values(o ?? {}) as Array<{ title?: string; url?: string }>;
}

function entries(): Entry[] {
  if (cache) return cache;
  const out: Entry[] = [];
  const push = (title?: string, url?: string): void => {
    if (!title || !url || !/^https?:/.test(url)) return;
    const k = norm(title);
    if (k.length < 4) return;
    out.push({ k, k2: norm(stripSourceParen(title)), url: decodeURI(url), title });
  };
  for (const f of ['articles', 'ds_articles', 'zhihu_articles']) {
    const d = JSON.parse(readFileSync(`web/data/guides/${f}.json`, 'utf8')) as unknown;
    for (const a of listOf(d)) push(a?.title, a?.url);
  }
  const c = JSON.parse(readFileSync('web/data/guides/cards.json', 'utf8')) as unknown;
  for (const card of listOf(c) as Array<{ evidence?: Array<{ title?: string; url?: string }> }>) {
    for (const e of card.evidence ?? []) push(e.title, e.url);
  }
  cache = out;
  return out;
}

const bigrams = (s: string): Map<string, number> => {
  const m = new Map<string, number>();
  for (let i = 0; i < s.length - 1; i++) {
    const g = s.slice(i, i + 2);
    m.set(g, (m.get(g) ?? 0) + 1);
  }
  return m;
};

/** a 的 bigram 有多大比例出现在 b 里（≒ a 被 b 覆盖多少） */
const cover = (a: string, b: string): number => {
  const A = bigrams(a);
  const B = bigrams(b);
  let inter = 0;
  let tot = 0;
  for (const [g, n] of A) {
    tot += n;
    inter += Math.min(n, B.get(g) ?? 0);
  }
  return tot ? inter / tot : 0;
};

/** 人工补的链接（`source_links_manual.json`），优先于自动匹配 */
let manual: Record<string, string> | null = null;
function manualMap(): Record<string, string> {
  if (manual) return manual;
  try {
    manual = JSON.parse(readFileSync('web/data/guides/source_links_manual.json', 'utf8')) as Record<string, string>;
  } catch {
    manual = {};
  }
  return manual;
}

/** 解析一个出处标题 */
export function resolveTitle(title: string): SourceLink {
  const k = norm(title);
  if (!k) return { title, how: 'none', score: 0 };

  const m = manualMap();
  for (const [k2, url] of Object.entries(m)) {
    if (norm(k2) === k) return { title, url, how: 'exact', score: 1, articleTitle: k2 };
  }

  const idx = entries();
  const k2 = norm(stripSourceParen(title));
  const keys = k2 && k2 !== k ? [k, k2] : [k];
  for (const kk of keys) {
    const ex = idx.find((x) => x.k === kk || x.k2 === kk);
    if (ex) return { title, url: ex.url, how: 'exact', score: 1, articleTitle: ex.title };
  }

  let best: (Entry & { s: number }) | null = null;
  for (const x of idx) {
    let s = 0;
    for (const kk of keys) s = Math.max(s, cover(kk, x.k), cover(kk, x.k2));
    if (!best || s > best.s) best = { ...x, s };
  }
  if (best && best.s >= 0.86) {
    return { title, url: best.url, how: 'fuzzy', score: Number(best.s.toFixed(3)), articleTitle: best.title };
  }
  return { title, how: 'none', score: best ? Number(best.s.toFixed(3)) : 0 };
}

/**
 * 解析一条出处串（可能含多个《标题》，也可能只是「标题（来源）」）。
 * 返回 1..n 条，顺序按原文出现顺序。
 */
export function resolveSource(raw: string): SourceLink[] {
  const s = String(raw ?? '').trim();
  if (!s) return [];
  const titles = [...s.matchAll(/《([^》]+)》/g)].map((m) => m[1]!.trim()).filter(Boolean);
  if (titles.length) return titles.map(resolveTitle);
  // 没有书名号：去掉尾部「（来源）」「（1 篇提及）」这类
  const cleaned = s.replace(/[（(][^）)]*[）)]/g, '').trim();
  return [resolveTitle(cleaned || s)];
}

/** 只给内部调试用 */
export const _corpusSize = (): number => entries().length;
