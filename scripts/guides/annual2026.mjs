/**
 * 2026 年度主五体系演变统计（`npm run kb:annual`）
 * ---------------------------------------------------------------------------
 * 背景（用户 2026-11-14「我看了大神现在最新的主五体系变更了 你核查下」+「B 不仅要11月的数据 2026年的数据都要」）：
 *   2026 年的「主五」口径不再是按队伍名各算一队，而是按**战法体系 / 功能位**分五个大格。
 *   `systemRules.ts` 里的 `tier` 还是老口径（流氓 0 / 肉步 1 / …），需要一份可复算、
 *   能指出出处的全年数据来重排。
 *
 * 本脚本只做统计，不改规则表。产出：
 *   · web/data/guides/annual2026.json  —— 月度 × 体系命中矩阵 + 全年占比 + 建议 tier
 *   · docs/2026年度体系演变.md          —— 人能读的月度演变表 + 每条证据的出处
 *
 * 数据口径（重要，别混）：
 *   ① **本地原文**：articles.json + ds_articles.json，只认 2026-01-01 ~ 2026-11-14。
 *      大神 id 前 8 位 hex = 发布 Unix 秒（实测与标题里的「2026年9月」「26年7月」对齐）；
 *      官网 URL 路径里有 /YYYY/MM/DD/。
 *      标题筛选「主五/体系/大数据/排行榜/版本答案/…」得到样本，正文按别名表判体系命中。
 *   ② **外部参考**：16163 / 233乐园 / 微信公众号等不进原文库（编码不可靠、正文污染风险），
 *      只作为月份补齐的**证据出处**登记，且必须显式写出它点名的体系，绝不自动推断。
 *   ③ 体系别名按 2026 全年语料的通行叫法：垒实=垒石、战磐=战必体系、神赏=神兵大赏。
 *      「始计流氓」单列，因为 11 月口径把它从「战磐/百战补位」提升为独立一格。
 *
 * 跑法：node scripts/guides/annual2026.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const DIR = path.join(ROOT, 'web/data/guides');
const TODAY = '2026-11-14'; // 本次核查日期；12 月还没发生，别写成「全年 12 个月」

// ── 体系别名表（2026 语料通行叫法）──
const SYSTEMS = [
  { key: '神赏法刀', rule: '法刀', alias: ['神赏', '神兵大赏', '神兵天降体系', '神赏体系', '神兵天降'] },
  { key: '攻其突击', rule: '菜刀豹纹刀', alias: ['攻其体系', '攻其不备', '攻其'] },
  { key: '垒实驻守肉队', rule: '肉步', alias: ['垒实体系', '垒石体系', '垒石', '垒实', '垒实迎击'] },
  { key: '战磐体系', rule: '魏智', alias: ['战磐', '战必体系', '战必', '双封', '磐阵善守'] },
  { key: '百战体系', rule: '百战体系（2026 新增）', alias: ['百战体系', '百战无怯', '百战'] },
  { key: '始计流氓', rule: '流氓变种', alias: ['始计流氓', '计险流氓', '曹彰流氓', '流氓'] },
  { key: '形兵体系', rule: '形兵', alias: ['形兵'] },
  { key: '魏智', rule: '魏智', alias: ['魏智'] },
  { key: '肉步', rule: '肉步', alias: ['肉步', '肉队'] },
];

/** 本地样本：kind=主五 是「明确按主城五队/五大体系列队」的文章，专题是单体系深挖 */
const LOCAL_SAMPLES = [
  // 2025-12 赛季前预告（26 年第一版），单独标 season-pre，不混进 2026 月度统计
  ['69526925a3412177a03a4c40', '主五', '2025-12', '26年浪部第一版主城五队分享：下赛季思路'],

  ['69703f8d4111131f305cb04c', '专题', '2026-01', '必读：最新垒石体系排名（25队）——2026年1月'],
  ['696d3c95708ba74ccb6d81cb', '专题', '2026-01', '2026年最强的垒石体系队伍！庞统刘备司马懿'],
  ['69731ed507a8752508e936e3', '专题', '2026-01', '现版本T0天花板！懿统队'],
  ['69816d3554e5bd598f5be321', '专题', '2026-02', '详解主五体系之战磐体系'],
  ['694695968cd97376bd860d8b', '主五', '2025-12', '主城五队体系解析推荐！平民玩家该怎么出？'],
  ['69bcaa1b2f7a452cb50339f6', '主五', '2026-03', '2026年3月最新攻略，当前主流高红、低红主城五队'],
  ['69dad4f0f42a32284493e36e', '专题', '2026-04', '2026率土神赏体系终极攻略'],
  ['69eadf302eca9d0b00a4a775', '专题', '2026-04', '马超菜刀重返战场！四月队伍大数据'],
  ['69fe955222bc722240ec82dd', '主五', '2026-05', '白板主城五队推荐（老碧2026.5）'],
  ['6a1d4b159008b014f1060fe8', '主五', '2026-06', '2026上半年版本答案！50支强势队伍全收录'],
  ['6a3fd3a0277cee393a5347e8', '专题', '2026-06', '26年6月底：最强的七大法刀排行榜'],
  ['6a4b713a105eae5bb35b8421', '主五', '2026-07', '大佬私藏！7月平衡调整后最强主城五队推荐'],
  ['6a66f50a7443aa4da4b19dea', '主五', '2026-07', '26年7月低红白板【最强主城五队】四千字分享'],
  ['6a4cc3b625ab7e5b95df394f', '专题', '2026-07', '规避体系崩盘：2026年环境下孙权的生存危机'],
  ['6a81d43023fee73ea74269f5', '主五', '2026-08', '七月大数据：低红主城五队推荐（7月初-8月初）'],
  ['6a9b6999e6def02cfeba6d90', '主五', '2026-09', '碧版2026年9月主城五队（高红版）'],
  ['6a9cbb24bd7c39655e012e6a', '主五', '2026-09', '老碧2026.9自用【白板】主城五队分享'],
  ['6aa3651ff192995fa95868e0', '主五', '2026-09', '三季度天花板主五阵容'],
  ['6a9e7c9d2c44754f374a45cf', '专题', '2026-09', '袁术+典韦，双承伤体系的最优解'],
  ['6aa2de0165a4891d60ace768', '主五', '2026-09', '【免费配将】最新10套主城五队阵容分享，260910'],
  ['6ac0588505a77e40990d1c0b', '主五', '2026-10', '2026年10月碧版白板主城五队分享'],
  ['6ac51ede05a77e40991428fd', '主五', '2026-10', '【必看】最新10套主城五队阵容分享，261006'],
  ['698b5bb595d37f48d33513ad', '专题', '2026-02', '全新T0辅助武将-冯嫽'],
  ['693e85528cd97376bd6b9cce', '专题', '2025-12', '版本真神！T0级队伍推荐'],
];

