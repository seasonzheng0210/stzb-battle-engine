/**
 * 从攻略原文里抽「加点 / 兵种+特性 / 宝物 / 陈寿」四项，产出 `web/data/hero_advice.json`
 * ---------------------------------------------------------------------------
 * 为什么要这个文件：`plan_agent`/网页只能给「阵容 + 战法」，而交付标配是五项。
 * 这四项**没有**任何现成结构化数据（`lineups.ts` 只有 11 支官方队的 `points`），
 * 攻略原文里却是**模板化成段写的**：
 *   「加点：木鹿大王 攻击　兀突骨 攻击　典韦 防御」
 *   「三、兵种特性及陈寿特性推荐　兵种特性：木鹿大王：象兵挫锐难测 …」
 *   「5、宝物推荐　xp孙权：筹算游飘　刘备：仁心博浪」
 *   「4、陈寿推荐　①xp孙权：转蜀阵营/精进谋」
 * 所以按「段标题 → 段内『将名 + 值』」抽，抽不到就留空（页面显「—（原文未给）」）。
 *
 * ★ 铁律：**只抽，不许猜**。值必须命中源码里的白名单（兵种/特性/宝物/陈寿），
 *   否则丢弃；陈寿的「加c」这类歧义写法**原样保留**不归一。
 *
 * 用法：node scripts/guides/build_hero_advice.mjs
 * 产物：web/data/hero_advice.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (p) => fs.readFileSync(path.join(REPO, p), 'utf8');
const readJson = (p) => JSON.parse(read(p));

// ── 1. 白名单（全部从源码解析，不手抄）────────────────────────────────────
const HEROES = readJson('web/data/heroes.json');
const HERO_NAMES = [...new Set(HEROES.map((h) => h.name))].sort((a, b) => b.length - a.length);

/** 兵种：以官方生成的 `hero_troops.json` 为准（17 个），补一个引擎里有的「木牛流马」。
 *  ⚠️ 别从 `secondaryTroops.ts` 正则抓 —— 那文件后半还有一张**人物名**表（蔡夫人/荀攸/华佗…），
 *  第一版就是这么把「荀攸」当成兵种的。 */
const TROOPS = (() => {
  const set = new Set();
  const ht = readJson('web/data/hero_troops.json');
  for (const v of Object.values(ht)) for (const t of v.o ?? []) set.add(t);
  set.add('木牛流马');
  return [...set].sort((a, b) => b.length - a.length);
})();

/** 兵种特性：`src/engine/secondaryTroop.ts` 的 FAMILY_TRAITS */
const TRAITS = (() => {
  const src = read('src/engine/secondaryTroop.ts');
  const block = src.match(/FAMILY_TRAITS[\s\S]{0,600}?\};/)?.[0] ?? '';
  const set = new Set();
  for (const m of block.matchAll(/'([\u4e00-\u9fa5]{2})'/g)) set.add(m[1]);
  return [...set];
})();

/** 宝物名：**只取 `TREASURES` 常量块里 6 空格缩进的顶层 `name`**。
 *  ⚠️ 两个坑（都踩过）：
 *   ① 整文件抓 `"name":` ⇒ 把 `AFFIXES`（词条）也算进来；
 *   ② 抓块内任意 `"name":` ⇒ 把 `effects[].name`（骁锐/陷阵/英勇…）也当宝物名。
 *  宝物是 6 空格缩进的顶层字段，effect 的 name 是 10 空格 —— 用缩进区分。
 */
const TREASURES = (() => {
  const src = read('src/data/treasures.ts');
  const from = src.indexOf('export const TREASURES');
  const to = src.indexOf('export const TREASURES_BY_ID');
  const block = src.slice(from, to > from ? to : undefined);
  const set = new Set();
  for (const m of block.matchAll(/^ {6}"name":\s*"([^"]{2,6})"/gm)) set.add(m[1]);
  return [...set].sort((a, b) => b.length - a.length);
})();

/** 词条（宝物前缀词：英勇/骁锐/筹算/天资…）＝ effect 的 name，缩进比顶层 name 更深。
 *  只用来把「英勇彤素」拆成 词条+宝物，**不单独当宝物展示**。 */
