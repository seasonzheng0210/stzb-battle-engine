/**
 * 单队对战详情页：选一队 → 看它怕哪些队伍（全部对手 + 胜率 + 战绩）
 * 用法：node scripts/gen_matchup_html.mjs [输出路径]
 *
 * 数据：web/data/teams/round_robin.json（全互打 pairs）
 * 编码：每对 runs 场，胜率档位 = round((w+0.5d)/runs*2*runs)，用一位字符表示（64 字符表，支持 runs≤32）
 *   runs=3 → 7 档（0/16.7/33.3/50/66.7/83.3/100%）；runs=5 → 11 档（0/10/…/100%）；runs=12 → 25 档（0/4.2/8.3/…/100%）
 */
import fs from 'node:fs';

const OUT = process.argv[2] ?? 'C:/Users/Administrator/WorkBuddy/2026-07-30-20-07-34/单队对战详情-2026-12-03.html';
const rr = JSON.parse(fs.readFileSync(process.argv[3] ?? 'web/data/teams/round_robin.json', 'utf8'));
const runs = rr.runs ?? 3;

const n = rr.order.length;
const idxOf = new Map(rr.order.map((id, i) => [id, i]));
const meta = rr.order.map((id) => {
  const t = rr.teams.find((x) => x.id === id);
  return { id, label: t?.alias ?? t?.heroes?.join('·') ?? t?.name ?? id, alias: t?.alias ?? '', heroes: t?.heroes ?? [] };
});

const ALPHA = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz+/';
const BUCKETS = 2 * runs; // 0..BUCKETS
// 矩阵：rates[i][j] = 字符（默认 50% 档，缺对战时不留误导性 0%）
const rates = Array.from({ length: n }, () => new Array(n).fill(ALPHA[Math.floor(BUCKETS / 2)]));
const codeOf = (w, d) => {
  const b = Math.round(((w + d * 0.5) / runs) * BUCKETS);
  return ALPHA[Math.max(0, Math.min(BUCKETS, b))];
};
/** 档位 → 战绩（胜-平-负），用于页面展示 */
const wdlOf = (b) => {
  let w = Math.floor(b / 2);
  let d = b % 2;
  if (w + d > runs) { w = runs; d = 0; }
  return `${w}-${d}-${runs - w - d}`;
};
const WDL_TABLE = Object.fromEntries(
  Array.from({ length: BUCKETS + 1 }, (_, b) => [ALPHA[b], wdlOf(b)]),
);

for (const [i, j, w, d] of rr.pairs) {
  const code = codeOf;
  // rates[i][j] 存「对手 j 打我方 i 的胜率」——页面按它排「谁克我」
  const c = code(w, d); // 我方 i 的胜率档
  const inv = code(runs - w - d, d); // 对手 j 的胜率档（胜=我的负，负=我的胜）
  rates[i][j] = inv;
  rates[j][i] = c;
}

const data = {
  runs,
  buckets: BUCKETS,
  wdl: WDL_TABLE,
  teams: meta.map((m) => [m.label, m.heroes.join('·')]),
  rates: rates.map((r) => r.join('')),
};