/**
 * 外部参考：**不进原文库**（网易号/头条/公众号/16163/233乐园 编码与正文质量不可控），
 * 只登记它明确点名的体系，用来补齐本地没有正文的月份与 11 月最新口径。
 */
const EXTERNAL_SAMPLES = [
  {
    month: '2026-01', title: '2026年主城5队记录（率土丨大聪明 01-15）',
    url: 'https://ds.163.com/nickname/%E7%8E%87%E5%9C%9F%E4%B8%A8%E5%A4%A7%E8%81%AA%E6%98%8E/',
    systems: ['垒实驻守肉队', '攻其突击', '战磐体系', '百战体系', '神赏法刀'],
    note: '原文「1.垒实体系…2.攻其体系…3.战磐体系…4.百战体系…5.神赏体系」，五个格子按战法体系命名，不含队伍名',
  },
  {
    month: '2026-01', title: '一月率土大数据！满红征服强队汇总（16163）',
    url: 'https://youxi.16163.com/3409c19fd862ba89/detail/697659afae3b27213029886a/',
    systems: ['垒实驻守肉队', '战磐体系', '神赏法刀', '攻其突击', '百战体系'],
    note: '按体系分榜：垒实/战必/神赏/攻其/百战，32.5w 封战报互斥筛选 22w 封',
  },
  {
    month: '2026-02', title: '【26年2月】七千字分享主五：浪部抽到司马懿了（16163）',
    url: 'https://youxi.16163.com/3409c19fd862ba89/detail/6981b49de75b565fca439e7e/',
    systems: ['攻其突击'], note: '主五长文，重点曹彰撸铁（攻其）；其余各队无完整体系标注，只记明确点名的',
  },
  {
    month: '2026-04', title: '率土之滨四月份最强主城五队全解（16163）',
    url: 'https://youxi.16163.com/3409c19fd862ba89/detail/69f1767eb4b7e61bcbafd08b',
    systems: ['垒实驻守肉队', '战磐体系', '始计流氓', '神赏法刀', '攻其突击'],
    note: 'XP司马懿钢板肉步 / 三马战磐 / 张飞计险流氓 / 曹彰神赏物理刀 / 攻其',
  },
  {
    month: '2026-06', title: 'T2局环境分析及队伍强度排行：五大体系主五队推荐（233乐园 06-06）',
    url: 'https://www.233leyuan.com/post-detail/2063221975227817984',
    systems: ['攻其突击', '神赏法刀', '垒实驻守肉队', '战磐体系', '百战体系'],
    note: '标题即「豹纹刀、神赏、垒石、战磐、百战五大体系」',
  },
  {
    month: '2026-07', title: '2026上半年最优主五共存阵容推荐（233乐园）',
    url: 'https://233leyuan.com/post-detail/2064822489291509760',
    systems: ['垒实驻守肉队', '始计流氓', '攻其突击', '神赏法刀'],
    note: '明确「排除百战、张机流氓等已淘汰队伍」，并把始计计险体系列为独立一格',
  },
  {
    month: '2026-10', title: '率土之滨2026年10月两套主城五队攻略（16163）',
    url: 'https://youxi.16163.com/3409c19fd862ba89/detail/6adf7335dc81547966d24998',
    systems: ['神赏法刀', '战磐体系', '垒实驻守肉队', '攻其突击', '百战体系', '始计流氓'],
    note: '两套都带曹彰流氓和袁术网红；法刀/攻其/垒实/百战各占一格',
  },
  {
    month: '2026-11', title: '11月份主城五队如何配置（微信公众号）',
    url: 'http://mp.weixin.qq.com/s?__biz=MzUxNjgyODEzNg==&mid=2247487944&idx=1&sn=5f56b69e9389da3ec46806363dc130f4',
    systems: ['神赏法刀', '攻其突击', '垒实驻守肉队', '始计流氓', '战磐体系', '百战体系'],
    note: '★ 最新口径：01神赏法刀 02攻其突击 03垒实驻守肉队 04始计流氓 05补位二线（战磐魏智/百战铁王八）。战磐与百战合并成「补位二线」二选一',
  },
];

