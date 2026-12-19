/**
 * 配方库 HTML 清单生成（别名主名 + 引擎胜率）
 * 用法：node scripts/gen_recipes_html.mjs [输出路径]
 * 数据：web/data/teams/recipes.json（配方）+ recipe_ranks.json（引擎分）
 * 口径：队伍名 = 攻略原文别名（没有就空着，不按体系硬命名）；胜率 = 固定 8 队基准对手池真打
 */
import fs from 'node:fs';

const OUT =
  process.argv[2] ?? 'C:/Users/Administrator/WorkBuddy/2026-07-30-20-07-34/配方库-别名版-2026-12-03.html';

const doc = JSON.parse(fs.readFileSync('web/data/teams/recipes.json', 'utf8'));
const recipes = Array.isArray(doc) ? doc : doc.recipes;
const guides = doc.guides ?? {};
const ranks = JSON.parse(fs.readFileSync('web/data/teams/recipe_ranks.json', 'utf8'));
const rankById = new Map(ranks.ranked.map((r) => [r.id, r]));

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const rows = recipes.map((r) => {
  const rk = rankById.get(r.id);
  const sc = rk?.engineScore;
  const ok = sc && !sc.error;
  const slots = r.slots
    .map((s) => {
      const main = s.skills?.[0]?.name ?? '—';
      const learn = s.skills?.[1]?.name ?? '—';
      const peers = s.skills?.[1]?.peer?.map((p) => p.name).join('/') ?? '';
      const gear = [s.points, s.troop].filter(Boolean).join('·');
      return (
        '<td class="slot"><b>' +
        esc(s.hero.name) +
        '</b><br><span class="sk">' +
        esc(main) +
        '</span><br><span class="sk2">' +
        esc(learn) +
        (peers ? ' <i>平替 ' + esc(peers) + '</i>' : '') +
        '</span>' +
        (gear ? '<br><span class="pt">' + esc(gear) + '</span>' : '') +
        '</td>'
      );
    })
    .join('');
  const src =
    (r.guideIds ?? [])
      .slice(0, 2)
      .map((g) => {
        const gd = guides[g];
        return gd ? '<a href="' + esc(gd.url ?? '') + '" target="_blank">' + esc((gd.title || g).slice(0, 26)) + '</a>' : '';
      })
      .filter(Boolean)
      .join('<br>') || '—';
  return {
    id: r.id,
    alias: r.alias ?? '',
    name: r.name,
    system: r.system,
    wr: ok ? sc.winRate : null,
    hw: ok ? sc.halfWidth : null,
    worst: ok && sc.worst ? sc.worst : null,
    battles: ok ? sc.battles : null,
    engineRank: rk?.rank ?? null,
    origRank: r.rank ?? '',
    slots,
    src,
    cs: r.id.startsWith('r_cs_'),
  };
});

rows.sort((a, b) => (b.wr ?? -1) - (a.wr ?? -1) || (a.engineRank ?? 9999) - (b.engineRank ?? 9999));

const bySys = {};
for (const r of rows) bySys[r.system] = (bySys[r.system] ?? 0) + 1;
const chips = Object.entries(bySys)
  .sort((a, b) => b[1] - a[1])
  .map(([k, v]) => '<button class="chip" data-sys="' + esc(k) + '">' + esc(k) + ' ' + v + '</button>')
  .join('');

const aliasCount = rows.filter((r) => r.alias).length;

