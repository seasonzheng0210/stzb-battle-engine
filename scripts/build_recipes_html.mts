/**
 * 配方档案页（`npm run teams:html`）
 * ---------------------------------------------------------------------------
 * 把 `web/data/teams/recipes.json` 渲染成一页能翻的东西：
 *   · 按**攻略**分组（用户要的「每篇攻略出对应的队伍」）
 *   · 每支配方摊开三格：武将 + 战法（core 实心 / normal 空心）+ 下替 + 平替
 *   · 原文证据、克制、已知 bug 直接贴在卡片里
 *   · 顶部能筛：体系 / 结构（有下替·有平替·有核心）/ 关键词
 */
import { readFileSync, writeFileSync } from 'node:fs';

import { HEROES } from '../web/heroes';
import { SKILL_REGISTRY } from '../src/data/skills';

const OUT = 'C:/Users/Administrator/WorkBuddy/2026-07-30-20-07-34/配方库-2026-11.html';

interface SkillRef {
  name: string;
  ids: string[];
  peer?: Array<{ name: string; ids: string[]; kind?: string }>;
}
interface HeroAlt {
  name: string;
  ids: string[];
  kind: 'peer' | 'downgrade';
  rank?: number;
  cond?: string;
  note?: string;
}
interface Slot {
  pos: string;
  hero: { name: string; ids: string[] };
  skills: SkillRef[];
  skillPick?: number;
  heroAlt?: HeroAlt[];
  points?: string;
  troop?: string;
  traits?: string[];
  treasure?: { name: string; affix?: string };
  chenshou?: string;
}
interface Recipe {
  id: string;
  lineupKey: string;
  guideIds: string[];
  name: string;
  system: string;
  tier?: string;
  derivedFrom?: string;
  supersededBy?: string;
  slots: Slot[];
  notes?: string[];
  evidence?: string;
  weakness?: string[];
  caveat?: string[];
}
interface Guide {
  title: string;
  url?: string;
  site?: string;
  date?: string;
}
interface Store {
  guides: Record<string, Guide>;
  recipes: Recipe[];
}

const store = JSON.parse(readFileSync('web/data/teams/recipes.json', 'utf8')) as Store;

/**
 * 队名去重：`lineups` 里同一篇攻略下常有十几支都叫「灵帝队」，
 * 卡片并列时完全认不出是哪支。重名的在标题后补上三将名。
 */
const nameCount = new Map<string, number>();
for (const r of store.recipes) nameCount.set(r.name, (nameCount.get(r.name) ?? 0) + 1);

const heroName = new Map<string, string>(
  (HEROES as Array<Record<string, unknown>>).map((h) => [String(h.id), String(h.name ?? '')]),
);
const skillName = new Map<string, string>(
  Object.entries(SKILL_REGISTRY as unknown as Record<string, { name?: string }>).map(([k, v]) => [k, String(v?.name ?? k)]),
);

const esc = (s: unknown): string =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/* ---------- 统计 ---------- */
const stat = {
  recipes: store.recipes.length,
  guides: Object.keys(store.guides).length,
  guided: 0,
  peer: 0,
  heroAlt: 0,
  fallback: 0,
  withEvidence: 0,
};
for (const r of store.recipes) {
  if (r.tier === 'fallback') stat.fallback += 1;
  if (r.evidence) stat.withEvidence += 1;
  for (const s of r.slots) {
    for (const sk of s.skills) stat.peer += sk.peer?.length ?? 0;
    stat.heroAlt += s.heroAlt?.length ?? 0;
  }
}

/* ---------- 按攻略分组 ---------- */
const byGuide = new Map<string, Recipe[]>();
for (const r of store.recipes) {
  const gid = r.guideIds[0] ?? '_none';
  const arr = byGuide.get(gid) ?? [];
  arr.push(r);
  byGuide.set(gid, arr);
}
// 带原文证据的篇目排前面（那是手写精修过的），再按配方数
const evCount = (rs: Recipe[]): number => rs.filter((r) => r.evidence).length;
const guideOrder = [...byGuide.entries()].sort(
  (a, b) => evCount(b[1]) - evCount(a[1]) || b[1].length - a[1].length,
);