// ── 语料 ──
const ds = JSON.parse(fs.readFileSync(path.join(DIR, 'ds_articles.json'), 'utf8')).articles;
const gw = JSON.parse(fs.readFileSync(path.join(DIR, 'articles.json'), 'utf8')).articles;

const hitOf = (text, sys) => sys.alias.some((w) => text.includes(w));

const localRows = [];
for (const [id, kind, month, label] of LOCAL_SAMPLES) {
  const a = ds[id];
  if (!a || a.status !== 'ok') { console.warn(`[warn] 本地样本缺正文：${id} ${label}`); continue; }
  const text = String(a.text ?? '');
  const hits = SYSTEMS.filter((s) => hitOf(text, s)).map((s) => s.key);
  localRows.push({ id, month, kind, label, url: a.url ?? `https://m.ds.163.com/article/${id}/`, chars: text.length, hits });
}

// 外部样本：只认显式登记的 systems，不自动推断
const externalRows = EXTERNAL_SAMPLES.map((e) => ({
  ...e,
  label: e.title,
  hits: e.systems,
  kind: '外部参考',
  // 2 月那篇只点名了攻其一支队，把它算进「主五样本」会稀释别的体系 → 不计数，只列出处
  mainFive: !/6981b49de75b565fca439e7e/.test(e.url),
  chars: 0,
}));
const allRows = [...localRows, ...externalRows];

// ── 统计 ──
const MONTHS = ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];
const mainRows = allRows.filter(
  (r) => MONTHS.includes(r.month) && (r.kind === '主五' || (r.kind === '外部参考' && r.mainFive)),
);
const matrix = {};
for (const m of MONTHS) {
  const rows = mainRows.filter((r) => r.month === m);
  matrix[m] = { samples: rows.length, systems: {} };
  for (const s of SYSTEMS) matrix[m].systems[s.key] = rows.filter((r) => r.hits.includes(s.key)).length;
}

const totals = {};
for (const s of SYSTEMS) {
  const hit = mainRows.filter((r) => r.hits.includes(s.key)).length;
  const months = MONTHS.filter((m) => matrix[m].systems[s.key] > 0);
  totals[s.key] = {
    rule: s.rule,
    hit,
    share: mainRows.length ? +(hit / mainRows.length).toFixed(3) : 0,
    months,
    monthCount: months.length,
  };
}

// 建议 tier：按全年主五格占比排序；占比差 <0.08 视为同一档（语料本身有月度噪声）
const ranked = Object.entries(totals).sort((a, b) => b[1].share - a[1].share || a[0].localeCompare(b[0]));
const tierOf = {};
let curTier = 0;
let top = ranked[0]?.[1].share ?? 0;
for (const [k, v] of ranked) {
  if (top - v.share > 0.08) { curTier++; top = v.share; }
  tierOf[k] = curTier;
}