const AFFIXES = (() => {
  const src = read('src/data/treasures.ts');
  const from = src.indexOf('export const TREASURES');
  const to = src.indexOf('export const TREASURES_BY_ID');
  const block = src.slice(from, to > from ? to : undefined);
  const set = new Set();
  // effect 条目的 name 缩进是 10 空格，但不同段落可能差一格 ⇒ 抓「缩进 >6」的全部
  for (const m of block.matchAll(/^ {7,12}"name":\s*"([^"]{2,4})"/gm)) set.add(m[1]);
  return [...set].sort((a, b) => b.length - a.length);
})();

/** 陈寿特性：`src/data/chenshouFeatures.ts` 的 name */
const CHENSHOU = (() => {
  const src = read('src/data/chenshouFeatures.ts');
  const set = new Set();
  for (const m of src.matchAll(/name:\s*'陈寿·([^']+)'/g)) set.add(m[1]);
  return [...set].sort((a, b) => b.length - a.length);
})();

/** 陈寿特性匹配器：白名单驱动。
 *  攻略至少有四种写法，逐条都得认：
 *    ① 出师·持重 / 出师持重 / 出师-持重（点位被写掉）
 *    ② 精进/昂扬-谋（**共享后缀**，不展开只能抓到后一个）
 *    ③ 只写后缀：凌统携带「出师持重」、曹操携带「争先降c」
 *    ④ 转吴阵营 / 改为蜀阵营 —— 这是【纵横】的具体用法（官方 desc：令武将改为享受特定阵营加成）
 *  ⚠️ 以前用「精进[攻防谋速]」这类手写正则，抽出来是「精进攻」（少点号、非名单名），
 *  还额外产出「转魏国阵营」（当特性名用）⇒ 现在一律回写名单标准名，原话只进 note。 */
const CS_GROUPS = (() => {
  const g = new Map();
  for (const n of CHENSHOU) {
    const [base, suf] = n.split('·');
    if (!g.has(base)) g.set(base, new Set());
    if (suf) g.get(base).add(suf);
  }
  return [...g].map(([base, sufs]) => ({ base, sufs: [...sufs].sort((a, b) => b.length - a.length) }));
})();
const CS_BASES = CS_GROUPS.map((g) => g.base).sort((a, b) => b.length - a.length);
const CS_SUFS = [...new Set(CS_GROUPS.flatMap((g) => g.sufs))].sort((a, b) => b.length - a.length);
const CS_SEP = '[·・\\-－—/／]';
const ESC_RE = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** 只写后缀的短写 → 标准名（持重/争先 是少见词，误伤概率低，但仍要求上下文有「携带/带/配」） */
const CS_SHORT = { 持重: '出师·持重', 争先: '出师·争先' };

/** 「精进/昂扬-谋」→「精进·谋/昂扬·谋」 */
function expandSharedSuffix(s) {
  const bases = CS_BASES.map(ESC_RE).join('|');
  const sufs = CS_SUFS.map(ESC_RE).join('|');
  return s.replace(
    new RegExp(`(${bases})((?:/(?:${bases})+))[·・\\-－—](${sufs})`, 'g'),
    (_m, first, rest, suf) => [first, ...rest.split('/').slice(1)].map((x) => `${x}·${suf}`).join('/'),
  );
}

function parseChenshou(raw) {
  const t = expandSharedSuffix(raw);
  const out = [];
  const add = (v, note) => {
    if (!v || out.some((x) => x.v === v)) return; // 同一将同一特性只留一条
    out.push(note ? { v, note } : { v });
  };
  for (const g of CS_GROUPS) {
    if (!g.sufs.length) {
      // 独立名（纵横 / 砥砺 / 敏学 / 长驱 / 拔城）：排除「英雄纵横」赛季名
      if (new RegExp(`(?<!英雄)${ESC_RE(g.base)}`).test(t)) add(g.base);
      continue;
    }
    const re = new RegExp(`${ESC_RE(g.base)}${CS_SEP}?(${g.sufs.map(ESC_RE).join('|')})`, 'g');
    for (const m of t.matchAll(re)) add(`${g.base}·${m[1]}`);
  }
  // ③ 只写后缀
  for (const [short, full] of Object.entries(CS_SHORT)) {
    if (!out.some((x) => x.v === full) && new RegExp(`携带|带上?|选|配`).test(t) && t.includes(short)) add(full);
  }
  // ④ 转阵营 = 纵横
  const fa = t.match(/转([蜀魏吴汉群晋])(?:国)?(?:阵营)?|改为([蜀魏吴汉群晋])(?:国)?(?:阵营)?/);
  if (fa) add('纵横', `转${fa[1] ?? fa[2]}阵营`);
  return out;
}