/* ---------- 渲染 ---------- */
// 攻略层口径：多少篇带原文链接（不能拿「有链接的配方数」冒充篇数）
stat.guided = Object.values(store.guides).filter((g) => g.url).length;

const systems = [...new Set(store.recipes.map((r) => r.system))].sort();

function skillChip(sk: SkillRef, pos: string): string {
  const peers = sk.peer ?? [];
  let h = `<span class="sk" data-sk="${esc(sk.name)}" data-tip-pos="${esc(pos)}">${esc(sk.name)}</span>`;
  if (peers.length) {
    h +=
      '<span class="peers">⇄ ' +
      peers.map((p) => `<span class="sk peer" data-sk="${esc(p.name)}">${esc(p.name)}</span>`).join('') +
      '</span>';
  }
  return h;
}

function renderSlot(s: Slot): string {
  const alts = (s.heroAlt ?? []).slice().sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));
  const pool = s.skillPick && s.skillPick < s.skills.length ? ` <span class="pool">${s.skills.length} 选 ${s.skillPick}</span>` : '';
  const altHtml = alts.length
    ? '<div class="alts">' +
      alts
        .map((a) => {
          const tag = a.kind === 'downgrade' ? '↓' : '⇄';
          const cls = a.kind === 'downgrade' ? 'down' : 'peer';
          const why = [a.cond, a.note].filter(Boolean).join('；');
          return `<span class="alt ${cls}" title="${esc(why)}"><b>${tag}</b>${esc(a.name)}${why ? `<i>${esc(why)}</i>` : ''}</span>`;
        })
        .join('') +
      '</div>'
    : '';
  // 养成配置：加点 / 兵种·特性 / 宝物·词条 / 陈寿 —— 原文有才显示
  const gear: string[] = [];
  if (s.points) gear.push(`<span class="g pt" title="加点">${esc(s.points)}</span>`);
  if (s.troop) {
    const tr = s.traits?.length ? `<i>${esc(s.traits.join('·'))}</i>` : '';
    gear.push(`<span class="g tp" title="兵种 / 特性">${esc(s.troop)}${tr}</span>`);
  } else if (s.traits?.length) {
    // 只给了兵种特性、没给兵种名（配图这类）—— 单独显示，别丢
    gear.push(`<span class="g tp" title="兵种特性">特性<i>${esc(s.traits.join('·'))}</i></span>`);
  }
  if (s.treasure) {
    const af = s.treasure.affix ? `<i>${esc(s.treasure.affix)}</i>` : '';
    gear.push(`<span class="g tv" title="宝物 / 词条">${esc(s.treasure.name)}${af}</span>`);
  }
  if (s.chenshou) gear.push(`<span class="g cs" title="陈寿典籍">${esc(s.chenshou)}</span>`);
  const gearHtml = gear.length ? `<div class="gear">${gear.join('')}</div>` : '';
  return `<div class="slot">
    <span class="pos">${esc(s.pos)}</span>
    <span class="hero" data-hero="${esc(s.hero.name)}">${esc(s.hero.name)}</span>
    <span class="sks">${s.skills.map((k) => skillChip(k, s.pos)).join('')}</span>${pool}
    ${altHtml}
    ${gearHtml}
  </div>`;
}

