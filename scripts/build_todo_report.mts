/**
 * 生成「下一步待办汇报」页（`待办汇报-2026-11.html`）。
 *
 * 四块内容：
 *   1. 读图待办（还没逐张读的篇目，带疑似阵容图缩略图 + 原文链接）
 *   2. 数据缺口（战法不足 / 替换没抠准 / 同队重复 / 养成字段覆盖率）
 *   3. 三个需要拍板的决策
 *   4. 历史遗留（无原文链接的攻略、超 10C 阵容）
 *
 * 全部条目可勾选/单选，底部固定条汇总选择，可一键复制成 Markdown 或下载 JSON。
 * 选择存 localStorage，刷新不丢。
 */
import { readFileSync, writeFileSync } from 'node:fs';

const OUT = 'C:/Users/Administrator/WorkBuddy/2026-07-30-20-07-34/待办汇报-2026-11.html';

interface Passer { i: number; u: string }
interface ScreenItem { url: string; title: string; total: number; passers: Passer[] }

const screen = (JSON.parse(readFileSync('web/data/guides/image_screen.json', 'utf8')) as { items: Record<string, ScreenItem> }).items;
const recipesJson = JSON.parse(readFileSync('web/data/teams/recipes.json', 'utf8')) as {
  guides: Record<string, { title: string; url?: string }>;
  recipes: Array<{ id: string; name: string; guideIds?: string[]; slots: Array<{ pos: string; hero: { name: string }; skills: Array<{ name: string }> }> }>;
};

/** 已处理过的篇目（与 build_image_audit.mts 保持一致） */
const DONE = new Set([
  '69806a1cda83e478e4c3986b', '6aa3651ff192995fa95868e0', '69c13dc76e1494131b09469a', '6a9e0d1ed2dde77a468ceca8',
  '69d8c706fc3da47aaaa1b3df', '6a3fb388f544525bbbc6dfdd', '69b04b33a242087314d41a21', '69e61a7f42d7e97707fd06cb',
  '6a1d4b159008b014f1060fe8', '6a3fd3a0277cee393a5347e8', '694695968cd97376bd860d8b', '6914e8dfe36fb9669dd19e0b',
  // 已核为「无阵容图 / 开荒 / 宝物格空」
  '6a1461166793b91fb5eb679c', '695a65894e32d25fb924fdb2', '698bcdc02390780cbbe08838',
  '695e39499f791f0c45efa8b5', '6a26d716ccb10e678755094e', '69e63c6142d7e97707fd41e3',
  '69b43c6e1516e64182d26355', '698dae25d2d4bb4b22bb89b8', '69c23804a7ad6863b7d80bed',
]);

const TIER1 = new Set(['69ba8daa1516e64182d49397', '6a132dda4581b403a85c30fa', '693b0cee2867b86da7817de0', '6a66f50a7443aa4da4b19dea', '6a6f418025d3fa6f7794c7f8', '69241dd7ac84ad52f7112a3b']);

const todo = Object.entries(screen)
  .filter(([id, v]) => v.total > 0 && v.passers.length && !DONE.has(id))
  .map(([id, v]) => ({ id, ...v }))
  .sort((a, b) => b.passers.length - a.passers.length);

const tierOf = (id: string, n: number): 1 | 2 | 3 => (TIER1.has(id) ? 1 : n >= 4 ? 2 : 3);

/** 养成字段覆盖率 */
let slots = 0, tp = 0, tr = 0, tb = 0, tc = 0;
for (const r of recipesJson.recipes) {
  for (const s of r.slots as unknown as Array<{ points?: string; troop?: string; traits?: string[]; treasure?: unknown; chenshou?: string }>) {
    slots++;
    if (s.points) tp++;
    if (s.troop || (s.traits && s.traits.length)) tr++;
    if (s.treasure) tb++;
    if (s.chenshou) tc++;
  }
}