/** 兵种简称 → 全名。攻略里爱写「重步」「轻骑」「弓骑」，白名单是全名，不映射就漏。 */
const TROOP_ALIAS = {
  重步: '重步兵',
  轻骑: '轻骑兵',
  重骑: '重骑兵',
  铁骑: '铁骑兵',
  弓骑: '弓骑兵',
  长弓: '长弓兵',
  长枪: '长枪兵',
  藤甲: '藤甲兵',
  白毦: '白毦兵',
  解烦: '解烦兵',
  白衣: '白衣死士',
  弩: '弩兵',
};

/** 体系名 + 别名（用于把一段推荐归到某个体系） */
const SYSTEM_ALIAS = (() => {
  const cards = readJson('web/data/guides/cards.json').cards;
  return cards
    .filter((c) => c.type === 'system')
    .map((c) => ({ name: c.name, keys: [...new Set([c.name, ...(c.aliases ?? [])])].sort((a, b) => b.length - a.length) }));
})();

// ── 2. 语料 ────────────────────────────────────────────────────────────────
const ARTICLES = (() => {
  const out = [];
  for (const f of ['web/data/guides/articles.json', 'web/data/guides/ds_articles.json']) {
    const j = readJson(f);
    for (const [k, v] of Object.entries(j.articles ?? {})) {
      const body = v.body || v.text || v.content || '';
      if (!body) continue;
      out.push({ id: k, title: v.title || '', body });
    }
  }
  // extra_articles.json（后补抓的文章：公众号/官方站/站外，2026-12-05 起）
  const extra = readJson('web/data/guides/extra_articles.json');
  for (const [k, v] of Object.entries(extra.articles ?? extra)) {
    const body = v.text || v.body || '';
    if (!body) continue;
    out.push({ id: k, title: v.title || k, body });
  }
  return out;
})();

// ── 3. 段标题 ─────────────────────────────────────────────────────────────
/** 四个段标题。注意攻略常把「兵种特性及陈寿特性推荐」写在一行，所以兵种段要能吞到陈寿段 */
const SECTIONS = [
  { kind: 'points', re: /(?:队伍|武将|属性)?加点/ },
  { kind: 'troop', re: /兵种(?:特性)?(?:及|和|与)?(?:陈寿特性)?(?:推荐)?/ },
  { kind: 'chenshou', re: /陈寿(?:特性)?(?:推荐)?/ },
  { kind: 'treasure', re: /宝物(?:推荐|选择|搭配|分析)?/ },
];

/** 段标题之后取多远（字符）。攻略一段通常 <400 字，取到下一个标题或这个上限 */
const SECTION_MAX = 400;

/** 攻略常把「加点 / 特性 / 兵种 / 宝物」压在同一行 ⇒ 在这些段里补跑下面几个解析器。
 *  加点不跨段跑（正则太宽，一段就是全库的「全攻」）；兵种靠白名单全名/简称，
 *  特性靠 15 个固定词，精度可控。 */
const CROSS_FROM = ['points', 'troop'];
const CROSS_KINDS = ['chenshou', 'treasure', 'troop'];

/** 值解析器：每种 kind 从「某将名之后的文本」里取值，**返回数组**（一段里可能并列多个值，
 *  如陈寿「转蜀阵营/精进谋」）。命中不到就返回空数组，绝不猜。 */
