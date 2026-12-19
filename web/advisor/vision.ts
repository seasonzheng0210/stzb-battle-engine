/**
 * AI 配将顾问 · 识图（截图 → box 原始清单）
 * ---------------------------------------------------------------------------
 * 口径（见 `docs/AI配将顾问-设计.md` §15）：
 *   · **用用户当前接入的那个模型**（设置里的 baseUrl / model / key，他自己的 ds flash，具备识图能力）；
 *     **不换模型、不加第二套配置** —— 所以这里走的就是同一条 `AdvisorTransport`；
 *   · 截图 = 他账号里的**五星武将**与**五星战法**（多张、可重复页）；模型只负责**报名字**，
 *     名字 → 库内 id 一律交给 `box.ts` 的确定性对齐（`matchRecognition`）——识别靠 AI、校验靠代码；
 *   · 走 `transport.once()`（**非流式**、不带 tools）：识图不需要工具，一次性拿完整 JSON 最省事，
 *     也和偏好抽取（`prefs.ts`）共用同一条旁路；没有 `once` 的传输层退化用 `chat` 拼文本；
 *   · 图片在前端**先压缩**（长边 1600 / JPEG 0.85）再转 data URL：原图动辄 2~4MB，base64 更大，
 *     十几张一起发既慢又容易被厂商拒；压缩在浏览器里做（有 canvas 才做，jsdom / 无 canvas 环境自动跳过）。
 */
import { AdvisorError, type AdvisorTransport } from './transport';
import type { RecognitionRaw, RecognizedHero, RecognizedSkill } from './box';

/** 每张图压缩后的长边上限（够看清武将名、战法名与左上角阵营徽记；1600 时徽记只剩十几个像素，认色都难） */
export const IMAGE_MAX_EDGE = 2000;
/** JPEG 质量（0.9：徽记/图标是纯色块，压太狠会糊成一团） */
export const IMAGE_QUALITY = 0.9;
/** 单张原图上限（超过就明确拒绝，不静默截断） */
export const IMAGE_MAX_BYTES = 8 * 1024 * 1024;
/** 一次识别最多几张截图 */
export const MAX_IMAGES = 20;
/** 单次请求带几张图（多的分批发，进度看得见、单请求也更稳） */
export const IMAGES_PER_REQUEST = 6;

export const VISION_SYSTEM_PROMPT = `你是《率土之滨》账号截图的**读图员**。用户会发来他账号里的「武将」与「战法」截图，你要把**截图里真实出现的名字**逐条抄下来。
两条采集口径不同，别搞混：
- **武将：只报五星**（四星及以下是另一页的事，程序不收）。
- **战法：图里每一个学习战法都要报，S / A / B / C / D 级一个都不跳** —— 战法库页里的 B 级、A 级战法正是用户拥有的东西（配将大量使用 B/C 级），只报「五星战法」等于把用户的家底抄丢一半。

只输出一个 JSON（可以放在 \`\`\`json 代码块里），格式固定：
{
  "heroes": [{ "name": "曹操", "faction": "魏", "troopType": "骑", "rarity": "5星" }],
  "skills": [{ "name": "大赏三军", "grade": "S" }],
  "unrecognized": ["看不清的原文片段"]
}

规矩（违反即算读错）：
1. **只报截图里真的有的**。看不清、不确定的一律**不要猜**：把原文片段放进 "unrecognized"。
2. 名字**照抄游戏里的字**，带前缀的照抄（如 "SP赵云"、"XP姜维"、"关兴＆张苞"）—— 名字不一样就是不同的将。
3. faction = 卡面左上角的阵营（汉/魏/蜀/吴/群/晋）；troopType = 卡面兵种（骑/步/弓）；
   **卡面位置**：阵营徽记（或阵营字）在**左上角**、兵种图标在**右下角**、星级在头像下方。
   **阵营颜色速查**（先看颜色再认字，比认小字稳）：蜀=绿、魏=蓝、吴=红、群=灰、晋=淡蓝。
   rarity = 卡面**星级**（数头像下的星星：5星/4星/3星）——同一武将有多个星级版本（如 关羽/张飞 都有五星和四星卡），
   **不数星星就没法确定玩家拥有的是哪一张**。规则 6b 的品级字母同理。
   ⚠️ **每个武将都必须报这两项**：游戏卡面上名字旁一定印着阵营字和兵种图标（如「群·吕布」「蜀·刘备」），
   这是程序区分同名武将（汉吕布/群吕布、蜀刘备/汉刘备）的**唯一依据** —— 漏报会导致该条被打回人工复核。
   看不清才填 null，**不要瞎填**。
4. 同一武将 / 同一战法在多张截图里重复出现 → **只报一次**。
5. 列表里**每一行都要报**，不要只报前几个、不要省略、不要归纳。
6. 战法截图里若同一页既有武将主战法又有可学习战法，**都照抄**（后面有程序会分辨）。
6b. **每一本战法都把卡面上的品级字母（S/A/B/C/D）抄进 grade** —— 这是程序纠错和消歧的唯一依据，漏了 grade 的战法遇到形近名就分不出来。
7. **两字战法名最容易看错**：看清每个字再抄，不要脑补成常见词。真实踩过的坑：把「火辎」看成「火铳」。
   不确定就把原文片段放进 "unrecognized"，**宁缺毋错** —— 抄错一个战法名比漏报一个危害大。
8. 除了这个 JSON 不要输出别的解释文字。`;