const html =
  '<!DOCTYPE html><html lang="zh"><head><meta charset="utf-8"><title>单队对战详情</title><style>' +
  'body{font:14px/1.55 system-ui,-apple-system,"Microsoft YaHei",sans-serif;margin:0;background:#f5f6f8;color:#222}' +
  '.hd{background:#1f2937;color:#fff;padding:16px 24px}.hd h1{margin:0 0 6px;font-size:19px}.hd p{margin:2px 0;font-size:12.5px;opacity:.85}' +
  '.bar{position:sticky;top:0;background:#fff;border-bottom:1px solid #e2e5ea;padding:10px 24px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;z-index:5}' +
  'select,input{font-size:13px;padding:6px 8px;border:1px solid #cbd2dc;border-radius:6px;background:#fff}' +
  'select{min-width:320px}input#f{flex:1;min-width:160px}' +
  '.btn{border:1px solid #cbd2dc;background:#fff;border-radius:999px;padding:4px 10px;font-size:12px;cursor:pointer}.btn.on{background:#2563eb;color:#fff;border-color:#2563eb}' +
  '.wrap{padding:14px 24px 60px}.sum{display:flex;gap:18px;flex-wrap:wrap;background:#fff;border:1px solid #e6e9ee;border-radius:8px;padding:12px 16px;margin-bottom:12px}' +
  '.sum b{font-size:18px}.card{background:#fff;border:1px solid #e6e9ee;border-radius:8px}' +
  // ★ sticky 表头三坑：border-collapse:collapse 会错位 → separate；祖先 overflow:hidden 会废掉 sticky → 去掉；
  //   top 写死 52px 在窄面板（工具栏折行）必被盖 → JS 量实际高度写 --barh
  'table{width:100%;border-collapse:separate;border-spacing:0}th{background:#eef1f5;font-size:12px;text-align:left;padding:7px 10px;position:sticky;top:var(--barh,53px);z-index:2}' +
  'th:first-child{border-top-left-radius:7px}th:last-child{border-top-right-radius:7px}' +
  'td{padding:6px 10px;border-bottom:1px solid #f0f2f5;font-size:13px}tr:hover td{background:#f6f9ff}' +
  '.bar2{height:8px;border-radius:4px;background:#e5e8ee;position:relative;min-width:90px}.bar2 i{position:absolute;left:0;top:0;bottom:0;border-radius:4px}' +
  '.pct{font-variant-numeric:tabular-nums;font-weight:600;width:56px}' +
  '.low{color:#b91c1c}.mid{color:#b7791f}.high{color:#047857}' +
  '.muted{color:#8a919b;font-size:11.5px}' +
  '@media(prefers-color-scheme:dark){body{background:#15171b;color:#d6d9de}.bar,.sum,.card{background:#1c1f24;border-color:#2c3036}select,input{background:#1c1f24;color:#e5e8ec;border-color:#3a4048}th{background:#23272e;color:#c8cdd4}td{border-color:#262b31}.bar2{background:#2c3036}}' +
  '</style></head><body>' +
  '<div class="hd"><h1>单队对战详情 · 我怕哪些队伍</h1><p>数据：全互打 ' +
  n +
  ' 队 × 每对 ' +
  runs +
  ' 场（双方都动，含控制/兵种克制/速度）；胜率 =（胜 + 平×0.5）/ 场次。</p>' +
  '<p>用法：选一支队 → 下面按「对你的胜率」从低到高列出全部对手，越靠上越克你。</p></div>' +
  '<div class="bar"><select id="pick"></select><input id="f" placeholder="在对手里搜…">' +
  '<button class="btn on" data-k="all">全部</button><button class="btn" data-k="lose">打不过（≤33%）</button><button class="btn" data-k="win">我压制（≥67%）</button></div>' +
  '<div class="wrap"><div class="sum" id="sum"></div><div class="card"><table><thead><tr><th>#</th><th>对手</th><th>它的胜率</th><th>我的胜率</th><th>战机</th></tr></thead><tbody id="tb"></tbody></table></div></div>' +
  '<script>const D=' +
  JSON.stringify(data) +
  ';' +
  'var ALPHA="0123456789ABCDEFG";var BUCKETS=D.buckets;var WDL=D.wdl;' +
  'function rateOf(c){return ALPHA.indexOf(c)/BUCKETS}' +
  'var sel=document.getElementById("pick"),f=document.getElementById("f"),tb=document.getElementById("tb"),sum=document.getElementById("sum");' +
  'D.teams.forEach(function(t,i){var o=document.createElement("option");o.value=i;o.textContent=(i+1)+". "+t[0]+"（"+t[1]+"）";sel.appendChild(o)});' +
  'var mode="all";' +
  'Array.prototype.forEach.call(document.querySelectorAll(".btn"),function(b){b.onclick=function(){mode=b.dataset.k;Array.prototype.forEach.call(document.querySelectorAll(".btn"),function(x){x.classList.toggle("on",x===b)});render()}});' +
  'function render(){var i=+sel.value;var row=D.rates[i];var list=[];' +
  'for(var j=0;j<row.length;j++){if(j===i)continue;var c=row[j];list.push({j:j,r:rateOf(c),c:c})}' +
  'list.sort(function(a,b){return b.r-a.r});' +
  'var lose=0,win=0;list.forEach(function(x){if(x.r>=2/3-1e-6)lose++;else if(x.r<=1/3+1e-6)win++});var draw=list.length-lose-win;' +
  'sum.innerHTML="<div>本队：<b>"+D.teams[i][0]+"</b></div><div>打不过 <b class=&quot;low&quot;>"+lose+"</b> 支</div><div>五五开 <b>"+draw+"</b> 支</div><div>我压制 <b class=&quot;high&quot;>"+win+"</b> 支</div>";' +
  'var q=f.value.trim().toLowerCase();var shown=list.filter(function(x){if(q&&D.teams[x.j][0].toLowerCase().indexOf(q)<0&&D.teams[x.j][1].indexOf(q)<0)return false;if(mode==="lose")return x.r>=2/3-1e-6;if(mode==="win")return x.r<=1/3+1e-6;return true});' +
  'tb.innerHTML=shown.map(function(x,k){var pct=x.r*100;var cls=x.r>=2/3?"low":x.r<=1/3?"high":"mid";var mine=100-pct;var col=x.r>=2/3?"#ef4444":x.r<=1/3?"#10b981":"#f59e0b";return "<tr><td class=\'muted\'>"+(k+1)+"</td><td><b>"+D.teams[x.j][0]+"</b> <span class=\'muted\'>"+D.teams[x.j][1]+"</span></td><td><div class=\'pct "+cls+"\'>"+pct.toFixed(0)+"%</div><div class=\'bar2\'><i style=\'width:"+pct+"%;background:"+col+"\'></i></div></td><td class=\'pct\'>"+mine.toFixed(0)+"%</td><td class=\'muted\'>"+WDL[x.c]+"</td></tr>"}).join("")}' +
  'sel.onchange=render;f.oninput=render;render();' +
  'var bar=document.querySelector(".bar");function setBarH(){document.documentElement.style.setProperty("--barh",(bar.offsetHeight+1)+"px")}window.addEventListener("resize",setBarH);setBarH();' +
  '</scr' +
  'ipt></body></html>';

fs.writeFileSync(OUT, html, 'utf8');
console.log('written', OUT, '| teams', n, '| size', (html.length / 1024).toFixed(0) + 'KB');
