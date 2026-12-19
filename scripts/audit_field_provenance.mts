/**
 * 字段级溯源审计（**值级**，不是队伍级）
 * ---------------------------------------------------------------------------
 * 为什么要有这个脚本：`_audit_corpus_origin.mjs` 只审「这三将是否在同一篇原文里共现」，
 * 不审「这个槽位上的加点/兵种/特性/宝物是不是人写的」。于是 `_hot_rebuild.mts` 写死的
 * 占位值（freePoints 40/40、第一个合法兵种、前两个特性、按 tag 挑的宝物）能一路活到今天，
 * 还挂着原文的出处标签。本脚本把溯源粒度下沉到**字段**。
 *
 * 判据（确定性，不做语义推断）：
 *
 * A. `web/data/hot_presets.json` —— **已删**（用户 2026-12-12），本节现在恒为空表，保留代码供历史对照
 *    先定「出处是否建立」：同三将的 `OFFICIAL_LINEUPS` 条目 + 预设 `_from` 与 `lineup.source`
 *    互为子串（exact/fuzzy）。**出处没建立就不判矛盾**（否则会把"不是从阵容库来的"预设冤枉成造假）。
 *    出处建立后逐字段比对：
 *      MATCH        原文有值且与预设一致
 *      CONTRADICT   原文有值但预设不同（**与它自称的出处直接矛盾**）
 *      NO_ORIGINAL  原文该字段为空（攻略没写），预设却填了值
 *    出处未建立 / 找不到阵容库条目 → 一律 UNLINKED，另用 hero_advice 二次取证（ADVICE / 无）。
 *
 * B. `web/data/guides/verified_teams.json` —— 每个槽位字段按优先级找证据
 *      SRC          槽位自带 source（pointsSource / suggest.*.source），再分 引证/推断/用户/队卡/其它
 *      ADVICE       `hero_advice.json`（版本钉死过滤后）里有同值条目 → 带 src + quote
 *      TEXT         队伍 sources 的原文正文里，武将名 ±150 字窗口内出现该值/对应加点关键词
 *      NO_EVIDENCE  三者都没有（**疑似合成/占位**）
 *
 * 用法：
 *   node node_modules/tsx/dist/cli.mjs scripts/audit_field_provenance.mts          # 报告
 *   node node_modules/tsx/dist/cli.mjs scripts/audit_field_provenance.mts --gate   # 有 CONTRADICT/NO_ORIGINAL/NO_EVIDENCE 则 exit 1
 * 产出：`_out_cbg/字段级溯源审计.md` + `.json`
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { OFFICIAL_LINEUPS } from './advisor/lineups';

const GATE = process.argv.includes('--gate');
const rd = (p: string) => JSON.parse(readFileSync(p, 'utf8'));

const vt = rd('web/data/guides/verified_teams.json');
/**
 * A 部分（热预字段溯源）已整层作废。
 * 用户 2026-12-12：「我不需要什么预设不预设，整个语料库都是两两互打，引擎只是一个评分工具」
 * —— `web/data/hot_presets.json`、`web/hotPresets.ts`、`web/presetStore.ts`、`web/presetPanel.ts`
 * 与主站配将台页面均已删除，所以这里恒为空表：A 段代码原样保留供历史对照，实际输出为空。
 * B 部分（verified_teams 字段溯源）照常审计 —— 那才是现在唯一在做的事。
 * 顺带失效的两项：B 段里的「预设泄漏」检查（`leakFrom`，靠预设 freePoints 指纹比对）恒无命中。
 */
const hp: { entries: any[] } = { entries: [] };
const advice = rd('web/data/hero_advice.json').byHero as Record<string, any>;
const PINS = rd('scripts/guides/hero_version_pins.json');
const aliasTable = rd('web/data/guides/hero_aliases.json').aliases ?? {};