export const VISION_USER_PROMPT = (n: number): string =>
  `这是我账号的截图（共 ${n} 张，可能有重复页）：**武将只报五星**；**战法把图里每一个学习战法都报上（S/A/B/C/D 级全要，一个都不跳），并逐本抄下卡面上的品级字母**。按上面的 JSON 格式回给我。
注意：每个武将卡**左上角是阵营徽记（蜀绿/魏蓝/吴红/群灰/晋淡蓝）、右下角是兵种图标**，逐个抄进 faction / troopType，一项都不能漏 —— 这两个字段是程序区分同名武将的唯一依据。`;

// ─────────────────────────── 图片 → data URL（压缩，做不了就原样） ───────────────────────────

const readAsDataUrl = (file: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result ?? ''));
    fr.onerror = () => reject(new AdvisorError('format', '读不出这张图片（FileReader 失败）'));
    fr.readAsDataURL(file);
  });

const withTimeout = <T>(p: Promise<T>, ms: number): Promise<T | null> =>
  new Promise((resolve) => {
    const t = setTimeout(() => resolve(null), ms);
    p.then((v) => {
      clearTimeout(t);
      resolve(v);
    }).catch(() => {
      clearTimeout(t);
      resolve(null);
    });
  });

/** 有 canvas 才压缩（jsdom / Node 环境直接跳过，返回原图 data URL）；结果缓存，避免反复探测 */
let canvasChecked: boolean | null = null;
function canResize(): boolean {
  if (canvasChecked !== null) return canvasChecked;
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    canvasChecked = false;
    return canvasChecked;
  }
  try {
    canvasChecked = Boolean(document.createElement('canvas').getContext?.('2d'));
  } catch {
    canvasChecked = false;
  }
  return canvasChecked;
}

function decode(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片解码失败'));
    img.src = dataUrl;
  });
}

async function resizeDataUrl(dataUrl: string, maxEdge: number, quality: number): Promise<string> {
  const img = await decode(dataUrl);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return dataUrl;
  const scale = Math.min(1, maxEdge / Math.max(w, h));
  if (scale >= 1 && dataUrl.length < 400_000) return dataUrl; // 本来就小，不必重编码
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const out = canvas.toDataURL('image/jpeg', quality);
  // 压缩反而更大（极少见）→ 用原图
  return out && out.length < dataUrl.length ? out : dataUrl;
}

/**
 * 一张截图 → data URL（长边压到 1600、JPEG 0.85）。
 * 任何一步做不了（没 canvas / 解码超时 / 非图片）都**退回原图**，绝不因为"压不了"就丢用户的图。
 */