/** 被引用但没原文链接的攻略 */
const noUrl = Object.entries(recipesJson.guides)
  .filter(([, g]) => !g.url)
  .map(([id, g]) => ({ id, title: g.title, used: recipesJson.recipes.filter((r) => (r.guideIds ?? []).includes(id)).length }))
  .filter((x) => x.used > 0)
  .sort((a, b) => b.used - a.used);

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const thumb = (u: string): string => `${u}${u.includes('?') ? '&' : '?'}imageView&thumbnail=300x300`;
const pct = (n: number): string => `${Math.round((n / slots) * 100)}%`;

const tierBadge = (t: number): string =>
  t === 1 ? '<b class="t1">一档</b>' : t === 2 ? '<b class="t2">二档</b>' : '<b class="t3">三档</b>';

const todoRows = todo
  .map((it) => {
    const t = tierOf(it.id, it.passers.length);
    const imgs = it.passers
      .slice(0, 4)
      .map((p) => `<a href="${esc(p.u)}" target="_blank" rel="noopener" title="第 ${p.i + 1} 张"><img src="${esc(thumb(p.u))}" loading="lazy" referrerpolicy="no-referrer" alt=""></a>`)
      .join('');
    return `<article class="item" data-t="${t}">
  <label class="pick"><input type="checkbox" data-k="read:${it.id}" data-txt="读图：${esc(it.title.replace(/_来自大神.*$/, ''))}"><span></span></label>
  <div class="body">
    <div class="hd">${tierBadge(t)}<a href="${esc(it.url)}" target="_blank" rel="noopener">${esc(it.title.replace(/_来自大神.*$/, ''))}</a>
      <span class="meta">共 ${it.total} 张 · 疑似阵容图 ${it.passers.length} 张</span></div>
    <div class="imgs">${imgs}</div>
  </div>
</article>`;
  })
  .join('\n');

const gapRows = [
  {
    k: 'gap:skill',
    t: '战法不足 2 格',
    stat: '0 条',
    ok: true,
    desc: '上一轮报的 2 条（吴弓·甘宁 孙尚香下替、百战·袁术 刘备下替）已随构建的「队内重复战法自动去除」消失，现在 191 条配方每格都满 2 本。',
  },
  {
    k: 'gap:alt',
    t: '替换没抠准 2 条',
    stat: '2 条',
    ok: false,
    desc: '<code>chengyu_weizhi</code> 的下替写着「四星郭嘉」，库里没有这张卡；<code>y2026_leishi_pangliuma</code> 写着「庞统深谋」，既不是武将也不是战法（应该是「庞统 + 深谋远虑」被粘在一起）。',
  },
  {
    k: 'gap:dup',
    t: '队内战法重复（源数据笔误）',
    stat: '构建时自动修 3 处',
    ok: true,
    desc: '同一队两格带同一本战法，构建脚本会去掉后一格。源数据仍在错，建议按构建日志回改源文件，避免下次又被改一次。',
  },
  {
    k: 'gap:gear',
    t: '养成字段覆盖率',
    stat: `加点 ${tp} / 特性 ${tr} / 宝物 ${tb} / 陈寿 ${tc}（共 ${slots} 格）`,
    ok: false,
    desc: `加点 ${pct(tp)}、兵种特性 ${pct(tr)}、宝物 ${pct(tb)}、<b>陈寿 ${pct(tc)}（几乎空白）</b>。配图里读不到陈寿，只能从文字攻略补。`,
  },
]
  .map(
    (g) => `<article class="item gap${g.ok ? ' done' : ''}">
  <label class="pick"><input type="checkbox" data-k="${g.k}" data-txt="处理：${esc(g.t)}" ${g.ok ? 'disabled' : ''}><span></span></label>
  <div class="body">
    <div class="hd">${g.ok ? '<b class="ok">已收口</b>' : '<b class="need">待修</b>'}<strong>${esc(g.t)}</strong><span class="meta">${esc(g.stat)}</span></div>
    <div class="desc">${g.desc}</div>
  </div>
</article>`,
  )
  .join('\n');