// 2026 全库关键词频次（旁证，不只主五样本）
const corpus2026 = [];
for (const [id, a] of Object.entries(ds)) {
  if (a.status !== 'ok') continue;
  const d = new Date(parseInt(id.slice(0, 8), 16) * 1000);
  const ym = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  if (ym >= '2026-01' && ym <= '2026-11') corpus2026.push({ id, src: '大神', ym, text: String(a.text ?? '') });
}
for (const [url, a] of Object.entries(gw)) {
  if (a.status !== 'ok') continue;
  const m = /\/(20\d{2})\/(\d{2})\/\d{2}\//.exec(a.url ?? url);
  if (!m) continue;
  const ym = `${m[1]}-${m[2]}`;
  if (ym >= '2026-01' && ym <= '2026-11') corpus2026.push({ id: url, src: '官网', ym, text: String(a.text ?? '') });
}
const corpusFreq = {};
for (const s of SYSTEMS) corpusFreq[s.key] = corpus2026.filter((d) => hitOf(d.text, s)).length;

const out = {
  generatedAt: new Date().toISOString(),
  asOf: TODAY,
  note: '2026-01-01 ~ 2026-11-14；12 月未发生。本地原文自动判命中，外部参考只认显式登记的体系。',
  systems: SYSTEMS,
  months: MONTHS,
  samples: { local: localRows.length, external: externalRows.length, mainFive: mainRows.length },
  corpus2026: { docs: corpus2026.length, byMonth: MONTHS.map((m) => [m, corpus2026.filter((d) => d.ym === m).length]), freq: corpusFreq },
  matrix,
  totals,
  proposedTier: tierOf,
  rows: allRows,
};
fs.writeFileSync(path.join(DIR, 'annual2026.json'), JSON.stringify(out, null, 2) + '\n');