export async function fileToDataUrl(file: Blob, opts: { maxEdge?: number; quality?: number; maxBytes?: number } = {}): Promise<string> {
  const maxBytes = opts.maxBytes ?? IMAGE_MAX_BYTES;
  if (file.size > maxBytes)
    throw new AdvisorError('format', `这张截图 ${(file.size / 1024 / 1024).toFixed(1)}MB，超过 ${(maxBytes / 1024 / 1024).toFixed(0)}MB 上限——压缩一下或换张图再传`);
  const raw = await readAsDataUrl(file);
  if (!/^data:image\//.test(raw)) throw new AdvisorError('format', '这不是图片文件（只支持 png / jpg / webp 截图）');
  if (!canResize()) return raw;
  const out = await withTimeout(resizeDataUrl(raw, opts.maxEdge ?? IMAGE_MAX_EDGE, opts.quality ?? IMAGE_QUALITY), 4000);
  return out ?? raw;
}

/** 批量：多张截图 → data URL 数组（顺序保持；单张失败如实抛出，不静默丢） */
export async function filesToDataUrls(files: ArrayLike<Blob>, opts: { maxImages?: number } = {}): Promise<string[]> {
  const maxImages = opts.maxImages ?? MAX_IMAGES;
  const out: string[] = [];
  for (let i = 0; i < files.length; i += 1) {
    if (out.length >= maxImages) break;
    out.push(await fileToDataUrl(files[i]));
  }
  return out;
}

// ─────────────────────────── 返回解析（容错，但不编造） ───────────────────────────

const asText = (s: unknown): string => String(s ?? '').replace(/\s+/g, ' ').trim();

const coerceHero = (v: unknown): RecognizedHero | null => {
  if (typeof v === 'string') return v.trim() ? { name: v.trim(), faction: null, troopType: null } : null;
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const name = asText(o.name ?? o.heroName ?? o.hero);
  if (!name) return null;
  return {
    name,
    faction: asText(o.faction ?? o.camp ?? o.force) || null,
    troopType: asText(o.troopType ?? o.troop ?? o.arm) || null,
    rarity: asText(o.rarity ?? o.stars ?? o.quality) || null,
  };
};

const coerceSkill = (v: unknown): RecognizedSkill | null => {
  if (typeof v === 'string') return v.trim() ? { name: v.trim(), grade: null } : null;
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const name = asText(o.name ?? o.skillName ?? o.skill);
  if (!name) return null;
  return { name, grade: asText(o.grade ?? o.quality) || null };
};

/** 把 `{heroes,skills,unrecognized}` 规整成干净结构（字符串数组成员也认；上限防御） */
export function normalizeRecognition(v: unknown): RecognitionRaw {
  const o = (v ?? {}) as Record<string, unknown>;
  const heroes = (Array.isArray(o.heroes) ? o.heroes : []).map(coerceHero).filter((x): x is RecognizedHero => Boolean(x));
  const skills = (Array.isArray(o.skills) ? o.skills : []).map(coerceSkill).filter((x): x is RecognizedSkill => Boolean(x));
  const unrecognized = (Array.isArray(o.unrecognized) ? o.unrecognized : [])
    .map((x) => (typeof x === 'string' ? x : asText((x as Record<string, unknown>)?.raw ?? '')))
    .filter(Boolean);
  return { heroes: heroes.slice(0, 400), skills: skills.slice(0, 600), unrecognized: unrecognized.slice(0, 100) };
}

/**
 * 括号配对扫描：**字符串感知**地从模型乱流（诊断对象流、前后夹杂文字）里
 * 抠出所有顶层 JSON 值（对象/数组），逐个 parse。半截的丢掉。
 * 场景：模型把 `{"page_no":5,…},{"page_no":6,…},…{heroes:…}` 这种逗号拼接流
 * 一起回出来——整体 parse 必崩，逐对象抠才能把真正的识图 JSON 捞出来。
 */
function scanJsonValues(src: string): unknown[] {
  const out: unknown[] = [];
  let depth = 0;
  let start = -1;
  let inStr = false;
  let esc = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') {
      inStr = true;
      continue;
    }
    if (ch === '{' || ch === '[') {
      if (depth === 0) start = i;
      depth++;
      continue;
    }
    if (ch === '}' || ch === ']') {
      depth--;
      if (depth === 0 && start >= 0) {
        const seg = src.slice(start, i + 1);
        try {
          out.push(JSON.parse(seg) as unknown);
        } catch {
          /* 半截/坏段，丢 */
        }
        start = -1;
      }
      if (depth < 0) depth = 0;
    }
  }
  return out;
}

/** 把扫描出的多个 JSON 值合并成一份识别结果（各自 normalize 后拼接，有内容才算数） */
function mergeScanned(values: unknown[]): RecognitionRaw | null {
  let heroes: RecognizedHero[] = [];
  let skills: RecognizedSkill[] = [];
  let unrecognized: string[] = [];
  for (const v of values) {
    const n = normalizeRecognition(v);
    heroes = heroes.concat(n.heroes ?? []);
    skills = skills.concat(n.skills ?? []);
    unrecognized = unrecognized.concat(n.unrecognized ?? []);
  }
  if (!heroes.length && !skills.length && !unrecognized.length) return null;
  return normalizeRecognition({ heroes, skills, unrecognized });
}