// ── 宝物 id → 名（从引擎源码解析，不手抄）────────────────────────────
const tsSrc = readFileSync('src/data/treasures.ts', 'utf8');
const blk = tsSrc.slice(tsSrc.indexOf('export const TREASURES'), tsSrc.indexOf('export const TREASURES_BY_ID'));
const TREA_NAME = new Map<number, string>(
  [...blk.matchAll(/\{[^{}]*?"id":\s*(\d+)[^{}]*?"name":\s*"([^"]+)"/g)].map((m) => [+m[1], m[2]]),
);

// ── 原文正文库（与 _audit_corpus_origin.mjs 同源）────────────────────
const normUrl = (u: string) => {
  const raw = String(u ?? '').split('#')[0];
  if (/mp\.weixin\.qq\.com/.test(raw)) return raw.replace(/\/+$/, '').toLowerCase();
  return raw.split('?')[0].replace(/\/+$/, '').toLowerCase();
};
const ART = new Map<string, string>();
const addArt = (k: string, text: string) => {
  if (k && text && String(text).length > 200) ART.set(k, String(text));
};
for (const f of ['web/data/guides/ds_articles.json', 'web/data/guides/articles.json']) {
  try {
    const d = rd(f);
    for (const [k, v] of Object.entries(d.articles ?? {}) as Array<[string, any]>) {
      addArt(k, v?.text ?? '');
      if (v?.url) {
        addArt(normUrl(v.url), v.text ?? '');
        const m = String(v.url).match(/article\/([0-9a-f]+)/i);
        if (m) addArt(m[1], v.text ?? '');
      }
    }
  } catch {
    /* 存档缺失就跳过 */
  }
}
for (const f of ['web/data/guides/extra_articles.json', 'web/data/guides/official_articles.json']) {
  try {
    const d = rd(f);
    for (const [u, v] of Object.entries(d) as Array<[string, any]>) {
      addArt(normUrl(u), v?.text ?? '');
      if (v?.url && v.url !== u) addArt(normUrl(v.url), v.text ?? '');
      if (v?.id) addArt(String(v.id), v.text ?? '');
    }
  } catch {
    /* 同上 */
  }
}
try {
  const z = rd('web/data/guides/zhihu_articles.json');
  for (const it of z.items ?? []) addArt(normUrl(it.url), it.text ?? '');
} catch {
  /* 同上 */
}
const textOf = (u: string): string | null => {
  const a = ART.get(normUrl(u));
  if (a) return a;
  const m1 = String(u ?? '').match(/(\d{5}_\d+)\.html/);
  if (m1 && ART.get(m1[1])) return ART.get(m1[1])!;
  const m2 = String(u ?? '').match(/article\/([0-9a-f]+)/i);
  if (m2 && ART.get(m2[1])) return ART.get(m2[1])!;
  return null;
};

// ── 加点文本 → 规范化属性集合（只比"加了哪些属性"，不比点数）──────────
const ATTR_CN: Record<string, string> = { attack: '攻', defense: '防', strategy: '谋', speed: '速' };
/**
 * 正文取证用的**加点短语**。刻意不收裸的「攻击/谋略/速度/防御」——
 * 那种词在任何攻略里都满地都是，会把「攻40/谋40」这种占位值也判成有据（踩过一次）。
 */
const ATTR_PHRASE: Record<string, RegExp> = {
  strategy: /全谋|加谋略|谋略加点|主加谋|谋略\s*\d+\s*点|补谋/,
  attack: /全攻|加攻击|攻击加点|主加攻|攻击\s*\d+\s*点|补攻/,
  speed: /全速|加速度|速度加点|补速|速度\s*\d+\s*点/,
  defense: /全防|加防御|防御加点|主加防|防御\s*\d+\s*点/,
};
/** 数值型加点（攻40 / 谋25 速15）的正文取证：要求窗口里出现「攻40」这种原样写法 */
function numericTest(raw: string, attr: string): RegExp | null {
  const cn = ATTR_CN[attr];
  const m = String(raw ?? '').match(new RegExp(`${cn}\\s*(\\d+)`));
  return m ? new RegExp(`${cn}\\s*${m[1]}`) : null;
}
function canonPoints(text: string): string {
  const s = String(text ?? '');
  const set = new Set<string>();
  if (/全谋|加谋略|谋略|谋\s*\d+|谋$/.test(s)) set.add('strategy');
  if (/全攻|加攻击|攻击|攻\s*\d+|攻$/.test(s)) set.add('attack');
  if (/全速|加速度|速度|速\s*\d+|速$/.test(s)) set.add('speed');
  if (/全防|加防御|防御|防\s*\d+|防$/.test(s)) set.add('defense');
  return [...set].sort().join('+');
}
const canonFreePoints = (fp: any): string =>
  Object.entries(fp ?? {})
    .filter(([, v]) => Number(v) > 0)
    .map(([k]) => k)
    .sort()
    .join('+');
/** 数值型加点指纹：{strategy:40, attack:40}（"全谋"这种文本型没有指纹） */
function numericPoints(text: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [attr, cn] of Object.entries(ATTR_CN)) {
    const m = String(text ?? '').match(new RegExp(`${cn}\\s*(\\d+)`));
    if (m) out[attr] = +m[1];
  }
  return out;
}
const sameFingerprint = (text: string, fp: any): boolean => {
  const a = numericPoints(text);
  const b = Object.fromEntries(Object.entries(fp ?? {}).filter(([, v]) => Number(v) > 0).map(([k, v]) => [k, Number(v)]));
  const ka = Object.keys(a).sort().join('|');
  const kb = Object.keys(b).sort().join('|');
  return ka !== '' && ka === kb && Object.keys(a).every((k) => a[k] === b[k]);
};