function renderRecipe(r: Recipe): string {
  const badges: string[] = [
    r.system === '未标体系' ? '<span class="sys dim">未标体系</span>' : `<span class="sys">${esc(r.system)}</span>`,
  ];
  if (r.tier === 'fallback') badges.push('<span class="tag fb">下替版</span>');
  if (r.supersededBy) badges.push('<span class="tag sup">已被更优版取代</span>');
  const hasAlt = r.slots.some((s) => s.heroAlt?.length);
  const hasPeer = r.slots.some((s) => s.skills.some((k) => k.peer?.length));
  const attrs = [
    `data-sys="${esc(r.system)}"`,
    `data-alt="${hasAlt ? 1 : 0}"`,
    `data-peer="${hasPeer ? 1 : 0}"`,
    `data-ev="${r.evidence ? 1 : 0}"`,
    `data-text="${esc([r.name, r.system, ...r.slots.map((s) => s.hero.name), ...r.slots.flatMap((s) => s.skills.map((k) => k.name))].join(' ')).toLowerCase()}"`,
  ].join(' ');
  const trio = r.slots.map((s) => s.hero.name).join('·');
  const title = (nameCount.get(r.name) ?? 0) > 1 ? `${r.name}（${trio}）` : r.name;
  return `<article class="rc" ${attrs}>
    <header><h3>${esc(title)}</h3>${badges.join('')}</header>
    ${r.slots.map(renderSlot).join('')}
    ${
      r.guideIds.length > 1
        ? `<div class="also">另见：${r.guideIds
            .slice(1)
            .map((g) => esc(store.guides[g]?.title ?? g))
            .join(' / ')}</div>`
        : ''
    }
    ${r.evidence ? `<div class="ev">原文：${esc(r.evidence)}</div>` : ''}
    ${r.weakness?.length ? `<div class="weak">被克制：${esc(r.weakness.join(' · '))}</div>` : ''}
    ${r.caveat?.length ? `<div class="cav">注意：${esc(r.caveat.join(' · '))}</div>` : ''}
  </article>`;
}