/**
 * 从模型回复里取识别 JSON：① ```json 围栏 → ② 第一个 { 到最后一个 } 整体 →
 * ③ 括号配对逐对象扫描（诊断流里捞识图 JSON）→ ④ 扫描结果全量合并。
 * 都不是合法识图结构 → **抛 format 错**（带着原文前 200 字）——识图结果绝不静默变空。
 */
export function parseBoxReply(text: string): RecognitionRaw {
  const src = String(text ?? '');
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(src);
  const candidates: string[] = [];
  if (fenced) candidates.push(fenced[1]);
  const first = src.indexOf('{');
  const last = src.lastIndexOf('}');
  if (first >= 0 && last > first) candidates.push(src.slice(first, last + 1));
  if (!fenced && !candidates.length) candidates.push(src);
  for (const c of candidates) {
    const t = c.trim();
    if (!t) continue;
    try {
      const parsed = JSON.parse(t) as unknown;
      const norm = normalizeRecognition(parsed);
      if (norm.heroes?.length || norm.skills?.length || norm.unrecognized?.length) return norm;
    } catch {
      /* 试下一个 */
    }
  }
  // 兜底：逐对象扫描（对象数组也能抠），单命中即回，否则合并
  const scanned = scanJsonValues(fenced ? `${fenced[1]}\n${src}` : src);
  for (const v of scanned) {
    const norm = normalizeRecognition(v);
    if (norm.heroes?.length || norm.skills?.length || norm.unrecognized?.length) return norm;
  }
  const merged = mergeScanned(scanned);
  if (merged) return merged;
  throw new AdvisorError('format', `识图结果不是能认的 JSON（原文前 200 字：${asText(src).slice(0, 200)}）`);
}

// ─────────────────────────── 识图调用（同一条传输层） ───────────────────────────

export interface RecognizeProgress {
  phase: 'start' | 'batch' | 'done';
  done: number;
  total: number;
}

export interface RecognizeOpts {
  /** data URL 数组（`fileToDataUrls` 的产物） */
  images: string[];
  transport: AdvisorTransport;
  signal?: AbortSignal;
  onProgress?: (p: RecognizeProgress) => void;
  /** 每批几张（缺省 6；测试里可以设 1 来多批合并） */
  perRequest?: number;
}

export interface RecognizeResult {
  raw: RecognitionRaw;
  /** 每批的原文（排错用；界面只显示一行摘要） */
  replies: string[];
  /** 每批识别结果与其覆盖的图片下标范围——复核时用它把窄问精准指向武将真正出现的那几张图 */
  batches: Array<{ raw: RecognitionRaw; from: number; to: number }>;
}

const chunk = <T>(arr: T[], n: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
};

/** 一次补全：优先 `once()`，没有就用 `chat()` 把文本增量拼起来（测试的假传输两种都支持） */
async function complete(
  transport: AdvisorTransport,
  images: string[],
  signal?: AbortSignal,
  prompts?: { system: string; user: string },
): Promise<string> {
  const messages = [
    { role: 'system' as const, content: prompts?.system ?? VISION_SYSTEM_PROMPT },
    { role: 'user' as const, content: prompts?.user ?? VISION_USER_PROMPT(images.length), images },
  ];
  if (transport.once) return transport.once({ messages, tools: [], temperature: 0 }, signal);
  if (!transport.chat) throw new AdvisorError('format', '这个传输层既不支持 once() 也不支持 chat()，没法识图');
  let text = '';
  for await (const ev of transport.chat({ messages, tools: [] }, signal)) if (ev.type === 'text') text += ev.delta;
  return text;
}

/**
 * **定点复核（分图强制选择 + 投票）**：同名多版武将（刘备 蜀/汉、诸葛亮 步/弓、吕布 汉/群…）
 * 整页抽取最容易看错阵营/兵种——卡面上那是小徽记，模型一路「看不清就 null」等于没问。
 *
 * 2026-12-04 机制改版（用户：「不要让我点，你自己识别」）：
 *   ① **分图问**（一次一张）——整组截图一起喂，模型注意力被分散，常常只看第一张；
 *   ② **强制选择**——把候选版本连主战法名列成选项，模型必须回序号，禁止弃权；
 *   ③ **投票**——同一 pick 两张图都得票即定；平票 = 没定下来（返回 pick:null 交人工）。
 * 返回 null = 图里都没有该将 / 解析失败 → 调用方降级待人工。
 */