// ── hero_advice 查询（按将名，兼容 XP/SP 前缀；版本钉死过滤）──────────
function entryOk(name: string, src: string, heroIds: string[]): boolean {
  const p = (PINS as any)[name];
  if (!p) return true;
  for (const [vid, keys] of Object.entries(p.overrides ?? {}) as Array<[string, string[]]>) {
    if (keys.some((k) => String(src).includes(k))) return heroIds.includes(vid);
  }
  return heroIds.includes(p.default);
}
function adviceOf(heroName: string): any | null {
  const n = String(heroName ?? '');
  const base = n.replace(/^(XP|SP)/, '');
  for (const c of [n, base, `XP${base}`, `SP${base}`]) if (advice[c]) return advice[c];
  return null;
}
const strip = (s: string) => String(s).replace(/^(XP|SP)/, '');
function aliasesOf(name: string, heroId?: string): string[] {
  const set = new Set<string>([name, strip(name)]);
  for (const key of [name, strip(name)]) {
    for (const a of (aliasTable as any)[key] ?? []) {
      if (!heroId || !a.heroId || String(a.heroId) === String(heroId)) set.add(a.alias);
    }
  }
  return [...set].filter((x) => x && x.length >= 2);
}
/** 在正文里找「武将名 ±win 字」窗口，返回命中的片段 */
function textEvidence(texts: string[], names: string[], test: (win: string) => boolean, win = 150): string | null {
  for (const text of texts) {
    for (const nm of names) {
      let idx = text.indexOf(nm);
      while (idx >= 0) {
        const seg = text.slice(Math.max(0, idx - win), idx + nm.length + win);
        if (test(seg)) return seg.replace(/\s+/g, ' ').slice(0, 160);
        idx = text.indexOf(nm, idx + 1);
      }
    }
  }
  return null;
}

// ── A. hot_presets vs 阵容库原文 ─────────────────────────────────────
const presetRows: any[] = [];
const lineupByTriple = new Map<string, any[]>();
for (const l of OFFICIAL_LINEUPS as any[]) {
  const ids = (l.slots ?? []).map((s: any) => s.heroIds?.[0]).filter(Boolean);
  if (ids.length !== 3) continue;
  const k = [...ids].sort().join('|');
  if (!lineupByTriple.has(k)) lineupByTriple.set(k, []);
  lineupByTriple.get(k)!.push(l);
}
const linkOf = (from: string, src: string): 'exact' | 'fuzzy' | 'none' => {
  const a = String(from ?? '').trim();
  const b = String(src ?? '').trim();
  if (!a || !b) return 'none';
  if (a === b) return 'exact';
  if (a.includes(b) || b.includes(a)) return 'fuzzy';
  return 'none';
};

