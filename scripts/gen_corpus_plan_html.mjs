/**
 * 语料队伍直配 · 玩家可读缺口清单 HTML
 * 数据：scripts/_out_agent/corpus_plan.json（corpus_plan.mts 产出，宁缺毋滥口径）
 * 用法：node scripts/gen_corpus_plan_html.mjs [corpus_plan.json] [输出.html]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const inPath = process.argv[2] ?? path.join(ROOT, 'scripts/_out_agent/corpus_plan.json');
const outPath = process.argv[3] ?? 'C:/Users/Administrator/WorkBuddy/2026-07-30-20-07-34/语料队伍直配-缺口清单-2026-12-04.html';

const o = JSON.parse(fs.readFileSync(inPath, 'utf8'));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ── B 类格级缺口重算（与 corpus_plan.mts 同口径）──
const bTeams = o.gradeB.map((b) => {
  const slots = b.slots.map((s) => {
    const chain = s.chain ?? [];
    const alts = s.alternatives ?? [];
    const skills = s.skills ?? [];
    const target = Math.min(2, chain.length + alts.length);
    const need = Math.max(0, target - skills.length);
    const cands = [...new Set([...chain, ...alts])].filter((n) => !skills.includes(n));
    return { ...s, target, need, cands };
  });
  const needTotal = slots.reduce((n, s) => n + (s.need ?? 0), 0);
  return { ...b, slots, needTotal: b.missingCount ?? needTotal };
});
bTeams.sort((a, b) => (a.needTotal - b.needTotal) || (b.missing?.length ?? 0) - (a.missing?.length ?? 0));

// ── 补书优先级：缺失候选战法出现在几支缺口队 ──
const candCount = new Map(); // name -> Set(teamName)
for (const b of bTeams) {
  for (const s of b.slots) {
    for (const c of s.cands) {
      if (!candCount.has(c)) candCount.set(c, new Set());
      candCount.get(c).add(b.name);
    }
  }
}
const candRank = [...candCount.entries()]
  .sort((a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0], 'zh'));

// ── 卡片渲染 ──
const needBadge = (n) => {
  const cls = n <= 2 ? 'b2' : n === 3 ? 'b3' : 'b4';
  return `<span class="badge ${cls}">补 ${n} 本解锁</span>`;
};
const skillChip = (n) => `<span class="chip ok">${esc(n)}</span>`;
const missChip = (s) => `<span class="chip miss">${esc(s)}</span>`;

const teamCards = bTeams.map((b) => {
  const slotHtml = b.slots
    .map((s) => {
      const have = (s.skills ?? []).length
        ? (s.skills ?? []).map(skillChip).join('')
        : '<span class="chip none">无战法</span>';
      const miss = s.need > 0
        ? ` <span class="gap">缺 ${s.need} 本 → ${s.cands.map(missChip).join(' 或 ')}` +
          (s.cands.length > s.need ? `（任选 ${s.need} 本）` : '') +
          (s.chain.length ? `<span class="src">语料档位：${esc(s.chain.join(' / '))}${s.alternatives?.length ? ` · 备选 ${esc(s.alternatives.join(' / '))}` : ''}</span>` : '') +
          '</span>'
        : '';
      return `<div class="slot"><span class="pos">${esc(s.pos)}</span><b>${esc(s.heroName)}</b>　${have}${miss}</div>`;
    })
    .join('');
  const heroMiss = (b.missingHeroes ?? []).length ? `<div class="heroMiss">缺将：${esc(b.missingHeroes.join('、'))}</div>` : '';
  return (
    `<div class="team"><div class="thead"><b>${esc(b.name)}</b>` +
    `<span class="meta">${esc(b.system || '未标')} · ${b.cost}C · 置信 ${esc(b.confidence ?? '—')}</span>` +
    needBadge(b.needTotal) +
    `</div>${slotHtml}${heroMiss}</div>`
  );
}).join('');

const candRows = candRank
  .map(([n, teams], i) => `<tr><td>${i + 1}</td><td><b>${esc(n)}</b></td><td class="wr">${teams.size} 支</td><td>${esc([...teams].join('、'))}</td></tr>`)
  .join('');

const orphanChips = (o.orphanSkills ?? []).map((n) => `<span class="chip orphan">${esc(n)}</span>`).join(' ');

const cRows = (o.gradeC ?? [])
  .map(
    (c) =>
      `<tr><td>${esc(c.name)}</td><td class="sys">${esc(c.system || '未标')}</td>` +
      `<td class="miss">${esc(c.missingHeroes?.join('、') || '—')}</td>` +
      `<td class="miss">${esc(c.missingSkills?.join('；') || '—')}</td></tr>`,
  )
  .join('');

const html =
  '<!DOCTYPE html><html lang="zh"><head><meta charset="utf-8"><title>语料队伍直配 · 缺口清单（' + esc(o.box) + '）</title><style>' +
  'body{font:14px/1.65 system-ui,"Microsoft YaHei",sans-serif;margin:0;background:#f5f6f8;color:#222}' +
  '.hd{background:#1f2937;color:#fff;padding:16px 24px}.hd h1{margin:0 0 6px;font-size:19px}.hd p{margin:2px 0;font-size:12.5px;opacity:.85}' +
  '.wrap{padding:16px 24px 60px;max-width:1100px}' +
  '.cards{display:flex;gap:12px;flex-wrap:wrap;margin:14px 0 20px}' +
  '.card{background:#fff;border-radius:10px;padding:14px 20px;box-shadow:0 1px 4px rgba(0,0,0,.07);min-width:150px;flex:1}' +
  '.card .n{font-size:26px;font-weight:700}.card .t{font-size:12.5px;color:#666}' +
  '.card.hot .n{color:#d93025}.card.mid .n{color:#e8a00f}.card.okk .n{color:#188038}' +
  'h2{font-size:16px;margin:26px 0 10px;padding-left:10px;border-left:4px solid #1f2937}' +
  '.note{font-size:12.5px;color:#666;margin:6px 0 10px}' +
  '.team{background:#fff;border-radius:10px;box-shadow:0 1px 4px rgba(0,0,0,.07);padding:14px 18px;margin:0 0 14px}' +
  '.thead{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px}.thead b{font-size:15px}' +
  '.meta{font-size:12px;color:#888}' +
  '.badge{margin-left:auto;font-size:12px;font-weight:600;color:#fff;padding:3px 10px;border-radius:999px}' +
  '.badge.b2{background:#188038}.badge.b3{background:#e8710a}.badge.b4{background:#c5221f}' +
  '.slot{padding:5px 0;border-top:1px dashed #eee;font-size:13.5px}' +
  '.pos{display:inline-block;width:40px;color:#888;font-size:12px}' +
  '.chip{display:inline-block;padding:1px 9px;border-radius:999px;font-size:12px;margin:0 3px 3px 0}' +
  '.chip.ok{background:#e6f4ea;color:#137333}.chip.miss{background:#fce8e6;color:#c5221f;font-weight:600}' +
  '.chip.none{background:#f1f3f4;color:#9aa0a6}.chip.orphan{background:#f1f3f4;color:#5f6368;border:1px solid #dadce0}' +
  '.gap{font-size:13px;color:#c5221f}.src{display:block;font-size:11.5px;color:#999;margin-top:2px}' +
  '.heroMiss{font-size:12.5px;color:#b06000;margin-top:6px}' +
  'table{width:100%;border-collapse:collapse;background:#fff;border-radius:10px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,.07);font-size:13px}' +
  'th{background:#f1f3f4;text-align:left;padding:7px 10px;font-size:12.5px;color:#444}' +
  'td{padding:6px 10px;border-top:1px solid #f1f3f4;vertical-align:top}' +
  'td.wr{color:#188038;font-weight:600}td.miss{color:#c5221f;font-size:12.5px}td.sys{color:#888;font-size:12px}' +
  'details{margin-top:6px}summary{cursor:pointer;font-size:13px;color:#1a73e8}' +
  '</style></head><body>' +
  '<div class="hd"><h1>语料队伍直配 · 缺口清单（' + esc(o.box) + '）</h1>' +
  '<p>语料库 verified_teams ' + esc(o.version) + ' · 126 支语料队伍逐格校验 · box ' + (o.boxHeroFive ?? '—') + ' 五星将 / ' + (o.boxSkillN ?? '—') + ' 战法 · 口径：宁缺毋滥——格满配（语料档数全命中）才推荐；没配完的队伍只列缺口，不推荐半配。</p>' +
  '<p>数据落盘 ' + esc(inPath) + ' · 生成 ' + new Date().toLocaleString('zh-CN') + '</p></div>' +
  '<div class="wrap">' +

  '<div class="cards">' +
  '<div class="card hot"><div class="n">' + (o.counts.A ?? 0) + '</div><div class="t">完整可配（推荐）</div></div>' +
  '<div class="card mid"><div class="n">' + (o.counts.B ?? 0) + '</div><div class="t">有队伍没战法（列缺口）</div></div>' +
  '<div class="card"><div class="n">' + (o.counts.C ?? 0) + '</div><div class="t">缺将（可查明细）</div></div>' +
  '<div class="card okk"><div class="n">' + (o.orphanSkills?.length ?? 0) + '</div><div class="t">战法没队伍（孤儿）</div></div>' +
  '</div>' +

  '<h2>补书优先级（缺失战法 · 按卡住的队伍数）</h2>' +
  '<p class="note">缺口候选在多少支「没配完队伍」里出现——补得越多解锁越多。</p>' +
  '<table><thead><tr><th>#</th><th>战法</th><th>卡住队伍数</th><th>卡住的队伍</th></tr></thead><tbody>' + candRows + '</tbody></table>' +

  '<h2>没配完的队伍 ' + bTeams.length + ' 支（按补齐成本排序）</h2>' +
  '<p class="note">每格绿 chip = 你号实有战法；红 chip = 语料指定但缺的战法（灰字为语料档位/备选来源）。任选本的格已标「任选 N 本」。</p>' +
  teamCards +

  '<h2>战法没队伍（' + (o.orphanSkills?.length ?? 0) + ' 本不被任何语料队引用）</h2>' +
  '<div>' + orphanChips + '</div>' +

  '<h2>缺将明细（' + (o.gradeC?.length ?? 0) + ' 支）</h2>' +
  '<details><summary>展开 126 队中的缺将队伍表</summary>' +
  '<table><thead><tr><th>队伍</th><th>标注</th><th>缺将</th><th>缺战法</th></tr></thead><tbody>' + cRows + '</tbody></table></details>' +

  '</div></body></html>';

fs.writeFileSync(outPath, html, 'utf8');
console.log('已生成: ' + outPath);