export interface RecheckResult {
  /** 1-based 候选序号（variantHints 下标 + 1）；null = 没定下来 */
  pick: number | null;
  votes: number;
  total: number;
  mainSkill: string | null;
  faction: string | null;
  troopType: string | null;
  rarity: string | null;
  /** 每次「必须选」投票的原始回答（平票/0 票时给调用方做主战法信号裁决） */
  got?: Array<{ pick: number | null; mainSkill: string | null; faction: string | null; troopType: string | null; rarity: string | null; cost?: string | null }>;
  /** 人话摘要（如「1票汉·骑 / 1票群·弓」），留人工时展示原因 */
  detail?: string;
}

export async function recheckHero(opts: {
  transport: AdvisorTransport;
  images: string[];
  heroName: string;
  /** 同名多版候选（阵营·兵种·主战法名），写成强制选项 */
  variantHints?: string[];
  signal?: AbortSignal;
}): Promise<RecheckResult | null> {
  const hints = opts.variantHints ?? [];
  const asText2 = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
  const parse = (text: string): Record<string, unknown> | null => {
    const body = /```(?:json)?\s*([\s\S]*?)```/.exec(text)?.[1] ?? text;
    const st = body.indexOf('{');
    const ed = body.lastIndexOf('}');
    if (st < 0 || ed <= st) return null;
    try {
      return JSON.parse(body.slice(st, ed + 1)) as Record<string, unknown>;
    } catch {
      return null;
    }
  };

  // 无候选差异（单版本将 / 未知错字）：整体自由读，不投票
  if (!hints.length) {
    const system = [
      '你是《率土之滨》截图的读图员。只输出一个 JSON：',
      '{"name":"武将名","rarity":"5星|4星|3星","faction":"汉|魏|蜀|吴|群|晋","troopType":"骑|步|弓","mainSkill":"卡面写的主战法名"}。',
      '规矩：只报截图里真实出现的这张卡；看不清的字段填 null，不要猜。',
    ].join('\n');
    const user = [
      `这张截图里有没有「${opts.heroName}」的卡？`,
      '如果有：报出星级（rarity）、阵营（faction）、兵种（troopType）与卡面写的主战法名（mainSkill）。',
      '阵营看**左上角徽记的颜色**（汉=浅紫、蜀=绿、魏=蓝、吴=红、群=灰、晋=淡蓝），兵种看**右下角图标**（骑/步/弓），星级数头像下方星星。',
      `没有就输出 {"name":"${opts.heroName}","rarity":null,"faction":null,"troopType":null,"mainSkill":null}。`,
    ].join('\n');
    let text = '';
    try {
      text = await complete(opts.transport, opts.images, opts.signal, { system, user });
    } catch {
      return null;
    }
    const j = parse(text);
    if (!j) return null;
    return {
      pick: null,
      votes: 0,
      total: opts.images.length,
      mainSkill: asText2(j.mainSkill) || null,
      faction: asText2(j.faction) || null,
      troopType: asText2(j.troopType) || null,
      rarity: asText2(j.rarity) || null,
    };
  }

  // 强制选择：一次一张图，问「这张卡是哪个版本，必须选序号」
  const votes = new Map<number, number>();
  const got: Array<Record<string, unknown>> = [];
  const imgs = opts.images.slice(0, 6);
  for (const img of imgs) {
    const system = [
      '你是《率土之滨》截图的读图员。只输出一个 JSON：',
      '{"found":true|false,"pick":序号|null,"mainSkill":"卡面主战法名","faction":"汉|魏|蜀|吴|群|晋","troopType":"骑|步|弓","rarity":"5星|4星|3星","cost":"卡面统率值（如 2.5|3|3.5|4|4.5|5|5.5|6|7）"}。',
      '禁止弃权：只要图里有这张卡，必须从给定版本里选一个序号，不许回答"不确定"/"看不清"/null。',
    ].join('\n');
    const user = [
      `这张《率土之滨》截图里有没有「${opts.heroName}」的武将卡？`,
      '有就必须从下列版本里选一个序号（必须选，不许留空）：',
      ...hints.map((h, i) => `${i + 1}) ${h}`),
      '判断顺序：① 卡面写的主战法名与哪个版本一致（最可靠）② **卡面统率值（数字+C，如 2.5C/3C）**——有的版本主战法同名、阵营兵种相同，只有统率值不同，此时它就是唯一判据 ③ **左上角阵营徽记的颜色**（汉=浅紫、蜀=绿、魏=蓝、吴=红、群=灰、晋=淡蓝）④ **右下角兵种图标**（骑/步/弓）⑤ 星级。',
      `没有这张卡才输出 {"found":false,"pick":null}。`,
    ].join('\n');
    let text = '';
    try {
      text = await complete(opts.transport, [img], opts.signal, { system, user });
    } catch {
      continue;
    }
    const j = parse(text);
    if (!j || j.found === false) continue;
    const p = Number(j.pick);
    if (!Number.isInteger(p) || p < 1 || p > hints.length) continue;
    votes.set(p, (votes.get(p) ?? 0) + 1);
    got.push({ ...j, pick: p });
    if ((votes.get(p) ?? 0) >= 2) break; // 两张图给同一个答案 → 定
  }
  if (!votes.size) {
    // ★ 不再静默返回 null（2026-12-05：吕布落人工却看不到原因）——0 票也是有效结论，
    //   带 detail 让调用方写明「为什么留人工」。
    return {
      pick: null, votes: 0, total: imgs.length,
      mainSkill: null, faction: null, troopType: null, rarity: null,
      got: [],
      detail: '0 票有效（每张图都回答没找到 / 读图失败）',
    };
  }
  let bestN = 0;
  let bestPick: number | null = null;
  let tie = false;
  for (const [p, n] of votes) {
    if (n > bestN) {
      bestN = n;
      bestPick = p;
      tie = false;
    } else if (n === bestN) {
      tie = true;
    }
  }
  // ★ 平票不再直接丢弃（2026-12-05）：把全部逐图回答（含主战法名）交给调用方，
  //   resolveByRecheck 的主战法信号裁决仍可能唯一锁定版本（1票汉骑/1票群弓 但
  //   有一张读出「辕门射戟」→ 群弓 h479 铁证）。
  const detail = [...votes.entries()].map(([p, n]) => `${n}票${hints[p - 1] ?? '#' + p}`).join(' / ');
  const fieldMode = (key: 'mainSkill' | 'faction' | 'troopType' | 'rarity'): string | null => {
    const m = new Map<string, number>();
    for (const x of got) {
      const v = asText2(x[key]);
      if (v) m.set(v, (m.get(v) ?? 0) + 1);
    }
    const arr = [...m.entries()].sort((a, b) => b[1] - a[1]);
    return arr.length && (arr.length === 1 || arr[0]![1] > arr[1]![1]) ? arr[0]![0] : null;
  };
  const src = tie || bestPick == null ? got : got.filter((x) => x.pick === bestPick);
  return {
    pick: tie || bestPick == null ? null : bestPick,
    votes: bestN,
    total: imgs.length,
    mainSkill: fieldMode('mainSkill'),
    faction: fieldMode('faction'),
    troopType: fieldMode('troopType'),
    rarity: fieldMode('rarity'),
    got: got.map((x) => ({
      pick: Number(x.pick) || null,
      mainSkill: asText2(x.mainSkill) || null,
      faction: asText2(x.faction) || null,
      troopType: asText2(x.troopType) || null,
      rarity: asText2(x.rarity) || null,
      cost: asText2(x.cost) || null,
    })),
    detail,
  };
}