for (const e of hp.entries ?? []) {
  const ids = (e.slots ?? []).map((s: any) => String(s.heroId));
  if (ids.length !== 3) continue;
  const cands = lineupByTriple.get([...ids].sort().join('|')) ?? [];
  // 同三将多条时：优先 _from 与 source 对得上的
  const l =
    cands.find((x) => linkOf(e._from, x.source) !== 'none') ??
    cands.find((x) => String(e.name).includes(String(x.name))) ??
    cands[0] ??
    null;
  const link = l ? linkOf(e._from, l.source) : 'none';
  /**
   * `hot-b-*` 命名空间是 `scripts/_hot_rebuild.mts` 从 OFFICIAL_LINEUPS 生成的（脚本事实），
   * 同三将的阵容库条目就是它的出处，不依赖 `_from` 字符串能否对上（guide_044 的 source 就对不上）。
   */
  const linkFinal = link === 'none' && l && String(e.id).startsWith('hot-b-') ? 'generated' : link;

  for (const [i, s] of (e.slots ?? []).entries()) {
    const ls = l ? (l.slots ?? []).find((x: any) => (x.heroIds ?? []).includes(String(s.heroId))) : null;
    const heroName = String(ls?.name ?? s.heroId);
    const a = adviceOf(heroName);
    const advPts = (a?.points ?? []).map((x: any) => ({ v: x.v, src: x.src, quote: x.quote, canon: canonPoints(x.v) }));
    const advTroop = (a?.troop ?? []).map((x: any) => ({ troop: x.troop, traits: x.traits ?? [], src: x.src, quote: x.quote }));
    const advTre = (a?.treasure ?? []).map((x: any) => ({ v: x.v, affix: x.affix, src: x.src, quote: x.quote }));
    const row: any = { entry: e.id, name: e.name, pos: i, heroId: s.heroId, heroName, lineup: l?.id ?? null, link: linkFinal, fields: {} };

    const put = (field: string, presetVal: string | null, origVal: string | null, origRaw: any, advHit: any) => {
      let verdict: string;
      if (presetVal == null || presetVal === '') verdict = 'EMPTY';
      else if (!l || !ls) verdict = 'UNLINKED';
      else if (linkFinal === 'none') verdict = 'UNLINKED';
      else if (origVal == null || origVal === '') verdict = advHit ? 'ADVICE' : 'NO_ORIGINAL';
      else verdict = presetVal === origVal ? 'MATCH' : advHit ? 'ADVICE' : 'CONTRADICT';
      row.fields[field] = { verdict, preset: presetVal, original: origVal, originalRaw: origRaw, advice: advHit ?? null };
    };

    const fpCanon = s.freePoints ? canonFreePoints(s.freePoints) : null;
    put('points', fpCanon, ls?.points ? canonPoints(ls.points) : null, ls?.points ?? null, fpCanon ? advPts.find((x: any) => x.canon === fpCanon) ?? null : null);
    put('secondaryTroop', s.secondaryTroop ?? null, ls?.troop ?? null, ls?.troop ?? null, s.secondaryTroop ? advTroop.find((x: any) => x.troop === s.secondaryTroop) ?? null : null);
    const trCanon = s.secondaryTraits?.length ? [...s.secondaryTraits].sort().join('+') : null;
    put(
      'traits',
      trCanon,
      ls?.traits?.length ? [...ls.traits].sort().join('+') : null,
      ls?.traits ?? null,
      s.secondaryTraits?.length ? advTroop.find((x: any) => [...x.traits].sort().join('+') === trCanon) ?? null : null,
    );
    const tName = s.treasure ? TREA_NAME.get(Number(s.treasure.treasureId)) ?? `#${s.treasure.treasureId}` : null;
    put(
      'treasure',
      tName ? `${tName}${s.treasure?.affix?.name ? `·${s.treasure.affix.name}` : ''}` : null,
      ls?.treasure?.name ? `${ls.treasure.name}${ls.treasure.affix ? `·${ls.treasure.affix}` : ''}` : null,
      ls?.treasure ?? null,
      tName ? advTre.find((x: any) => x.v === tName) ?? null : null,
    );
    row.presetRaw = { freePoints: s.freePoints ?? null, secondaryTroop: s.secondaryTroop ?? null, secondaryTraits: s.secondaryTraits ?? null, treasure: s.treasure ?? null };
    presetRows.push(row);
  }
}