const VALUE = {
  points: (s) => {
    const out = [];
    for (const m of s.matchAll(/全(?:攻|谋|速|防|统率|属性)|加(?:攻击|谋略|速度|防御|攻城)|(?:攻击|谋略|速度|防御|攻城)加点/g)) {
      out.push({ v: m[0].replace('加点', '') });
    }
    // 复合口径（速度顺序类）整句保留：是攻略原话，归一就失真
    const cmp = s.match(/速度快过[\u4e00-\u9fa5]{1,8}(?:后)?(?:全[攻谋速防])?/);
    if (cmp && !out.length) out.push({ v: cmp[0] });
    return out;
  },
  troop: (s) => {
    // ⚠️ 必须按**正文里最先提到**的那个取，不能按白名单顺序取。
    //   旧写法 `for (const t of TROOPS) if (s.includes(t))` 命中的是名单里最长的那个，
    //   于是「陆逊作为大营输出…」后面随手提到的长枪兵会盖掉句首的「弩兵【地利迂回】」。
    //   同一条只认一个兵种，第二个放 alt。
    const found = [];
    for (const t of TROOPS) {
      const i = s.indexOf(t);
      if (i >= 0) found.push({ t, i });
    }
    if (!found.length) {
      // 简称（「重步」→重步兵）；已被全名覆盖的跳过，避免「重步兵」里再认出「重步」
      for (const [short, full] of Object.entries(TROOP_ALIAS)) {
        const i = s.indexOf(short);
        if (i >= 0 && !found.some((f) => f.t === full)) found.push({ t: full, i });
      }
    }
    found.sort((a, b) => a.i - b.i || b.t.length - a.t.length);
    // 特性只认兵种附近的那几个字（「死士【地利迂回】」/「轻骑兵 疾行 扰后」），
    // 否则一段里别人家的特性也会被算进来
    const anchor = found.length ? found[0].i : 0;
    const win = s.slice(Math.max(0, anchor - 3), anchor + 16);
    const traits = TRAITS.filter((t) => (found.length ? win : s.slice(0, 16)).includes(t));
    if (!found.length && !traits.length) return [];
    return [{ troop: found[0]?.t ?? null, traits, alt: found[1]?.t ?? null, pos: anchor }];
  },
  treasure: (s) => {
    const out = [];
    for (const t of TREASURES) {
      if (!s.includes(t)) continue;
      const idx = s.indexOf(t);
      const pre = s.slice(Math.max(0, idx - 3), idx);
      const post = s.slice(idx + t.length, idx + t.length + 3);
      // 词条可能在宝物名前（「英勇彤素」）也可能在后（「游飘天资」）
      const affix = AFFIXES.find((a) => pre.endsWith(a) || post.startsWith(a)) ?? null;
      out.push({ v: t, affix });
      break; // 一名将一段只取第一件宝物，避免把「宝物 A 换 B」两件都记成推荐
    }
    return out;
  },
  chenshou: (s) => parseChenshou(s),
};

/** 把段文本按「将名出现位置」切成块：每块 = 该将名之后的文字（到下一个将名之前）。
 *  这样天然保证「块里只有一名将」，值的归属不会串到隔壁将身上。 */
function chunkByHero(seg) {
  // 攻略常写小写「xp孙权/sp姜维」，而 heroes.json 的 name 是「XP孙权」⇒ 先统一大写，
  // 否则这些卡的推荐全被吞掉（第一版漏了几十位）。
  const text = seg
    .replace(/(?<![A-Za-z])(xp|sp)(?=[\u4e00-\u9fa5])/gi, (m) => m.toUpperCase())
    .replace(/\s+/g, ' ');
  const hits = [];
  for (const n of HERO_NAMES) {
    if (n.length < 2) continue;
    let i = 0;
    while ((i = text.indexOf(n, i)) >= 0) {
      hits.push({ i, n });
      i += n.length;
    }
  }
  hits.sort((a, b) => a.i - b.i);
  const kept = [];
  let last = -1;
  for (const h of hits) {
    if (h.i < last) continue; // 与上一处重叠（如「吕布」出现在「吕布&张辽」里）→ 跳过
    kept.push(h);
    last = h.i + h.n.length;
  }
  return kept.map((h, k) => ({
    hero: h.n,
    text: text.slice(h.i + h.n.length, Math.min(k + 1 < kept.length ? kept[k + 1].i : undefined, h.i + h.n.length + 40)),
  }));
}

/** 该文最可能属于哪个体系（按整篇出现次数，命中才归） */
function systemOf(body) {
  let best = null;
  let bestN = 0;
  for (const s of SYSTEM_ALIAS) {
    let n = 0;
    for (const k of s.keys) {
      let i = 0;
      while ((i = body.indexOf(k, i)) >= 0) {
        n += 1;
        i += k.length;
      }
    }
    if (n > bestN) {
      bestN = n;
      best = s.name;
    }
  }
  return best;
}

// ── 4. 抽取 ───────────────────────────────────────────────────────────────
/** @type {Record<string, {points:any[],troop:any[],treasure:any[],chenshou:any[]}>} */
const byHero = {};
const seen = new Set();
let rawHits = 0;
let dropped = 0;