const html =
  '<!DOCTYPE html><html lang="zh"><head><meta charset="utf-8"><title>配方库 ' +
  rows.length +
  ' 条 · 别名版</title><style>' +
  'body{font:14px/1.55 system-ui,-apple-system,"Microsoft YaHei",sans-serif;margin:0;background:#f5f6f8;color:#222}' +
  '.hd{background:#1f2937;color:#fff;padding:18px 24px}.hd h1{margin:0 0 8px;font-size:20px}' +
  '.hd p{margin:3px 0;font-size:12.5px;opacity:.82}.hd b{color:#fbbf24}' +
  '.bar{position:sticky;top:0;background:#fff;border-bottom:1px solid #e2e5ea;padding:10px 24px;display:flex;flex-wrap:wrap;gap:6px;z-index:5}' +
  '.chip{border:1px solid #cbd2dc;background:#fff;border-radius:999px;padding:3px 10px;font-size:12px;cursor:pointer}.chip.on{background:#2563eb;color:#fff;border-color:#2563eb}' +
  'input#q{flex:1;min-width:180px;border:1px solid #cbd2dc;border-radius:6px;padding:6px 10px;font-size:13px}' +
  '.wrap{padding:14px 24px 60px}table{width:100%;border-collapse:collapse;background:#fff}' +
  'th{position:sticky;top:52px;background:#eef1f5;font-size:12px;text-align:left;padding:8px 10px;border-bottom:2px solid #d3d8e0;z-index:4}' +
  'td{padding:8px 10px;border-bottom:1px solid #eceff3;vertical-align:top;font-size:13px}tr:hover td{background:#f6f9ff}' +
  'td.slot{min-width:132px}.sk{color:#1d4ed8}.sk2{color:#555;font-size:12px}.sk2 i{color:#9aa0a8}.pt{color:#8a6d1a;font-size:12px}' +
  '.alias{font-weight:700;font-size:14px;color:#111}.alias.empty{color:#b6bcc5;font-weight:400}' +
  '.trio{display:block;font-size:11.5px;color:#8a919b;margin-top:2px}' +
  '.wr{font-weight:700;font-size:14px}.wr.g{color:#c0392b}.wr.m{color:#b7791f}.wr.l{color:#555}' +
  '.tag{display:inline-block;font-size:10.5px;border-radius:4px;padding:0 5px;margin-left:4px;vertical-align:1px}.tag.cs{background:#ecfdf5;color:#047857;border:1px solid #6ee7b7}' +
  '.orig{color:#7c3aed;font-size:12px}.src a{color:#2563eb;text-decoration:none;font-size:12px}' +
  '.err{color:#999;font-size:12px}td.rk{color:#8a919b;font-size:12px;white-space:nowrap}'+
  '.worst{font-size:12px;color:#444;max-width:170px}.wr0{color:#b91c1c;font-weight:600}.grp{color:#8a919b;font-size:11px;border:1px solid #d7dbe2;border-radius:3px;padding:0 3px}' +
  '@media(prefers-color-scheme:dark){body{background:#15171b;color:#d6d9de}.bar{background:#1c1f24;border-color:#2c3036}.chip{background:#1c1f24;color:#cfd4da;border-color:#3a4048}input#q{background:#1c1f24;color:#e5e8ec;border-color:#3a4048}table{background:#1c1f24}th{background:#23272e;color:#c8cdd4;border-color:#343a42}td{border-color:#262b31}tr:hover td{background:#232a35}.alias{color:#f0f2f5}}' +
  '</style></head><body>' +
  '<div class="hd"><h1>配方库 · ' +
  rows.length +
  ' 条 · 别名版</h1>' +
  '<p><b>胜率怎么来的</b>：引擎「真打」基准对手池 <b>52 队</b>（原固定 8 队 + 配方库分体系代表队，覆盖 22 个体系；双方都动，含控制命中、兵种克制、速度出手顺序），每对手 3 场共 156 场；胜率 =（胜 + 平×0.5）/ 总场次，±是 95% 半宽。口径：武将首选版本、45 级 0 红、两本携带战法（主战法引擎自动带）+ 攻略加点，<b>不含</b>兵种/宝物/陈寿。</p>' +
  '<p><b>队伍名</b>：只用攻略原文给的别名（' +
  aliasCount +
  ' 条有，其余攻略里没起名号 → 空着，不按体系硬命名）。绿标 = 全语料扫描自动登记。</p></div>' +
  '<div class="bar"><input id="q" placeholder="搜别名/武将/战法…">' +
  chips +
  '</div>' +
  '<div class="wrap"><table id="t"><thead><tr><th>#</th><th>胜率</th><th>队伍别名</th><th>大营</th><th>中军</th><th>前锋</th><th>怕什么（最差对手）</th><th>原文排名</th><th>出处</th></tr></thead><tbody>' +
  rows
    .map(
      (r) =>
        '<tr data-sys="' +
        esc(r.system) +
        '" data-txt="' +
        esc(r.alias + ' ' + r.name + ' ' + r.system + ' ' + r.slots) +
        '"><td class="rk">' +
        (r.engineRank ?? '—') +
        '</td><td>' +
        (r.wr != null
          ? '<span class="wr ' + (r.wr >= 0.9 ? 'g' : r.wr >= 0.8 ? 'm' : 'l') + '">' + (r.wr * 100).toFixed(1) + '%</span><br><span style="font-size:11px;color:#9aa0a8">±' + (r.hw * 100).toFixed(1) + '</span>'
          : '<span class="err">评不出</span>') +
        '</td><td>' +
        (r.alias
          ? '<span class="alias">' + esc(r.alias) + '</span>' + (r.cs ? '<span class="tag cs">语料层</span>' : '')
          : '<span class="alias empty">—</span>' + (r.cs ? '<span class="tag cs">语料层</span>' : '')) +
        '</td>' +
        r.slots +
        '<td class="worst">' +
        (r.worst
          ? esc(r.worst.name.replace(/^敌方·/, '')) + '<br><span class="wr0">' + (r.worst.winRate * 100).toFixed(0) + '%</span>' + (r.worst.group ? ' <span class="grp">' + esc(r.worst.group) + '</span>' : '')
          : '—') +
        '</td>' +
        '<td class="orig">' +
        esc(r.origRank || '—') +
        '</td><td class="src">' +
        r.src +
        '</td></tr>',
    )
    .join('') +
  '</tbody></table></div>' +
  '<script>let sys=null;const q=document.getElementById("q");' +
  'document.querySelectorAll(".chip").forEach(b=>b.onclick=()=>{if(sys===b.dataset.sys){sys=null;b.classList.remove("on")}else{document.querySelectorAll(".chip").forEach(x=>x.classList.remove("on"));sys=b.dataset.sys;b.classList.add("on")}apply()});' +
  'q.oninput=apply;function apply(){const t=q.value.trim().toLowerCase();document.querySelectorAll("#t tbody tr").forEach(tr=>{const okS=!sys||tr.dataset.sys===sys;const okT=!t||tr.dataset.txt.toLowerCase().includes(t);tr.style.display=okS&&okT?"":"none"})}' +
  '</scr' +
  'ipt></body></html>';

fs.writeFileSync(OUT, html, 'utf8');
console.log('written', OUT, '| rows', rows.length, '| alias', aliasCount);