/** 去重合并多批结果（同名只留一条，后出现的字段只补空缺） */
export function mergeRecognitions(list: RecognitionRaw[]): RecognitionRaw {
  const skills: RecognizedSkill[] = [];
  const unrecognized: string[] = [];
  const skillKey = new Set<string>();
  // ★ **跨页投票**（2026-11-12）：同名武将在多张截图里都会出现，阵营/兵种/星级按出现次数取众数——
  //   单页误读（如把 步诸葛 的兵种看成弓）会被其余页面的正确读取纠正；平票保留先出现的值。
  const heroVotes = new Map<string, { name: string; faction: Map<string, number>; troopType: Map<string, number>; rarity: Map<string, number>; order: number }>();
  const heroOrder: string[] = [];
  let seq = 0;
  for (const r of list) {
    for (const h of r.heroes ?? []) {
      const k = h.name.replace(/\s+/g, '');
      let v = heroVotes.get(k);
      if (!v) {
        v = { name: h.name, faction: new Map(), troopType: new Map(), rarity: new Map(), order: seq++ };
        heroVotes.set(k, v);
        heroOrder.push(k);
      }
      const bump = (m: Map<string, number>, val?: string | null) => {
        const key = (val ?? '').trim();
        if (key) m.set(key, (m.get(key) ?? 0) + 1);
      };
      bump(v.faction, h.faction);
      bump(v.troopType, h.troopType);
      bump(v.rarity, h.rarity);
    }
    for (const s of r.skills ?? []) {
      const k = s.name.replace(/\s+/g, '');
      if (skillKey.has(k)) continue;
      skillKey.add(k);
      skills.push({ ...s });
    }
    for (const u of r.unrecognized ?? []) if (!unrecognized.includes(u)) unrecognized.push(u);
  }
  const modeOf = (m: Map<string, number>): string | null => {
    let best: string | null = null;
    let bestN = 0;
    for (const [val, n] of m) {
      if (n > bestN) {
        best = val;
        bestN = n;
      }
    }
    return best;
  };
  const heroes: RecognizedHero[] = heroOrder.map((k) => {
    const v = heroVotes.get(k)!;
    return {
      name: v.name,
      faction: modeOf(v.faction),
      troopType: modeOf(v.troopType),
      rarity: modeOf(v.rarity),
    };
  });
  return { heroes, skills, unrecognized };
}