function push(hero, kind, payload, meta) {
  // 出处参与去重：同值不同源（如 吴孙坚 vs 汉孙坚 的 全攻）必须分开留，
  // 否则后进的会被吞掉 src，版本钉死（hero_version_pins）就没得按 src 过滤。
  // 同一文章内同值重复由 6 段 sortByCount（值+src 合并计次）兜住。
  const key = `${hero}|${kind}|${JSON.stringify(payload)}|${meta.title}`;
  if (seen.has(key)) return;
  seen.add(key);
  (byHero[hero] ??= { points: [], troop: [], treasure: [], chenshou: [] })[kind].push({
    ...payload,
    src: meta.title,
    quote: meta.quote,
  });
}

for (const art of ARTICLES) {
  const body = art.body;
  if (!/加点|兵种|陈寿|宝物/.test(body)) continue;
  const system = systemOf(body);

  for (const sec of SECTIONS) {
    const re = new RegExp(sec.re.source, 'g');
    let m;
    while ((m = re.exec(body))) {
      const start = m.index + m[0].length;
      // 段尾：下一个段标题 / 上限
      let end = Math.min(body.length, start + SECTION_MAX);
      for (const other of SECTIONS) {
        const r2 = new RegExp(other.re.source, 'g');
        r2.lastIndex = start;
        const n = r2.exec(body);
        if (n && n.index < end) end = n.index;
      }
      const seg = body.slice(start, end);
      if (!seg) continue;
      // 标题后必须紧跟冒号/换行才算「这一段是清单」；否则是正文里随口提到「加点」，
      // 抽出来全是串味（第一版丢弃率 88% 就是这个原因）。
      // ⚠️ 例外：陈寿段常写成「陈寿特性凌统携带出师持重…」（标题直接贴将名，无冒号）。
      //   只对陈寿段放开，且要求段首就是武将名 —— 加点/兵种正则太宽，放开必串味。
      const colonOk = /^[:：\s\n]/.test(seg);
      const heroStart =
        sec.kind === 'chenshou' && HERO_NAMES.some((n) => n.length >= 2 && seg.trimStart().startsWith(n));
      if (!colonOk && !heroStart) continue;

      for (const { hero, text } of chunkByHero(seg)) {
        if (!text.trim()) continue;
        rawHits += 1;
        const vals = VALUE[sec.kind](text);
        if (!vals.length) {
          dropped += 1;
        }
        for (const val of vals) {
          push(hero, sec.kind, val, { system, title: art.title, quote: `${hero}${text}`.trim().slice(0, 60) });
        }
        // 攻略常把四项挤在同一行（「杜预：全谋，（特性-精进/昂扬-谋）元戎-天资」、
        // 「周瑜：重步【守备勇毅】全防」）⇒ 在加点/兵种段里补跑其余解析器。
        for (const k of CROSS_KINDS) {
          if (k === sec.kind) continue;
          if (!CROSS_FROM.includes(sec.kind)) continue;
          // ⚠️ 兵种跨段跑必须只看**紧跟将名那 16 字**：正文里「陆逊作为大营输出…长枪兵」
          //   这种叙述会把别的兵种算到他头上（曾把 陆逊 抽成「长枪兵」，其实是弩兵）。
          const arg = k === 'troop' ? text.slice(0, 16) : text;
          for (const val of VALUE[k](arg)) {
            push(hero, k, val, { system, title: art.title, quote: `${hero}${arg}`.trim().slice(0, 60) });
          }
        }
      }
    }
  }
}