// ── Markdown 报告 ──
const L = [];
L.push('# 2026 年度主五体系演变（截至 ' + TODAY + '）');
L.push('');
L.push('> 复算：`npm run kb:annual`；数据：`web/data/guides/annual2026.json`。');
L.push('> 口径：本地原文只认 2026-01-01 ~ ' + TODAY + '（12 月未发生）；大神 id 前 8 位 hex = 发布时间。');
L.push('> 外部站点（16163 / 233乐园 / 公众号）**不进原文库**，只登记它明确点名的体系作为证据出处。');
L.push('');
L.push('## 一、月度主五格矩阵（数字＝该月「主城五队」样本中点名该体系的篇数）');
L.push('');
L.push('| 月份 | 主五样本 | ' + SYSTEMS.map((s) => s.key).join(' | ') + ' |');
L.push('|---|---|' + SYSTEMS.map(() => '---').join('|') + '|');
for (const m of MONTHS) {
  const x = matrix[m];
  if (!x.samples) { L.push(`| ${m} | 0 | ` + SYSTEMS.map(() => '—').join(' | ') + ' |'); continue; }
  L.push(`| ${m} | ${x.samples} | ` + SYSTEMS.map((s) => x.systems[s.key] || '—').join(' | ') + ' |');
}
L.push('');
L.push('## 二、全年主五格占比与建议 tier');
L.push('');
L.push('| 体系 | 对应规则表 | 主五命中 | 占比 | 覆盖月份 | 建议 tier | 全库 2026 提及篇数 |');
L.push('|---|---|---|---|---|---|---|');
for (const [k, v] of ranked) {
  L.push(`| ${k} | ${v.rule ?? '**待接入**'} | ${v.hit}/${mainRows.length} | ${(v.share * 100).toFixed(1)}% | ${v.monthCount}/11 | ${tierOf[k]} | ${corpusFreq[k]} |`);
}
L.push('');
L.push('全年 2026 本地原文 ' + corpus2026.length + ' 篇，按月：' + out.corpus2026.byMonth.map(([m, n]) => `${m.slice(5)}月${n}`).join(' / '));
L.push('');
L.push('## 二·补、统计体系 → 规则表实际落地 tier');
L.push('');
L.push('统计口径是「战法体系格」，规则表是「队伍名规则」，两者要显式映射，不能拿统计 tier 直接覆盖：');
L.push('');
L.push('| 统计体系 | 规则表 key | 统计 tier | **实际 tier** | 为什么 |');
L.push('|---|---|---|---|---|');
L.push('| 垒实驻守肉队 | 肉步 | 0 | **0** | 肉步规则已覆盖 03 格；另新增独立「垒实体系」规则（庞刘马），核不同不冲突 |');
L.push('| 攻其突击 | 菜刀豹纹刀 | 0 | **0** | 豹纹刀长兵方阵核；另新增「三曹攻其」规则（攻其不备核） |');
L.push('| 战磐体系 | 魏智 | 0 | **0** | 程昱魏智是 11 月「05 补位二线」方案 A |');
L.push('| 神赏法刀 | 法刀 | 1 | **1** | 神兵/大赏增伤核 |');
L.push('| 百战体系 | 百战体系（新增） | 2 | **2** | 05 补位二线方案 B |');
L.push('| 始计流氓 | 流氓变种 | 3 | **2** | 11 月升为独立 04 格 → 最新月加权 +1 档 |');
L.push('| 肉步 / 魏智（队伍名） | — | 3 / 4 | — | 已被上面的「战法体系格」吸收，不单独计 tier |');
L.push('| 形兵体系 | 形兵 | 5 | **4** | 保留可配，但排在 2026 五大格之后 |');
L.push('| 斩龙刀 | 斩龙刀 | — | **4** | 全年主五 0 命中，与形兵同档 |');
L.push('| 太监队 / 吴弓 | 同名 | — | **5** | 全年主五 0 命中且不在五大格 |');
L.push('');
L.push('## 三、口径演变（三条硬结论）');
L.push('');
L.push('1. **全年稳定五大格**：神赏法刀 / 攻其突击 / 垒实驻守肉队 / 战磐体系 / 百战体系。1 月《2026年主城5队记录》、6 月《T2局五大体系》、8 月《七月大数据》都按这五格列队，不是按队伍名。');
L.push('2. **始计流氓从「队伍」升为「体系格」**：4 月起以「张飞/曹彰计险流氓」占一格，11 月公众号直接把它列为第 04 格。');
L.push('3. **11 月的变化是合并不是新增**：战磐 + 百战合成「05 补位二线（战磐魏智 / 百战铁王八）」二选一，理由是前四队已把核心战法占完。11 月本地大神库暂无正文（短帖为长图），该结论来自外部参考，已单独标注。');
L.push('');
L.push('## 四、样本明细');
L.push('');
L.push('| 月份 | 类型 | 标题 | 命中体系 | 来源 |');
L.push('|---|---|---|---|---|');
for (const r of [...allRows].sort((a, b) => a.month.localeCompare(b.month) || a.kind.localeCompare(b.kind))) {
  const src = r.kind === '外部参考' ? `[外部参考](${r.url})` : `[本地原文](${r.url})`;
  L.push(`| ${r.month} | ${r.kind} | ${String(r.label ?? r.title).slice(0, 46)} | ${r.hits.join('、') || '—'} | ${src} |`);
}
L.push('');
L.push('## 五、不要越界的三件事');
L.push('');
L.push('- 本文件只做统计，**不自动改 `systemRules.ts`**。tier 是否落地由人工决策 + `verify:rules` / 五队验收把关。');
L.push('- 外部参考只证明「口径存在」，不能当 `verify:rules` 的证据池；证据池只认本地原文生成的 `cards.json`。');
L.push('- 用户最高口径不变：**贴合体系优先于分数**；tier 只是 `plan_agent` 排序第一关键字，不参与单队贴合度计算。');
// 「六、B 方案落地与验收」是人工维护的历史快照（A/B 对照、缺料清单），
// 重跑统计不能以「重新生成」为由把它冲掉 —— 原样接在新报告后面。
const DOC = path.join(ROOT, 'docs/2026年度体系演变.md');
let appendix = '';
try {
  const old = fs.readFileSync(DOC, 'utf8');
  const at = old.indexOf('\n## 六、');
  if (at >= 0) appendix = old.slice(at + 1).trimEnd() + '\n';
} catch { /* 首次生成，没有附录 */ }
fs.writeFileSync(DOC, L.join('\n') + '\n' + (appendix ? '\n' + appendix : ''));

// ── 控制台 ──
console.log(`[annual2026] 截至 ${TODAY}；本地样本 ${localRows.length} / 外部参考 ${externalRows.length} / 主五样本 ${mainRows.length}`);
console.log(`[annual2026] 2026 本地原文 ${corpus2026.length} 篇`);
console.log('\n体系'.padEnd(18) + '主五命中  占比   覆盖月  建议tier  全库提及');
for (const [k, v] of ranked) {
  console.log(k.padEnd(18) + `${v.hit}/${mainRows.length}`.padEnd(10) + `${(v.share * 100).toFixed(1)}%`.padEnd(8) + `${v.monthCount}/11`.padEnd(8) + String(tierOf[k]).padEnd(10) + corpusFreq[k]);
}
console.log('\n写入 web/data/guides/annual2026.json + docs/2026年度体系演变.md');