// ── B. verified_teams 槽位字段证据 ──────────────────────────────────
const vtRows: any[] = [];
/** 预设索引：三将组合 → 预设条目（用于判定「语料里的加点是不是预设泄漏进来的」） */
const presetByTriple = new Map<string, any[]>();
for (const e of hp.entries ?? []) {
  const ids = (e.slots ?? []).map((s: any) => String(s.heroId));
  if (ids.length !== 3) continue;
  const k = [...ids].sort().join('|');
  if (!presetByTriple.has(k)) presetByTriple.set(k, []);
  presetByTriple.get(k)!.push(e);
}
const srcKind = (src: string): string => {
  const s = String(src ?? '');
  if (s.startsWith('引证·')) return '引证';
  if (/^推断/.test(s)) return '推断';
  if (/用户/.test(s)) return '用户';
  if (/官方队卡/.test(s)) return '队卡';
  return '其它';
};

for (const t of vt.teams ?? []) {
  const texts = (t.sources ?? []).map((x: any) => textOf(x.url)).filter(Boolean) as string[];
  const teamKey = (t.slots ?? []).map((x: any) => String(x.heroIds?.[0] ?? '')).sort().join('|');
  for (const s of t.slots ?? []) {
    const ids: string[] = s.heroIds ?? [];
    const a = adviceOf(s.heroName);
    const okPts = (a?.points ?? []).filter((x: any) => entryOk(s.heroName, x.src, ids));
    const okTroop = (a?.troop ?? []).filter((x: any) => entryOk(s.heroName, x.src, ids));
    const okTre = (a?.treasure ?? []).filter((x: any) => entryOk(s.heroName, x.src, ids));
    const names = aliasesOf(s.heroName, ids[0]);

    const judge = (field: string, value: any, explicitSrc: string | null, advHit: any, textTest: ((win: string) => boolean) | null) => {
      if (value == null || value === '' || (Array.isArray(value) && !value.length)) {
        vtRows.push({ team: t.id, name: t.name, pos: s.pos, hero: s.heroName, heroIds: ids, field, value: null, verdict: 'EMPTY' });
        return;
      }
      let verdict = 'NO_EVIDENCE';
      let evidence: any = null;
      if (explicitSrc && String(explicitSrc).trim()) {
        verdict = 'SRC';
        evidence = { src: explicitSrc, kind: srcKind(explicitSrc) };
      } else if (advHit) {
        verdict = 'ADVICE';
        evidence = { src: advHit.src, quote: advHit.quote };
      } else if (textTest) {
        const snip = textEvidence(texts, names, textTest);
        if (snip) {
          verdict = 'TEXT';
          evidence = { snippet: snip };
        }
      }
      vtRows.push({
        team: t.id,
        name: t.name,
        pos: s.pos,
        hero: s.heroName,
        heroIds: ids,
        field,
        value,
        verdict,
        evidence,
        adviceSays: field === 'points' ? [...new Set(okPts.map((x: any) => x.v))] : undefined,
        sourceArticles: texts.length,
        /** 预设泄漏：语料加点带数值指纹（谋40/攻90），且与同三将预设 freePoints 逐项相等 */
        leakFrom:
          field === 'points' && pCanon
            ? (presetByTriple.get(teamKey) ?? [])
                .filter((pe: any) => {
                  const ps = (pe.slots ?? []).find((x: any) => String(x.heroId) === String(ids[0]));
                  return ps && sameFingerprint(String(s.points), ps.freePoints);
                })
                .map((pe: any) => pe.id)
            : undefined,
      });
    };

    const pCanon = s.points ? canonPoints(s.points) : '';
    judge(
      'points',
      s.points ?? null,
      s.pointsSource ?? null,
      pCanon ? okPts.find((x: any) => canonPoints(x.v) === pCanon) ?? null : null,
      pCanon
        ? (win) =>
            pCanon
              .split('+')
              .filter(Boolean)
              .every((attr) => (numericTest(s.points, attr) ?? ATTR_PHRASE[attr]).test(win))
        : null,
    );
    judge('secondaryTroop', s.secondaryTroop ?? null, null, okTroop.find((x: any) => x.troop === s.secondaryTroop) ?? null, s.secondaryTroop ? (w) => w.includes(String(s.secondaryTroop)) : null);
    const trCanon = (s.secondaryTraits ?? []).length ? [...s.secondaryTraits].sort().join('+') : '';
    judge(
      'traits',
      s.secondaryTraits ?? null,
      null,
      okTroop.find((x: any) => [...(x.traits ?? [])].sort().join('+') === trCanon) ?? null,
      trCanon ? (w) => (s.secondaryTraits ?? []).every((x: string) => w.includes(x)) : null,
    );
    judge('treasure', s.treasure?.name ?? null, null, okTre.find((x: any) => x.v === s.treasure?.name) ?? null, s.treasure?.name ? (w) => w.includes(String(s.treasure.name)) : null);

    for (const k of ['secondaryTroop', 'traits', 'treasure'] as const) {
      const sg = s.suggest?.[k];
      if (!sg) continue;
      vtRows.push({
        team: t.id,
        name: t.name,
        pos: s.pos,
        hero: s.heroName,
        heroIds: ids,
        field: `suggest.${k}`,
        value: k === 'treasure' ? sg.name : sg.value,
        verdict: sg.source ? 'SRC' : 'NO_EVIDENCE',
        evidence: sg.source ? { src: sg.source, kind: srcKind(sg.source) } : null,
      });
    }
  }
}

