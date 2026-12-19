/**
 * 队伍知识库 · 第 4 步：生成标注页（单文件 HTML，离线可开）
 * ---------------------------------------------------------------------------
 * 用户要的东西：把 113 支队伍做成网页，**让他标**——
 *   · 哪几本是**核心战法**（缺了就弃队）
 *   · 适配战法的**优先排位**（拖不顺就点上/下）
 *   · 每本的**平替候选**（被占用时降级用）
 *   · 兵种 / 特性 / 宝物（建议，不影响弃队）
 * 标完点「导出 JSON」，我读文件回写知识库。
 *
 * 交互上必须做到这几点（不然标 300 多个格子会疯）：
 *   · 每改一次就写 localStorage，刷新/关页面不丢
 *   · 芯片点击直接切「核心」，不弹窗
 *   · 上/下箭头调顺位，×删除，+添加（datalist 补全全部战法名）
 *   · 顶部筛选：体系 / 只看待标 / 搜队名武将；排序：评分 / 待标多
 *
 * 生成命令：`npx tsx scripts/build_verified_teams_html.mts`
 */
import { readFileSync, writeFileSync } from 'node:fs';

import { SKILL_REGISTRY } from '../src/data/skills';

const OUT = 'C:/Users/Administrator/WorkBuddy/2026-07-30-20-07-34/队伍知识库标注-2026-11.html';
const doc = JSON.parse(readFileSync('web/data/guides/verified_teams.json', 'utf8')) as Record<string, unknown>;