const legacyRows = [
  ...noUrl.map(
    (g) => `<article class="item small">
  <label class="pick"><input type="checkbox" data-k="url:${g.id}" data-txt="补原文：${esc(g.title)}"><span></span></label>
  <div class="body"><div class="hd"><strong>${esc(g.title)}</strong><span class="meta">被 ${g.used} 条配方引用 · 无原文链接</span></div></div>
</article>`,
  ),
  `<article class="item small">
  <label class="pick"><input type="checkbox" data-k="cost:2" data-txt="处理超 10C：太监队肉控（刘备下替）11.5C、蔡文姬下替 10.5C"><span></span></label>
  <div class="body"><div class="hd"><strong>超 10C 阵容 2 支</strong><span class="meta">太监队·肉控版（刘备下替）11.5C ｜ 太监队·蔡文姬回血反击（SP蔡文姬下替）10.5C</span></div>
  <div class="desc">引擎有 10C 上限，这两支永远选不上。要么删，要么把下替位换成低 C 武将。</div></div>
</article>`,
].join('\n');

const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>待办汇报</title>
<style>
:root{color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;padding:22px 26px 120px;background:#14151a;color:#dfe3ea;font:14px/1.62 -apple-system,"Segoe UI","Microsoft YaHei",sans-serif}
h1{font-size:20px;margin:0 0 4px}
h2{font-size:15px;margin:26px 0 10px;padding-left:9px;border-left:3px solid #5570a5}
.sub{color:#9aa3b2;font-size:13px;margin-bottom:6px}
.item{display:flex;gap:12px;border:1px solid #2a2e38;border-radius:10px;padding:10px 12px;margin-bottom:9px;background:#1b1d23;align-items:flex-start}
.item.done{opacity:.62}
.item.small{padding:8px 12px}
.body{flex:1;min-width:0}
.hd{display:flex;align-items:center;gap:9px;flex-wrap:wrap}
.hd a{color:#9fc7ff;text-decoration:none;font-weight:600}
.hd a:hover{text-decoration:underline}
.meta{color:#8b93a1;font-size:12px}
.desc{color:#a9b2c0;font-size:12.5px;margin-top:5px}
.desc code{background:#22252d;padding:1px 5px;border-radius:4px;font-size:11.5px;color:#c9d4e8}
.imgs{display:flex;gap:6px;margin-top:8px;overflow-x:auto}
.imgs img{height:96px;border-radius:6px;border:1px solid #2e333d;background:#000;display:block}
b.t1{color:#f0a35e;border:1px solid #7a4a1e;background:#2b2016;padding:0 7px;border-radius:999px;font-size:11px;font-weight:600}
b.t2{color:#8fb8ff;border:1px solid #2f4a7a;background:#171f2b;padding:0 7px;border-radius:999px;font-size:11px;font-weight:600}
b.t3{color:#9aa3b2;border:1px solid #3a3f4a;background:#1c1f25;padding:0 7px;border-radius:999px;font-size:11px;font-weight:600}
b.ok{color:#7dcf8a;border:1px solid #2f6b3d;background:#1d2b21;padding:0 7px;border-radius:999px;font-size:11px}
b.need{color:#e0a3a3;border:1px solid #6b3535;background:#2b1d1d;padding:0 7px;border-radius:999px;font-size:11px}
.pick{display:flex;align-items:center;padding-top:2px}
.pick input{appearance:none;width:17px;height:17px;border:1.5px solid #4a5160;border-radius:4px;background:#15171c;cursor:pointer;position:relative}
.pick input:checked{background:#3f6fd8;border-color:#3f6fd8}
.pick input:checked::after{content:"";position:absolute;left:5px;top:1px;width:4px;height:9px;border:2px solid #fff;border-top:0;border-left:0;transform:rotate(42deg)}
.pick input:disabled{cursor:not-allowed;opacity:.35}
.dec{border:1px solid #2a2e38;border-radius:10px;padding:12px 14px;margin-bottom:10px;background:#1b1d23}
.dec h3{font-size:13.5px;margin:0 0 8px;color:#cfd6e2}
.dec label{display:block;padding:6px 0;color:#b9c2d0;font-size:13px;cursor:pointer}
.dec label input{margin-right:8px;accent-color:#3f6fd8}
.dec .rec{color:#7dcf8a;font-size:11.5px;border:1px solid #2f6b3d;background:#1d2b21;padding:0 6px;border-radius:999px;margin-left:6px}
.tools{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 0}
.tools button{background:#22242b;color:#cfd6e2;border:1px solid #333845;border-radius:8px;padding:5px 12px;cursor:pointer;font-size:12.5px}
.tools button:hover{border-color:#5570a5}
#bar{position:fixed;left:0;right:0;bottom:0;background:#1a1c22f2;border-top:1px solid #2d323d;padding:10px 26px;display:flex;align-items:center;gap:12px;backdrop-filter:blur(6px)}
#bar .n{color:#f0c674;font-weight:700}
#bar button{background:#3b4a6b;color:#fff;border:1px solid #5570a5;border-radius:8px;padding:7px 16px;cursor:pointer;font-size:13px}
#bar .ghost{background:#22242b;color:#cfd6e2;border-color:#333845}
#toast{position:fixed;right:22px;bottom:70px;background:#2b6b3d;color:#fff;padding:8px 14px;border-radius:8px;font-size:13px;opacity:0;transition:.25s;pointer-events:none}
#toast.on{opacity:1}
</style>
<h1>下一步待办 · 你勾我执行</h1>
<div class="sub">配方库现状：<b>191 条</b>配方 / 573 格 ｜ 加点 ${tp}、兵种特性 ${tr}、宝物 ${tb}、陈寿 ${tc} ｜ 95 篇攻略：已读 12、待读 ${todo.length}、开荒跳过 5、宝物格空 1、无阵容图 39</div>
<div class="sub" style="color:#6f7784">勾选后点右下「复制选择结果」，把这一段贴回来我就照着做；也可以直接下载 JSON。</div>

<h2>一、读图待办（${todo.length} 篇）</h2>
<div class="tools">
  <button data-sel="t1">全选一档</button>
  <button data-sel="all">全选</button>
  <button data-sel="none">清空</button>
</div>
${todoRows}

<h2>二、数据缺口（4 项）</h2>
${gapRows}

<h2>三、要你拍板的三件事</h2>
<div class="dec">
  <h3>1. 同三将、不同战法，要不要全留？</h3>
  <label><input type="radio" name="dup" value="留全部" data-txt="决策·重名：战法不同全部保留" checked>全部保留（现状）<span class="rec">现状</span></label>
  <label><input type="radio" name="dup" value="只留最强" data-txt="决策·重名：同三将只留一套，其余转平替">同三将只留一套，其余写进「战法平替」</label>
  <label><input type="radio" name="dup" value="按出处分" data-txt="决策·重名：按出处分，同攻略内去重">同一篇攻略内去重，跨攻略保留</label>
</div>
<div class="dec">
  <h3>2. 图里没有「兵种」，要不要用特性反推补上？</h3>
  <label><input type="radio" name="troop" value="反推" data-txt="决策·兵种：用特性反推自动补" >用特性反推自动补（会引入推断误差）</label>
  <label><input type="radio" name="troop" value="留空" data-txt="决策·兵种：留空，只写特性" checked>留空，只写特性<span class="rec">最稳</span></label>
  <label><input type="radio" name="troop" value="只补齐" data-txt="决策·兵种：只给能唯一反推的补">只在能唯一反推时补，多解就留空</label>
</div>
<div class="dec">
  <h3>3. 新队伍怎么命名？</h3>
  <label><input type="radio" name="name" value="拼接" data-txt="决策·命名：保持武将拼接名" checked>「荀彧·司马懿·朱儁法刀」（现状）<span class="rec">现状</span></label>
  <label><input type="radio" name="name" value="原名" data-txt="决策·命名：改用攻略原名">用攻略里的原名（如「七大法刀·第三刀」）</label>
  <label><input type="radio" name="name" value="体系+序号" data-txt="决策·命名：体系+序号">体系 + 序号（法刀-01、法刀-02…）</label>
</div>

<h2>四、历史遗留（${noUrl.length} 篇无原文 + 2 支超 C）</h2>
${legacyRows}

<div id="bar">
  <span>已选 <span class="n" id="cnt">0</span> 项</span>
  <button id="copy">复制选择结果</button>
  <button class="ghost" id="dl">下载 JSON</button>
  <button class="ghost" id="clr">清空勾选</button>
</div>
<div id="toast">已复制</div>
<script>
const KEY='stzb_todo_v1';
const boxes=[...document.querySelectorAll('input[type=checkbox]:not(:disabled)')];
const radios=[...document.querySelectorAll('input[type=radio]')];
function save(){
  const s={cb:boxes.filter(b=>b.checked).map(b=>b.dataset.k),
           rd:radios.filter(r=>r.checked).map(r=>r.name+'='+r.value)};
  localStorage.setItem(KEY,JSON.stringify(s));
  document.getElementById('cnt').textContent=s.cb.length;
}
function load(){
  let s={cb:[],rd:[]};
  try{s=JSON.parse(localStorage.getItem(KEY))||s;}catch(e){}
  boxes.forEach(b=>b.checked=s.cb.includes(b.dataset.k));
  radios.forEach(r=>{ if(s.rd.includes(r.name+'='+r.value)) r.checked=true; });
  document.getElementById('cnt').textContent=boxes.filter(b=>b.checked).length;
}
boxes.forEach(b=>b.addEventListener('change',save));
radios.forEach(r=>r.addEventListener('change',save));
document.querySelectorAll('[data-sel]').forEach(btn=>btn.onclick=()=>{
  const m=btn.dataset.sel;
  boxes.forEach(b=>{
    const t=b.closest('.item')?.dataset.t;
    if(m==='all') b.checked=true;
    else if(m==='none') b.checked=false;
    else if(m==='t1') b.checked = t==='1' ? true : b.checked;
  });
  save();
});
function summary(){
  const items=[...boxes].filter(b=>b.checked).map(b=>b.dataset.txt);
  const dec=radios.filter(r=>r.checked).map(r=>r.dataset.txt);
  if(!items.length&&!dec.length) return '';
  let s='【待办选择】\\n';
  const read=items.filter(x=>x.startsWith('读图：'));
  if(read.length) s+='\\n读图（'+read.length+' 篇）：\\n'+read.map(x=>'- '+x.slice(3)).join('\\n')+'\\n';
  const rest=items.filter(x=>!x.startsWith('读图：'));
  if(rest.length) s+='\\n其他：\\n'+rest.map(x=>'- '+x).join('\\n')+'\\n';
  if(dec.length) s+='\\n决策：\\n'+dec.map(x=>'- '+x).join('\\n')+'\\n';
  return s;
}
document.getElementById('copy').onclick=async()=>{
  const t=summary(); if(!t){alert('还没勾选');return;}
  try{ await navigator.clipboard.writeText(t); }
  catch(e){ const ta=document.createElement('textarea'); ta.value=t; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
  const toast=document.getElementById('toast'); toast.classList.add('on'); setTimeout(()=>toast.classList.remove('on'),1400);
};
document.getElementById('dl').onclick=()=>{
  const data={checked:[...boxes].filter(b=>b.checked).map(b=>b.dataset.k),
    decisions:Object.fromEntries(radios.filter(r=>r.checked).map(r=>[r.name,r.value]))};
  const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='待办选择.json'; a.click();
};
document.getElementById('clr').onclick=()=>{ boxes.forEach(b=>b.checked=false); save(); };
load();
</script>
</html>`;

writeFileSync(OUT, html, 'utf8');
console.log(`已生成 ${OUT}\n待读 ${todo.length} 篇 / 无原文 ${noUrl.length} 篇 / 覆盖率 加点${tp} 特性${tr} 宝物${tb} 陈寿${tc}`);