// ── 汇总 ─────────────────────────────────────────────────────────────
const count = (rows: any[], f: (r: any) => string) => rows.reduce((m, r) => ((m[f(r)] = (m[f(r)] ?? 0) + 1), m), {} as Record<string, number>);
const presetFieldRows = presetRows.flatMap((r) => Object.entries(r.fields).map(([k, v]: any) => ({ entry: r.entry, name: r.name, heroId: r.heroId, heroName: r.heroName, lineup: r.lineup, link: r.link, field: k, ...v })));
const BAD_PRESET = new Set(['CONTRADICT', 'NO_ORIGINAL']);
const badPreset = presetFieldRows.filter((r) => BAD_PRESET.has(r.verdict));
const badVt = vtRows.filter((r) => r.verdict === 'NO_EVIDENCE');

const summary = {
  generatedAt: new Date().toISOString(),
  presets: {
    entries: (hp.entries ?? []).length,
    fieldVerdicts: count(presetFieldRows, (r) => r.verdict),
    linkedEntries: [...new Set(presetFieldRows.filter((r) => r.link !== 'none').map((r) => r.entry))].length,
    badEntries: [...new Set(badPreset.map((r) => r.entry))],
  },
  verifiedTeams: {
    teams: (vt.teams ?? []).length,
    fieldVerdicts: count(vtRows, (r) => `${r.field}:${r.verdict}`),
    noEvidence: badVt.length,
    noEvidenceTeams: [...new Set(badVt.map((r) => r.team))].length,
  },
};

mkdirSync('_out_cbg', { recursive: true });
writeFileSync('_out_cbg/字段级溯源审计.json', JSON.stringify({ summary, presetRows, presetFieldRows, vtRows }, null, 1) + '\n', 'utf8');