const skillNames = [...new Set(Object.values(SKILL_REGISTRY).map((s) => s.name))].sort((a, b) => a.localeCompare(b, 'zh'));
const DATA_JSON = JSON.stringify(doc).replace(/<\//g, '<\\/');

/**
 * 战法悬浮卡：名称 → 满级描述 + 类型/距离/发动率/品质。
 *   · `web/data/skill_desc.json`：官方文本，`desc` = 满级、`desc1` = 1 级
 *   · `web/data/guides/cards.json` 的 skill 卡：typeLabel / range / triggerRate / tagLabels
 * 两源按名字合并；库里用到的 144 本全部能查到。
 */
const SKILL_INFO: Record<string, { t?: string; r?: number; p?: number; q?: string; g?: string[]; d?: string }> = {};
{
  const descDoc = JSON.parse(readFileSync('web/data/skill_desc.json', 'utf8')) as Record<
    string,
    { name: string; desc?: string; desc1?: string; quality?: string }
  >;
  for (const v of Object.values(descDoc)) {
    if (!v?.name) continue;
    const cur = SKILL_INFO[v.name] ?? {};
    // 同名多条时保留描述最长的那条（有的是残句）
    if (v.desc && (!cur.d || v.desc.length > cur.d.length)) cur.d = v.desc;
    if (v.quality && !cur.q) cur.q = v.quality;
    SKILL_INFO[v.name] = cur;
  }
  const cardsDoc = JSON.parse(readFileSync('web/data/guides/cards.json', 'utf8')) as
    | Array<{ type?: string; name?: string; fields?: Record<string, unknown> }>
    | { cards: Array<{ type?: string; name?: string; fields?: Record<string, unknown> }> };
  const cards = Array.isArray(cardsDoc) ? cardsDoc : cardsDoc.cards;
  for (const c of cards) {
    if (c.type !== 'skill' || !c.name) continue;
    const f = c.fields ?? {};
    const cur = SKILL_INFO[c.name] ?? {};
    if (typeof f.typeLabel === 'string') cur.t = f.typeLabel;
    if (typeof f.range === 'number') cur.r = f.range;
    if (typeof f.triggerRate === 'number') cur.p = f.triggerRate;
    const tags = f.tagLabels;
    if (Array.isArray(tags) && tags.length) cur.g = tags.filter((x): x is string => typeof x === 'string');
    SKILL_INFO[c.name] = cur;
  }
}
const INFO_JSON = JSON.stringify(SKILL_INFO).replace(/<\//g, '<\\/');

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>队伍知识库标注 · 率土配将</title>
<style>
:root{
  --bg:#f6f7f9; --card:#fff; --line:#e5e7eb; --text:#1f2328; --muted:#6b7280;
  --req:#dc2626; --guide:#2563eb; --stat:#059669; --sim:#9ca3af; --warn:#d97706;
  --chip:#f3f4f6;
}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:14px/1.6 -apple-system,"Segoe UI","Microsoft YaHei",sans-serif}
header{position:sticky;top:0;z-index:20;background:#fff;border-bottom:1px solid var(--line);padding:10px 20px}
.hrow{display:flex;gap:16px;align-items:center;flex-wrap:wrap}
h1{font-size:16px;margin:0;font-weight:600}
.stat{color:var(--muted);font-size:13px}
.stat b{color:var(--text)}
.bar{height:6px;background:#eef0f3;border-radius:3px;flex:1;min-width:160px;overflow:hidden}
.bar i{display:block;height:100%;background:linear-gradient(90deg,#34d399,#059669)}
select,input[type=text]{font:inherit;padding:4px 8px;border:1px solid var(--line);border-radius:6px;background:#fff}
button{font:inherit;padding:5px 12px;border:1px solid var(--line);background:#fff;border-radius:6px;cursor:pointer}
button:hover{border-color:#c7cbd1}
button.primary{background:#111827;color:#fff;border-color:#111827}
button.primary:hover{background:#000}
main{max-width:1180px;margin:0 auto;padding:16px 20px 80px}
.team{background:var(--card);border:1px solid var(--line);border-radius:10px;margin-bottom:14px;overflow:hidden}
.thead{display:flex;gap:12px;align-items:center;padding:10px 14px;border-bottom:1px solid var(--line);background:#fbfbfc}
.rank{font-weight:700;color:#111827;font-variant-numeric:tabular-nums;min-width:34px}
.score{font-variant-numeric:tabular-nums;font-weight:600;color:var(--stat)}
.tname{font-weight:600}
.sys{font-size:12px;color:#374151;background:#eef2ff;border-radius:999px;padding:1px 8px}
.conf{font-size:12px;color:var(--muted)}
.src{font-size:12px;color:var(--muted);flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.src.no-src{color:#b91c1c;background:#fef2f2;border-radius:999px;padding:1px 8px;flex:0 0 auto}
.srclink{color:var(--guide);text-decoration:none}
.srclink:hover{text-decoration:underline}
.srclink.nolink{color:#9ca3af;border-bottom:1px dashed #d1d5db}
.todo-badge{font-size:11px;background:#fef3c7;color:#92400e;border-radius:999px;padding:1px 8px}
.sus-badge{font-size:11px;background:#fff7ed;color:#b45309;border:1px solid #fed7aa;border-radius:999px;padding:1px 8px;cursor:help}
/* 战法悬浮卡 */
#tip{position:fixed;z-index:80;max-width:340px;background:#111827;color:#f9fafb;border-radius:8px;
  padding:8px 10px;font-size:12.5px;line-height:1.55;box-shadow:0 10px 28px rgba(0,0,0,.28);
  pointer-events:none;display:none;white-space:normal}
#tip .th{font-weight:600;font-size:13px;margin-bottom:2px}
#tip .tm{color:#9ca3af;font-size:11.5px;margin-bottom:5px}
#tip .td{white-space:pre-wrap;color:#e5e7eb}
#tip .tf{color:#9ca3af;font-size:11px;margin-top:6px;border-top:1px solid #374151;padding-top:5px}
#tip .tsrc{font-size:11.5px;margin-top:6px;padding:4px 6px;border-radius:5px;line-height:1.5}
#tip .tsrc.ok{background:#064e3b;color:#a7f3d0}
#tip .tsrc.bad{background:#4c1d10;color:#fed7aa}
#tip .tq{display:inline-block;font-size:10.5px;border-radius:4px;padding:0 5px;margin-left:4px;background:#374151;color:#fde68a}
.alt [data-sk]{cursor:help;border-bottom:1px dotted #cbd5e1}
table{width:100%;border-collapse:collapse}
td,th{padding:5px 10px;border-bottom:1px solid #f1f2f4;vertical-align:middle;text-align:left}
th{font-weight:500;color:var(--muted);font-size:12px;background:#fcfcfd}
tr:last-child td{border-bottom:none}
.pos{font-weight:600;white-space:nowrap}
.pos small{display:block;font-weight:400;color:var(--muted);font-size:11px}
.chips{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.chip{display:inline-flex;align-items:center;gap:3px;background:var(--chip);border:1px solid transparent;border-radius:999px;padding:0 7px;font-size:12.5px;line-height:20px;cursor:pointer;user-select:none}
.chip:hover{border-color:#d1d5db}
.chip.req{background:#fee2e2;color:#991b1b;font-weight:600}
.chip .t{font-size:10px;opacity:.65}
.chip .ops{display:none;gap:2px;margin-left:2px}
.chip:hover .ops{display:inline-flex}
.chip .ops span{font-size:11px;color:var(--muted);cursor:pointer;padding:0 2px}
.chip .ops span:hover{color:#111827}
.chip.add{border:1px dashed #cbd5e1;color:var(--muted);background:transparent}
.legend{font-size:11px;color:var(--muted);margin-left:6px}
.alt{font-size:12px;color:var(--muted);margin-top:4px}
.alt b{color:#374151;font-weight:500}
.alt-c{display:inline-flex;align-items:center;gap:3px;border-radius:5px;padding:0 5px;background:#f8fafc;border:1px solid #eef0f3;text-decoration:none;color:inherit}
.alt-c i{font-style:normal;font-size:10px;opacity:.85}
.alt-o{background:#eff6ff;border-color:#dbeafe;color:#1d4ed8;cursor:pointer}
.alt-o:hover{background:#dbeafe}
.alt-g{background:#fafafa;border-color:#eef0f3;color:#9ca3af;cursor:help}
.meta{font-size:11.5px;color:var(--muted);line-height:1.5}
.meta .k{color:#9ca3af}
.sg{display:flex;gap:4px;align-items:center;flex-wrap:nowrap}
.sg .g{display:flex;align-items:center;gap:2px;min-width:0}
.sg .g:nth-child(1){flex:0 0 64px}
.sg .g:nth-child(2){flex:0 0 92px}
.sg .g:nth-child(3){flex:1 1 auto}
.sg .g>span{font-size:10px;color:#b6bcc5;white-space:nowrap}
.sg input[type=text]{width:100%;min-width:0;font-size:11.5px;padding:1px 5px;border:1px solid #eef0f3;border-radius:4px;background:#fcfcfd}
.sg input[type=text]:hover{border-color:#d1d5db;background:#fff}
.sg input.infer{color:#b45309;background:#fffbeb}
.sg input.sus{border-color:#f59e0b;background:#fffbeb;box-shadow:0 0 0 2px rgba(245,158,11,.18)}
.thead{padding:6px 12px}
.team{margin-bottom:10px}
.hint{font-size:12px;color:var(--muted);padding:8px 14px;background:#fafafa;border-top:1px solid var(--line)}
footer{position:fixed;bottom:0;left:0;right:0;background:#fff;border-top:1px solid var(--line);padding:8px 20px;display:flex;gap:12px;align-items:center;z-index:20}
footer .sp{flex:1}
@media (max-width:900px){ td,th{padding:6px 8px} .src{display:none} }
</style>
</head>
<body>
<header>
  <div class="hrow">
    <h1>队伍知识库标注</h1>
    <span class="stat" id="stat"></span>
    <div class="bar"><i id="bar" style="width:0%"></i></div>
    <select id="fSys"></select>
    <select id="fSort">
      <option value="score">按评分</option>
      <option value="todo">按待标数量</option>
      <option value="sys">按体系</option>
    </select>
    <label class="stat"><input type="checkbox" id="fTodo"> 只看待标</label>
    <label class="stat"><input type="checkbox" id="fSrc"> 只看有出处</label>
    <label class="stat"><input type="checkbox" id="fSus"> 只看宝疑</label>
    <input type="text" id="q" placeholder="搜队名 / 武将">
  </div>
  <div class="hrow" style="margin-top:6px">
    <span class="legend">芯片点击 = 切换<b style="color:var(--req)">核心</b>（缺了弃队）；<b>‹ ›</b> 调顺位；<b>×</b> 删除；<b>+</b> 添加；<b>悬停</b>看战法满级效果；<b style="color:var(--guide)">平替</b>只收攻略原文给过的，点开即原帖</span>
    <span class="sp" style="flex:1"></span>
    <span class="stat" id="dirty"></span>
    <button id="btnReset">还原本次修改</button>
    <button class="primary" id="btnExport">导出 JSON</button>
  </div>
</header>
<main id="list"></main>
<footer>
  <span class="stat">改完点右上「导出 JSON」，把下载的文件路径告我即可回写知识库。</span>
  <span class="sp"></span>
  <span class="stat" id="footStat"></span>
</footer>
<datalist id="skillList"></datalist>
<div id="tip"></div>
<script>
const DATA = ${DATA_JSON};
const SKILLS = ${JSON.stringify(skillNames).replace(/<\//g, '<\\/')};
const INFO = ${INFO_JSON};
const LS_KEY = 'stzb.verified.teams.draft.v1';

const dl = document.getElementById('skillList');
for (const n of SKILLS) { const o = document.createElement('option'); o.value = n; dl.appendChild(o); }

/** 编辑草稿：只存被改过的队（id → 队对象），叠加在 DATA 上 */
let draft = {};
try { draft = JSON.parse(localStorage.getItem(LS_KEY) || '{}') || {}; } catch (e) { draft = {}; }

const view = () => DATA.teams.map(t => draft[t.id] ? draft[t.id] : t);
const save = () => { localStorage.setItem(LS_KEY, JSON.stringify(draft)); paintDirty(); };

function markDirty(team) { draft[team.id] = JSON.parse(JSON.stringify(team)); save(); }

function tierOf(slot, name) {
  if (slot.required.includes(name)) return '核心';
  return slot.tiers?.[name] || '';
}
function todoOf(t) {
  let n = 0;
  for (const s of t.slots) {
    if (!s.required.length) n++;
    if (!s.priority.length) n++;
    if (!s.suggest?.secondaryTroop) n++;
    if (!s.suggest?.traits) n++;
    if (!s.suggest?.treasure) n++;
  }
  return n;
}
const TIER_COLOR = {'原文':'var(--guide)','统计':'var(--stat)','同功能':'var(--sim)','':'var(--sim)'};

/** 三将宝物都填了且完全同名 —— 源数据常把整队宝物填成同一件，提示复核 */
function treDup(t) {
  const names = t.slots.map(s => (s.suggest && s.suggest.treasure && s.suggest.treasure.name) || '').filter(Boolean);
  return names.length === 3 && new Set(names).size === 1;
}

function chips(t, si) {
  const slot = t.slots[si];
  const out = [];
  slot.priority.forEach((name, i) => {
    const isReq = slot.required.includes(name);
    const tier = isReq ? '核心' : (slot.tiers?.[name] || '');
    out.push('<span class="chip ' + (isReq ? 'req' : '') + '" data-team="' + t.id + '" data-slot="' + si + '" data-op="req" data-i="' + i + '" data-sk="' + name + '">'
      + (isReq ? '★ ' : '') + name
      + '<span class="t" style="color:' + (isReq ? '' : TIER_COLOR[tier] || '') + '">' + (isReq ? '' : tier) + '</span>'
      + '<span class="ops"><span data-op="up" data-team="' + t.id + '" data-slot="' + si + '" data-i="' + i + '">‹</span>'
      + '<span data-op="down" data-team="' + t.id + '" data-slot="' + si + '" data-i="' + i + '">›</span>'
      + '<span data-op="del" data-team="' + t.id + '" data-slot="' + si + '" data-i="' + i + '">×</span></span>'
      + '</span>');
  });
  out.push('<span class="chip add" data-op="add" data-team="' + t.id + '" data-slot="' + si + '">+ 添加</span>');
  return out.join('');
}

/** 平替：只收攻略原文给的备选（数据层已保证），每条点开就是那篇攻略 */
function altsLine(slot) {
  if (!slot.alternatives || !slot.alternatives.length) return '';
  const sk = (n) => '<span data-sk="' + n + '">' + n + '</span>';
  const one = (c) => {
    const ev = (c.evidence || '').replace(/"/g, '&quot;');
    const title = (c.title || '').replace(/"/g, '&quot;');
    const inner = sk(c.name) + '<i>' + (c.url ? '出处在攻略 ↗' : '仅标题') + '</i>';
    return c.url
      ? '<a class="alt-c alt-o" href="' + c.url + '" target="_blank" rel="noopener" data-ev="' + ev + '" data-src="' + title + '">' + inner + '</a>'
      : '<span class="alt-c alt-g" data-ev="' + ev + '" data-src="' + title + '">' + inner + '</span>';
  };
  return '<div class="alt">平替：'
    + slot.alternatives.map(a => '<b>' + sk(a.from) + '</b> → ' + a.to.map(one).join(' ')).join('　')
    + '</div>';
}

function suggestCell(t, si) {
  const s = t.slots[si], g = s.suggest || {};
  const troop = g.secondaryTroop ? g.secondaryTroop.value : '';
  const troopInfer = !!(g.secondaryTroop && g.secondaryTroop.source !== '预设');
  const traits = g.traits ? g.traits.value.join(' ') : '';
  const traitsInfer = !!(g.traits && g.traits.source !== '预设');
  const tre = g.treasure ? (g.treasure.name + (g.treasure.affix ? '·' + g.treasure.affix : '')) : '';
  const treInfer = !!(g.treasure && g.treasure.source !== '预设');
  const treSus = !!tre && treDup(t);
  const inp = (op, val, infer, ph) => '<input type="text" class="' + (infer ? 'infer' : '') + (op === 'treasure' && treSus ? ' sus' : '') + '" placeholder="' + ph + '"'
    + ' data-op="' + op + '" data-team="' + t.id + '" data-slot="' + si + '" value="' + val + '"'
    + ' title="' + (op === 'treasure' && treSus ? '三将宝物同名，疑似源数据整队填同一件，请复核' : (infer ? '推断值，可改' : (val ? '实测值' : '待填'))) + '">';
  return '<div class="sg">'
    + '<label class="g"><span>兵</span>' + inp('troop', troop, troopInfer, '兵种') + '</label>'
    + '<label class="g"><span>性</span>' + inp('traits', traits, traitsInfer, '特性 特性') + '</label>'
    + '<label class="g"><span>宝</span>' + inp('treasure', tre, treInfer, '宝物·词条') + '</label>'
    + '</div>';
}

function srcHtml(t) {
  const list = t.sources || [];
  if (!list.length) return '<span class="src no-src" title="这支队没有登记出处，可信度最低">无出处</span>';
  const shown = list.slice(0, 2).map((x) => {
    const title = '《' + x.title + '》';
    if (x.url) return '<a class="srclink" href="' + x.url + '" target="_blank" rel="noopener" title="' + (x.articleTitle ? '原文：' + x.articleTitle : '原文') + '">' + title + '↗</a>';
    return '<span class="srclink nolink" title="语料里没抓到这篇，暂时没有直达链接">' + title + '</span>';
  });
  const more = list.length > 2 ? ' <span class="conf">+' + (list.length - 2) + '</span>' : '';
  return '<span class="src">' + shown.join(' ') + more + '</span>';
}

function card(t) {
  const sc = t.engineScore && t.engineScore.error ? '—' : (t.engineScore ? (t.engineScore.winRate * 100).toFixed(1) + '%' : '—');
  const head = '<div class="thead">'
    + '<span class="rank">#' + t.rank + '</span>'
    + '<span class="score">' + sc + '</span>'
    + '<span class="tname">' + t.name + '</span>'
    + (t.aliases && t.aliases.length ? '<span class="conf">（' + t.aliases.join(' / ') + '）</span>' : '')
    + '<span class="sys">' + t.system + '</span>'
    + '<span class="conf">' + t.confidence + '</span>'
    + (todoOf(t) ? '<span class="todo-badge">待标 ' + todoOf(t) + '</span>' : '')
    + (treDup(t) ? '<span class="sus-badge" title="三将宝物同名（多为源数据整队填同一件），请复核">宝疑</span>' : '')
    + srcHtml(t)
    + '</div>';
  const rows = t.slots.map((s, i) =>
    '<tr>'
    + '<td class="pos">' + s.pos + '<small>' + (s.faction || '') + '·' + (s.troop || '') + '</small></td>'
    + '<td><b>' + s.heroName + '</b><div class="meta">' + (s.points || '') + '</div></td>'
    + '<td>' + '<div class="chips">' + chips(t, i) + '</div>' + altsLine(s) + '</td>'
    + '<td style="width:365px">' + suggestCell(t, i) + '</td>'
    + '</tr>').join('');
  return '<section class="team" data-id="' + t.id + '">' + head
    + '<table><thead><tr><th style="width:74px">站位</th><th style="width:132px">武将</th><th>战法（优先排位 · 点芯片切核心）</th><th>兵种 / 特性 / 宝物（建议，可改）</th></tr></thead>'
    + '<tbody>' + rows + '</tbody></table></section>';
}

let state = { sys: '', sort: 'score', onlyTodo: false, onlySrc: false, onlySus: false, q: '' };

function paint() {
  const teams = view();
  // 统计
  const slotN = teams.length * 3;
  let reqSlots = 0, reqSkills = 0, todo = 0, sus = 0, altAll = 0, altLink = 0, srcLink = 0, srcNone = 0;
  for (const t of teams) for (const s of t.slots) { if (s.required.length) { reqSlots++; reqSkills += s.required.length; } }
  for (const t of teams) { todo += todoOf(t); if (treDup(t)) sus++; }
  for (const t of teams) for (const s of t.slots) for (const a of (s.alternatives || [])) for (const c of a.to) { altAll++; if (c.url) altLink++; }
  for (const t of teams) { if (!(t.sources || []).length) srcNone++; else if (t.sources.some((x) => x.url)) srcLink++; }
  document.getElementById('stat').innerHTML = '共 <b>' + teams.length + '</b> 支 · 出处带链接 <b>' + srcLink + '</b> 支（无出处 ' + srcNone + '）· 核心覆盖 <b>' + reqSlots + '/' + slotN + '</b> 槽 · 待标 <b>' + todo + '</b> 格 · 平替 <b>' + altAll + '</b> 条（带链接 ' + altLink + '）· 宝疑 <b>' + sus + '</b> 支';
  document.getElementById('bar').style.width = Math.round(reqSlots / slotN * 100) + '%';
  document.getElementById('footStat').textContent = '核心覆盖率 ' + Math.round(reqSlots / slotN * 100) + '% · 已标 ' + reqSkills + ' 本';

  // 体系下拉
  const sel = document.getElementById('fSys');
  if (!sel.options.length) {
    const syss = [...new Set(teams.map(t => t.system))].sort((a, b) => a.localeCompare(b, 'zh'));
    sel.innerHTML = '<option value="">全部体系</option>' + syss.map(s => '<option>' + s + '</option>').join('');
    sel.value = state.sys;
  }

  let list = teams.filter(t => {
    if (state.sys && t.system !== state.sys) return false;
    if (state.onlyTodo && !todoOf(t)) return false;
    if (state.onlySrc && (!t.sources || !t.sources.length || t.confidence === '低')) return false;
    if (state.onlySus && !treDup(t)) return false;
    if (state.q) {
      const hay = (t.name + ' ' + (t.aliases || []).join(' ') + ' ' + t.slots.map(s => s.heroName).join(' ')).toLowerCase();
      if (!hay.includes(state.q.toLowerCase())) return false;
    }
    return true;
  });
  if (state.sort === 'todo') list = [...list].sort((a, b) => todoOf(b) - todoOf(a) || a.rank - b.rank);
  else if (state.sort === 'sys') list = [...list].sort((a, b) => a.system.localeCompare(b.system, 'zh') || a.rank - b.rank);
  else list = [...list].sort((a, b) => a.rank - b.rank);

  document.getElementById('list').innerHTML = list.map(card).join('');
}

function teamById(id) {
  const t = view().find(x => x.id === id);
  return t;
}

function applyOp(el) {
  const op = el.dataset.op;
  if (!op) return;
  const id = el.dataset.team;
  if (!id) return;
  const src = teamById(id);
  if (!src) return;
  const t = JSON.parse(JSON.stringify(src)); // 深拷贝，避免污染 DATA
  const si = Number(el.dataset.slot);
  const slot = t.slots[si];

  if (op === 'req') {
    const i = Number(el.dataset.i);
    const name = slot.priority[i];
    if (!name) return;
    if (slot.required.includes(name)) slot.required = slot.required.filter(x => x !== name);
    else { slot.required.push(name); slot.tiers[name] = 'required'; }
  } else if (op === 'up' || op === 'down') {
    const i = Number(el.dataset.i);
    const j = op === 'up' ? i - 1 : i + 1;
    if (j < 0 || j >= slot.priority.length) return;
    const arr = slot.priority;
    [arr[i], arr[j]] = [arr[j], arr[i]];
  } else if (op === 'del') {
    const i = Number(el.dataset.i);
    const name = slot.priority[i];
    slot.priority.splice(i, 1);
    slot.required = slot.required.filter(x => x !== name);
    if (slot.tiers) delete slot.tiers[name];
  } else if (op === 'add') {
    const name = prompt('要加的战法名（可搜）\\n提示：也可以直接输入排位链里缺的那本');
    if (!name) return;
    if (!slot.priority.includes(name)) { slot.priority.push(name); if (slot.tiers) slot.tiers[name] = '原文'; }
  }
  markDirty(t);
  paint();
}

// 输入框（兵种/特性/宝物）失焦保存
function applyInput(el) {
  const op = el.dataset.op;
  if (!['troop', 'traits', 'treasure'].includes(op)) return;
  const id = el.dataset.team, si = Number(el.dataset.slot);
  const src = teamById(id);
  if (!src) return;
  const t = JSON.parse(JSON.stringify(src));
  const slot = t.slots[si];
  slot.suggest = slot.suggest || {};
  const v = el.value.trim();
  if (op === 'troop') slot.suggest.secondaryTroop = v ? { value: v, source: '手标' } : undefined;
  if (op === 'traits') slot.suggest.traits = v ? { value: v.split(/\\s+/).filter(Boolean), source: '手标' } : undefined;
  if (op === 'treasure') {
    const m = v.split('·');
    slot.suggest.treasure = v ? { name: m[0].trim(), ...(m[1] ? { affix: m[1].trim() } : {}), source: '手标' } : undefined;
  }
  markDirty(t);
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-op]');
  if (!el || el.tagName === 'INPUT') return;
  applyOp(el);
});
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.tagName === 'INPUT' && el.dataset.op) applyInput(el);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.target.blur();
});

document.getElementById('fSys').addEventListener('change', e => { state.sys = e.target.value; paint(); });
document.getElementById('fSort').addEventListener('change', e => { state.sort = e.target.value; paint(); });
document.getElementById('fTodo').addEventListener('change', e => { state.onlyTodo = e.target.checked; paint(); });
document.getElementById('fSrc').addEventListener('change', e => { state.onlySrc = e.target.checked; paint(); });
document.getElementById('fSus').addEventListener('change', e => { state.onlySus = e.target.checked; paint(); });
document.getElementById('q').addEventListener('input', e => { state.q = e.target.value; paint(); });

document.getElementById('btnReset').addEventListener('click', () => {
  if (!confirm('丢弃本次所有标注修改？')) return;
  draft = {}; localStorage.removeItem(LS_KEY); paint();
});

document.getElementById('btnExport').addEventListener('click', () => {
  const teams = view();
  const out = { ...DATA, teams, exportedAt: new Date().toISOString(), markedBy: 'user' };
  const blob = new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'verified_teams.marked.json';
  a.click();
  URL.revokeObjectURL(a.href);
});

function paintDirty() {
  const n = Object.keys(draft).length;
  document.getElementById('dirty').textContent = n ? ('已修改 ' + n + ' 支（自动存本地）') : '';
}

paint();
paintDirty();

// ── 战法悬浮卡：显示满级效果（挂在 document 上，paint 重绘后仍然有效） ──
const tipEl = document.getElementById('tip');
let tipOn = '';

function tipHTML(name, chip, altBox) {
  const i = INFO[name] || {};
  const meta = [];
  if (i.t) meta.push(i.t);
  if (i.r) meta.push('距离' + i.r);
  if (i.p) meta.push('发动率' + Math.round(i.p * 100) + '%');
  if (i.g && i.g.length) meta.push(i.g.join('·'));
  let h = '<div class="th">' + name + (i.q && i.q !== 'baijia' ? '<span class="tq">' + i.q + '</span>' : '') + '</div>';
  if (meta.length) h += '<div class="tm">' + meta.join(' · ') + '</div>';
  h += '<div class="td">' + (i.d ? i.d : '库内暂无官方描述') + '</div>';
  if (altBox) {
    const src = altBox.dataset.src || '';
    const ev = altBox.dataset.ev || '';
    const linked = altBox.tagName === 'A';
    h += '<div class="tsrc ' + (linked ? 'ok' : 'bad') + '">'
      + (src ? '平替出处《' + src + '》' : '平替出处未登记')
      + (linked ? '（点这一格直接开原文）' : '（未解析到链接）')
      + (ev ? '<br>' + ev : '') + '</div>';
  }
  if (chip) {
    h += '<div class="tf">' + (chip.classList.contains('req') ? '点一下取消核心' : '点一下设为核心')
      + '　‹ › 调顺位　× 删除</div>';
  }
  return h;
}

function tipPlace(x, y) {
  const r = tipEl.getBoundingClientRect();
  let left = x + 14;
  let top = y + 18;
  if (left + r.width > innerWidth - 8) left = Math.max(8, x - r.width - 14);
  if (top + r.height > innerHeight - 8) top = Math.max(8, y - r.height - 14);
  tipEl.style.left = left + 'px';
  tipEl.style.top = top + 'px';
}

document.addEventListener('mouseover', (e) => {
  const t = e.target;
  if (!t || !t.closest) return;
  const el = t.closest('[data-sk]');
  if (!el || !el.dataset.sk) return;
  const chip = el.classList.contains('chip') ? el : null;
  const altBox = el.closest('.alt-c');
  tipOn = el.dataset.sk;
  tipEl.innerHTML = tipHTML(tipOn, chip, altBox);
  tipEl.style.display = 'block';
  tipPlace(e.clientX, e.clientY);
});

document.addEventListener('mousemove', (e) => {
  if (tipEl.style.display === 'block') tipPlace(e.clientX, e.clientY);
});

document.addEventListener('mouseout', (e) => {
  const t = e.target;
  if (!t || !t.closest) return;
  const el = t.closest('[data-sk]');
  if (!el) return;
  // 在同一芯片内部从子元素移到另一个子元素，不算离开
  if (e.relatedTarget && el.contains(e.relatedTarget)) return;
  tipEl.style.display = 'none';
  tipOn = '';
});
</script>
</body>
</html>`;

writeFileSync(OUT, html, 'utf8');
console.log('已生成：', OUT);
console.log('队伍数：', (doc as { teams: unknown[] }).teams.length, '｜战法名池：', skillNames.length);