const html = `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>配将配方库 · 2026-11</title>
<style>
:root{
  --bg:#f6f7f9;--card:#fff;--ink:#1b1f24;--dim:#6b7580;--line:#e3e7ec;
  --core:#c0392b;--corebg:#fdecea;--peer:#1a73e8;--peerbg:#e8f0fe;
  --down:#b26a00;--downbg:#fff4e0;--ok:#1e7d32;
}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.6 -apple-system,"Segoe UI","Microsoft YaHei",sans-serif}
header.top{position:sticky;top:0;z-index:20;background:#fff;border-bottom:1px solid var(--line);padding:10px 18px}
h1{font-size:16px;margin:0 0 6px}
.stat{color:var(--dim);font-size:12.5px;line-height:1.9}
.stat b{color:var(--ink);font-weight:600}
.bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px}
input[type=search]{flex:1;min-width:200px;padding:7px 10px;border:1px solid var(--line);border-radius:7px;font-size:13px;outline:none}
input[type=search]:focus{border-color:var(--peer)}
select{padding:7px 8px;border:1px solid var(--line);border-radius:7px;font-size:13px;background:#fff}
.chk{display:inline-flex;align-items:center;gap:5px;font-size:13px;color:var(--dim);cursor:pointer;user-select:none;padding:5px 9px;border:1px solid var(--line);border-radius:7px;background:#fff}
.chk input{margin:0;accent-color:var(--peer)}
main{padding:16px 18px 80px;max-width:1180px;margin:0 auto}
section.g{margin:0 0 26px;background:var(--card);border:1px solid var(--line);border-radius:12px;overflow:hidden}
.ghead{display:flex;gap:10px;align-items:baseline;padding:12px 16px;background:#fbfcfd;border-bottom:1px solid var(--line)}
.ghead h2{font-size:14.5px;margin:0;flex:1;font-weight:600}
.ghead .n{font-size:12px;color:var(--dim);white-space:nowrap}
.ghead a{font-size:12px;color:var(--peer);text-decoration:none;white-space:nowrap}
.ghead a:hover{text-decoration:underline}
.ghead .nolink{font-size:12px;color:#c0392b;white-space:nowrap}
.body{padding:12px 16px;display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(430px,1fr))}
.rc{border:1px solid var(--line);border-radius:10px;padding:10px 12px;background:#fff}
.rc:hover{border-color:#c8d3e0}
.rc header{display:flex;gap:7px;align-items:center;flex-wrap:wrap;margin-bottom:7px}
.rc h3{font-size:13.5px;margin:0;flex:1;font-weight:600;min-width:120px}
.sys{font-size:11px;color:var(--dim);border:1px solid var(--line);border-radius:5px;padding:1px 6px}
.sys.dim{opacity:.5}
.tag{font-size:11px;border-radius:5px;padding:1px 6px}
.tag.fb{color:var(--down);background:var(--downbg)}
.tag.sup{color:#6a1b9a;background:#f3e5f5}
.slot{display:flex;gap:7px;align-items:flex-start;padding:3px 0;flex-wrap:wrap}
.pos{font-size:11px;color:#fff;background:#9aa5b1;border-radius:4px;padding:1px 5px;flex:none;margin-top:2px}
.gear{display:flex;gap:4px;flex-wrap:wrap;width:100%;margin:2px 0 0 0}
.g{font-size:10.5px;border-radius:4px;padding:0 5px;line-height:1.65;white-space:nowrap}
.g i{font-style:normal;opacity:.75;margin-left:2px}
.g.pt{color:#0b5fa5;background:#e8f2fe}
.g.tp{color:#0b7a3b;background:#e6f6ec}
.g.tv{color:#8a5a00;background:#fdf3e3}
.g.cs{color:#6b4fd8;background:#f3f0ff}
.hero{font-weight:600;font-size:13px;min-width:62px}
.sks{display:flex;gap:4px;flex-wrap:wrap;align-items:center}
.sk{font-size:12px;border:1px solid var(--line);border-radius:5px;padding:1px 6px;background:#fafbfc;cursor:help}
.sk.peer{color:var(--peer);border-color:#c6d8f7;background:var(--peerbg)}
.peers{font-size:11px;color:var(--peer);display:inline-flex;gap:3px;align-items:center;flex-wrap:wrap}
.pool{font-size:11px;color:var(--dim);background:#f1f3f5;border-radius:4px;padding:1px 5px}
.alts{flex-basis:100%;display:flex;gap:5px;flex-wrap:wrap;margin:2px 0 0 0;padding-left:0}
.alt{font-size:11.5px;border-radius:5px;padding:1px 6px;border:1px dashed}
.alt.peer{color:var(--peer);border-color:#c6d8f7;background:#f7faff}
.alt.down{color:var(--down);border-color:#f0d3a0;background:var(--downbg)}
.alt b{margin-right:3px}
.alt i{font-style:normal;color:var(--dim);margin-left:4px;font-size:11px}
.ev{margin-top:7px;font-size:11.5px;color:#44505c;background:#f8f9fb;border-left:3px solid #d7dee6;padding:5px 8px;border-radius:0 5px 5px 0}
.weak{margin-top:5px;font-size:11.5px;color:var(--down)}
.also{margin-top:6px;font-size:11px;color:var(--dim)}
.cav{margin-top:5px;font-size:11.5px;color:#a33}
#tip{position:fixed;z-index:99;max-width:320px;background:#1f2530;color:#fff;font-size:12px;line-height:1.6;padding:8px 10px;border-radius:7px;pointer-events:none;opacity:0;transition:opacity .12s}
#tip.on{opacity:1}
#tip b{color:#ffd479}
.empty{padding:40px;text-align:center;color:var(--dim)}
.hide{display:none!important}
</style></head><body>
<header class="top">
  <h1>配将配方库 · 按攻略组织</h1>
  <div class="stat">
    攻略 <b>${stat.guides}</b> 篇（带原文链接 <b>${stat.guided}</b> 篇）· 配方 <b>${stat.recipes}</b> 条 · 三将骨架 <b>${new Set(store.recipes.map((r) => r.lineupKey)).size}</b> 组
    · 战法平替 <b>${stat.peer}</b> 条 · 武将替换 <b>${stat.heroAlt}</b> 条 · 带原文摘句 <b>${stat.withEvidence}</b> 条
  </div>
  <div class="bar">
    <input type="search" id="q" placeholder="搜队伍 / 武将 / 战法…">
    <select id="sys"><option value="">全部体系</option>${systems.map((s) => `<option>${esc(s)}</option>`).join('')}</select>
    <label class="chk"><input type="checkbox" id="fAlt">有武将替换</label>
    <label class="chk"><input type="checkbox" id="fPeer">有战法平替</label>
    <label class="chk"><input type="checkbox" id="fEv">有原文摘句</label>
  </div>
</header>
<main id="main">
${guideOrder
  .map(([gid, rs]) => {
    const g = store.guides[gid];
    const title = g?.title ?? gid;
    const link = g?.url
      ? `<a href="${esc(g.url)}" target="_blank" rel="noopener">原文 ↗</a>`
      : '<span class="nolink">无原文链接</span>';
    return `<section class="g" data-g="${esc(gid)}">
      <div class="ghead"><h2>${esc(title)}</h2><span class="n">${rs.length} 支</span>${link}</div>
      <div class="body">${rs.map(renderRecipe).join('')}</div>
    </section>`;
  })
  .join('')}
  <div class="empty hide" id="empty">没有匹配的配方</div>
</main>
<div id="tip"></div>
<script>
const $ = (s) => document.querySelector(s);
const tip = $('#tip');

/* 悬浮说明：核心战法为什么是核心 / 替代的依据 */
document.addEventListener('mouseover', (e) => {
  const el = e.target.closest('[data-why],[data-hero],.alt');
  if (!el) return;
  let html = '';
  if (el.dataset.why) html = '<b>' + el.dataset.sk + '</b><br>' + el.dataset.why;
  else if (el.dataset.hero) html = '<b>' + el.dataset.hero + '</b>（武将位）';
  else if (el.classList.contains('alt')) html = el.innerHTML.replace(/<i>/g, '<br><span style="opacity:.75">').replace(/<\\/i>/g, '</span>');
  if (!html) return;
  tip.innerHTML = html;
  tip.classList.add('on');
});
document.addEventListener('mousemove', (e) => {
  if (!tip.classList.contains('on')) return;
  const pad = 14;
  let x = e.clientX + pad, y = e.clientY + pad;
  const r = tip.getBoundingClientRect();
  if (x + r.width > innerWidth - 8) x = e.clientX - r.width - pad;
  if (y + r.height > innerHeight - 8) y = e.clientY - r.height - pad;
  tip.style.left = x + 'px';
  tip.style.top = y + 'px';
});
document.addEventListener('mouseout', (e) => {
  if (e.target.closest('[data-why],[data-hero],.alt')) tip.classList.remove('on');
});

/* 筛选 */
function apply() {
  const q = $('#q').value.trim().toLowerCase();
  const sys = $('#sys').value;
  const fAlt = $('#fAlt').checked;
  const fPeer = $('#fPeer').checked;
  const fEv = $('#fEv').checked;
  let shown = 0;
  for (const sec of document.querySelectorAll('section.g')) {
    let visible = 0;
    for (const rc of sec.querySelectorAll('.rc')) {
      const okQ = !q || rc.dataset.text.includes(q);
      const okSys = !sys || rc.dataset.sys === sys;
      const okAlt = !fAlt || rc.dataset.alt === '1';
      const okPeer = !fPeer || rc.dataset.peer === '1';
      const okEv = !fEv || rc.dataset.ev === '1';
      const ok = okQ && okSys && okAlt && okPeer && okEv;
      rc.classList.toggle('hide', !ok);
      if (ok) visible++;
    }
    sec.classList.toggle('hide', visible === 0);
    sec.querySelector('.n').textContent = visible + ' / ' + sec.querySelectorAll('.rc').length + ' 支';
    shown += visible;
  }
  $('#empty').classList.toggle('hide', shown > 0);
}
for (const id of ['#q', '#sys', '#fAlt', '#fPeer', '#fEv']) $(id).addEventListener('input', apply);
document.title = 'PROBE:' + JSON.stringify({ recipes: document.querySelectorAll('.rc').length, guides: document.querySelectorAll('section.g').length, peer: document.querySelectorAll('.sk.peer').length, alt: document.querySelectorAll('.alt').length, hollow: [...document.querySelectorAll('.rc')].filter((x) => x.querySelectorAll('.sk').length === 0).length });
</script>
</body></html>`;

writeFileSync(OUT, html, 'utf8');
console.log('已生成：', OUT);
console.log(
  `攻略 ${stat.guides} 篇 / 配方 ${stat.recipes} 条 / 战法平替 ${stat.peer} 条 / 武将替换 ${stat.heroAlt} 条 / 带原文摘句 ${stat.withEvidence} 条`,
);