const md: string[] = [];
md.push('# 字段级溯源审计（值级）', '');
md.push(`生成时间：${summary.generatedAt}`, '');
md.push('判据见 `scripts/audit_field_provenance.mts` 文件头。', '');
md.push('- **CONTRADICT** = 与它自称的出处直接矛盾（原文有值，预设填了别的）');
md.push('- **NO_ORIGINAL** = 出处原文没写这个字段，预设却填了值');
md.push('- **NO_EVIDENCE** = 槽位无 source、hero_advice 无同值、队伍原文窗口里也搜不到');
md.push('- **UNLINKED** = 预设 `_from` 与同三将阵容库条目的 source 对不上，出处未建立，**不判矛盾**', '');
md.push('## 摘要', '');
md.push(`- hot_presets：${summary.presets.entries} 条（出处已建立 ${summary.presets.linkedEntries} 条），字段判定 ${JSON.stringify(summary.presets.fieldVerdicts)}`);
md.push(`- 出问题的预设条目（${summary.presets.badEntries.length} 条）：${summary.presets.badEntries.join('、') || '无'}`);
md.push(`- verified_teams：${summary.verifiedTeams.teams} 支，NO_EVIDENCE 字段 ${summary.verifiedTeams.noEvidence} 处，涉及 ${summary.verifiedTeams.noEvidenceTeams} 支队`, '');

md.push('## 一、hot_presets：预设值 vs 阵容库原文（仅列出处已建立的）', '');
md.push('| 预设 | 武将 | 字段 | 预设值 | 原文值 | 判定 |', '|---|---|---|---|---|---|');
for (const r of badPreset) {
  const o = r.originalRaw == null ? '（原文没写）' : typeof r.originalRaw === 'object' ? JSON.stringify(r.originalRaw) : String(r.originalRaw);
  md.push(`| ${r.name} | ${r.heroName} | ${r.field} | ${r.preset ?? '—'} | ${o} | **${r.verdict}** |`);
}
if (!badPreset.length) md.push('| — | — | — | — | — | 无 |');

md.push('', '## 二、hot_presets：出处未建立（UNLINKED，需人工定出处）', '');
md.push('| 预设 | _from | 同三将阵容库条目 |', '|---|---|---|');
for (const e of [...new Set(presetFieldRows.filter((r) => r.verdict === 'UNLINKED').map((r) => r.entry))]) {
  const row = presetFieldRows.find((r) => r.entry === e)!;
  const from = (hp.entries ?? []).find((x: any) => x.id === e)?._from ?? '(无)';
  md.push(`| ${row.name} | ${String(from).slice(0, 40)} | ${row.lineup ?? '—'} |`);
}

md.push('', '## 三、verified_teams：无证据字段（疑似合成/占位）', '');
md.push('| 队 | 位置 | 武将 | 字段 | 值 | 攻略实际怎么说 | 疑似泄漏自预设 |', '|---|---|---|---|---|---|---|');
for (const r of badVt) {
  const says = r.adviceSays?.length ? r.adviceSays.join(' / ') : '（hero_advice 无该将条目）';
  md.push(`| ${r.team} ${r.name} | ${r.pos} | ${r.hero} | ${r.field} | ${typeof r.value === 'object' ? JSON.stringify(r.value) : r.value} | ${says} | ${r.leakFrom?.join('、') ?? '—'} |`);
}
if (!badVt.length) md.push('| — | — | — | — | — | 无 |');

md.push('', '## 四、verified_teams：字段证据来源分布', '');
md.push('| 字段 | 判定 | 数量 |', '|---|---|---|');
for (const [k, v] of Object.entries(summary.verifiedTeams.fieldVerdicts).sort()) md.push(`| ${k.split(':')[0]} | ${k.split(':')[1]} | ${v} |`);

writeFileSync('_out_cbg/字段级溯源审计.md', md.join('\n') + '\n', 'utf8');

console.log('hot_presets 字段判定：', summary.presets.fieldVerdicts);
console.log('出处已建立条目：', summary.presets.linkedEntries, '/ 出问题：', summary.presets.badEntries.length);
console.log('出问题预设条目：', summary.presets.badEntries.join('、'));
console.log('verified_teams NO_EVIDENCE：', badVt.length, '处 /', summary.verifiedTeams.noEvidenceTeams, '支队');
const bad = badPreset.length + badVt.length;
console.log('\n报告：_out_cbg/字段级溯源审计.md / .json');
if (GATE && bad > 0) {
  console.error(`\n✗ gate 未通过：CONTRADICT/NO_ORIGINAL/NO_EVIDENCE 共 ${bad} 处`);
  process.exit(1);
}
if (GATE) console.log('\n✓ gate 通过');