// ── 5. 并入官方队卡的 points（唯一已有的结构化来源）──────────────────────
{
  const src = read('scripts/advisor/lineups.ts');
  // 形态：{ name: '王异', heroIds: ['h28'], skills: [...], points: '全攻' }
  // ⚠️ 旧正则 [\s\S]{0,220}? 会跨对象错配（宝物 {name:'元戎'} 抢走下一槽的 points、
  //    且吞掉后续 name 的匹配起点 ⇒ 妲己/黄月英 等丢失）。改 [^{}]*? 限定同一对象内。
  for (const m of src.matchAll(/\{\s*name:\s*'([^']+)'[^{}]*?points:\s*'([^']+)'/g)) {
    push(m[1], 'points', { v: m[2] }, { system: null, title: '官方队卡（lineups.ts）', quote: m[2] });
  }
}

// ── 5.5 网络搜集补证（scripts/guides/web_advice_fills.json）───────────────
// 语料里确实没有证据的将（2026-12-05 缺 35 将），人工 WebSearch 逐将搜攻略补齐。
// 只录攻略原文明确写的值；没有证据的将（XP蒋琬/骊姬）不录。src 带 web: 前缀与语料原文区分。
{
  const f = 'scripts/guides/web_advice_fills.json';
  if (fs.existsSync(path.join(REPO, f))) {
    const { fills } = readJson(f);
    let n = 0;
    for (const e of fills) {
      push(e.hero, e.kind, e.payload, { system: null, title: e.src, quote: e.quote });
      n += 1;
    }
    console.log(`网络补证 ${n} 条（${new Set(fills.map((x) => x.hero)).size} 将）`);
  } else {
    console.log('⚠️ 未找到 web_advice_fills.json，跳过网络补证');
  }
}

// ── 6. 落盘 + 统计 ────────────────────────────────────────────────────────
const sortByCount = (arr) => {
  const m = new Map();
  for (const it of arr) {
    // 按 值+出处 合并：同一值在不同文章/不同版本（如 吴孙坚 vs 汉孙坚 的 全攻）必须分开留，
    // 否则后进的同值条目会被吞掉出处，版本钉死（hero_version_pins）就没得过滤了。
    const k = JSON.stringify({ ...it, quote: undefined });
    const cur = m.get(k);
    if (cur) cur.n += 1;
    else m.set(k, { ...it, n: 1 });
  }
  // 次数相同就按「在原文里出现得多靠前」排（兵种条目带 pos）：靠前的通常是推荐值，
  //   靠后的多半是正文里顺嘴提到的别的兵种。没有 pos 的按原顺序。
  return [...m.values()].sort((a, b) => b.n - a.n || (a.pos ?? 99) - (b.pos ?? 99));
};
  // ⚠️ slice 上限 12：条目按 值+出处 分开后，热门将（曹操宝物 8+ 条）会被截断，挤掉后来的图证/补证条目
  for (const h of Object.keys(byHero)) {
    for (const k of ['points', 'troop', 'treasure', 'chenshou']) byHero[h][k] = sortByCount(byHero[h][k]).slice(0, 12);
  }

const stats = {
  articles: ARTICLES.length,
  heroes: Object.keys(byHero).length,
  byKind: {
    points: Object.values(byHero).reduce((n, h) => n + h.points.length, 0),
    troop: Object.values(byHero).reduce((n, h) => n + h.troop.length, 0),
    treasure: Object.values(byHero).reduce((n, h) => n + h.treasure.length, 0),
    chenshou: Object.values(byHero).reduce((n, h) => n + h.chenshou.length, 0),
  },
  rawHits,
  dropped,
};

const out = {
  generatedAt: new Date().toISOString().slice(0, 10),
  source: 'guides/articles + ds_articles 按段抽取 + lineups.ts(points)；值均命中源码白名单',
  whitelist: { troops: TROOPS.length, traits: TRAITS.length, treasures: TREASURES.length, chenshou: CHENSHOU.length },
  stats,
  byHero,
};
fs.writeFileSync(path.join(REPO, 'web/data/hero_advice.json'), JSON.stringify(out, null, 1) + '\n', 'utf8');

console.log('白名单：兵种', TROOPS.length, '/ 特性', TRAITS.length, '/ 宝物', TREASURES.length, '/ 陈寿', CHENSHOU.length);
console.log('语料', stats.articles, '篇 → 含将名的候选片段', rawHits, '条，值不命中白名单丢弃', dropped, '条');
console.log('覆盖武将', stats.heroes, '名；分项：', JSON.stringify(stats.byKind));

// 抽检：两号的 12 个将
const SAMPLE = ['吕布', '孙权', '甄洛', '荀彧', '郭嘉', '曹植', '曹纯', '文鸯', '张辽', '郝昭', '刘备', '赵云', '贾诩', '卫瓘', '姜维'];
for (const n of SAMPLE) {
  const h = byHero[n];
  if (!h) {
    console.log(`  ${n}: —`);
    continue;
  }
  const f = (arr, f2) => arr.slice(0, 2).map(f2).join(' / ') || '—';
  console.log(
    `  ${n}: 加点[${f(h.points, (x) => x.v)}] 兵种[${f(h.troop, (x) => `${x.troop ?? ''}${x.traits.length ? '+' + x.traits.join(',') : ''}`)}] 宝物[${f(h.treasure, (x) => x.v)}] 陈寿[${f(h.chenshou, (x) => x.v)}]`,
  );
}