/**
 * 识图主入口：多张截图 → 分批请求 → 合并 → 结构化原始清单。
 * **不做库内对齐**（那是 `box.matchRecognition` 的事）；**不写盘**（那是 view.ts 的事）。
 */
export async function recognizeBox(opts: RecognizeOpts): Promise<RecognizeResult> {
  const images = (opts.images ?? []).filter(Boolean);
  if (!images.length) throw new AdvisorError('format', '没有可识别的截图（先选图 / 拖进来 / 直接粘贴）');
  if (images.length > MAX_IMAGES) throw new AdvisorError('format', `一次最多识别 ${MAX_IMAGES} 张截图（收到 ${images.length} 张）`);
  const batches = chunk(images, Math.max(1, opts.perRequest ?? IMAGES_PER_REQUEST));
  const replies: string[] = [];
  const parsed: RecognitionRaw[] = [];
  const batchRanges: Array<{ raw: RecognitionRaw; from: number; to: number }> = [];
  let done = 0;
  opts.onProgress?.({ phase: 'start', done: 0, total: images.length });
  for (const batch of batches) {
    if (opts.signal?.aborted) {
      const err = new Error('已取消');
      err.name = 'AbortError';
      throw err;
    }
    const text = await complete(opts.transport, batch, opts.signal);
    replies.push(text);
    const p = parseBoxReply(text);
    parsed.push(p);
    batchRanges.push({ raw: p, from: done, to: done + batch.length - 1 });
    done += batch.length;
    opts.onProgress?.({ phase: 'batch', done, total: images.length });
  }
  opts.onProgress?.({ phase: 'done', done: images.length, total: images.length });
  return { raw: mergeRecognitions(parsed), replies, batches: batchRanges };
}

// ─────────────────────────── 干跑（没 key / 勾了「干跑」时的链路演示） ───────────────────────────

/** 干跑用的示例回复（**不是真读图**：界面会明确标注，只用来验证"识别 → 对齐 → 入库 → 约束"这条链） */
export const SAMPLE_BOX_REPLY = [
  '（干跑示例：没有真的读图）',
  '```json',
  JSON.stringify(
    {
      heroes: [
        { name: '曹操', faction: '魏', troopType: '骑' },
        { name: '刘备', faction: '蜀', troopType: '步' },
        { name: '吕布', faction: '群', troopType: '弓' },
        { name: '不存在的将', faction: null, troopType: null },
      ],
      skills: [{ name: '大赏三军', grade: 'S' }, { name: '浑水摸鱼', grade: 'A' }],
      unrecognized: ['右下角那个模糊的头像'],
    },
    null,
    1
  ),
  '```',
].join('\n');
