/**
 * 配方库 HTML · 全互打版（v2）
 * 用法：node scripts/gen_recipes_html2.mjs [输出路径]
 *
 * 数据：web/data/teams/recipes.json + round_robin.json（全互打）+ recipe_ranks.json（固定池，兜底）
 * 口径：
 *   · 排名 = 全互打胜率（每两队对战 N 场，双方都动）
 *   · 队伍名 = 攻略原文别名，没有就空着（不再按体系命名）
 *   · 附「同武将不同战法」变体对比（同一三将组合的多个战法版本互打成绩）
 */
import fs from 'node:fs';

const OUT = process.argv[2] ?? 'C:/Users/Administrator/WorkBuddy/2026-07-30-20-07-34/配方库-全互打-2026-12-03.html';

const doc = JSON.parse(fs.readFileSync('web/data/teams/recipes.json', 'utf8'));
const recipes = Array.isArray(doc) ? doc : doc.recipes;
const guides = doc.guides ?? {};
const RR_PATH = process.argv[3] ?? 'web/data/teams/round_robin.json';
const rr = fs.existsSync(RR_PATH)
  ? JSON.parse(fs.readFileSync(RR_PATH, 'utf8'))
  : null;
const fixed = JSON.parse(fs.readFileSync('web/data/teams/recipe_ranks.json', 'utf8'));
const fixedById = new Map(fixed.ranked.map((r) => [r.id, r]));

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* 互打索引：id → { winRate, games, worst:{name,rate}, best:{name,rate}, rank } */
const rrById = new Map();
const rrNameById = new Map();
if (rr) {
  for (const t of rr.teams) rrNameById.set(t.id, t.alias ?? t.name);
  for (const t of rr.teams) {
    rrById.set(t.id, {
      winRate: t.winRate,
      games: t.games,
      rank: t.rank,
      counters: (t.counters ?? []).map((c) => ({ name: rrNameById.get(c.id) ?? c.id, rate: c.winRate, rank: c.rank })),
      countersTotal: t.countersTotal ?? 0,
    });
  }
}

const rows = recipes.map((r) => {
  const t = rrById.get(r.id);
  const fx = fixedById.get(r.id);
  const sc = fx?.engineScore;
  const rrOk = t && t.games > 0;
  const fxOk = sc && !sc.error;
  const slots = r.slots
    .map((s) => {
      const learn1 = s.skills?.[0]?.name ?? '—';
      const learn2 = s.skills?.[1]?.name ?? '—';
      const gear = [s.points, s.troop].filter(Boolean).join('·');
      const extra = [s.treasure?.name, s.chenshou].filter(Boolean).join(' · ');
      return (
        '<td class="slot"><b>' +
        esc(s.hero.name) +
        '</b><br><span class="sk2">' +
        esc(learn1) +
        '</span><br><span class="sk2">' +
        esc(learn2) +
        '</span>' +
        (gear ? '<br><span class="pt">' + esc(gear) + '</span>' : '') +
        (extra ? '<br><span class="pt2">' + esc(extra) + '</span>' : '') +
        '</td>'
      );
    })
    .join('');
  const src =
    (r.guideIds ?? [])
      .slice(0, 2)
      .map((g) => {
        const gd = guides[g];
        return gd ? '<a href="' + esc(gd.url ?? '') + '" target="_blank">' + esc((gd.title || g).slice(0, 24)) + '</a>' : '';
      })
      .filter(Boolean)
      .join('<br>') || '—';
  return {
    id: r.id,
    alias: r.alias ?? '',
    name: r.name,
    system: r.system,
    heroKey: [...new Set(r.slots.map((s) => s.hero.name))].sort().join('|'),
    skillSig: r.slots.map((s) => s.skills.map((x) => x.name).join('+')).join(' / '),
    rr: rrOk ? t.winRate : null,
    games: rrOk ? t.games : null,
    rrRank: rrOk ? t.rank : null,
    gearBadge: rrOk && t.gearTreasure !== undefined ? `宝${t.gearTreasure}/3` : null,
    counters: rrOk ? t.counters : [],
    countersTotal: rrOk ? t.countersTotal : 0,
    fixed: fxOk ? sc.winRate : null,
    slots,
    src,
    cs: r.id.startsWith('r_cs_'),
  };
});

rows.sort((a, b) => (b.rr ?? -1) - (a.rr ?? -1) || (a.rrRank ?? 9999) - (b.rrRank ?? 9999));

const aliasCount = rows.filter((r) => r.alias).length;
const rrMeta = rr ? { runs: rr.runs, battles: rr.battles, teams: rr.teams.length } : null;

/* 同武将不同战法：按三将组合分组，≥2 且战法签名不同 */
const groups = new Map();
for (const r of rows) {
  const arr = groups.get(r.heroKey) ?? [];
  arr.push(r);
  groups.set(r.heroKey, arr);
}
const dupGroups = [...groups.values()].filter((g) => g.length > 1 && new Set(g.map((x) => x.skillSig)).size > 1);

const dupHtml = dupGroups
  .sort((a, b) => b.length - a.length)
  .map((g) => {
    const head = g.map((x) => x.alias).filter(Boolean)[0] ?? g[0].heroKey.replace(/\|/g, '·');
    const body = g
      .sort((a, b) => (b.rr ?? -1) - (a.rr ?? -1))
      .map(
        (x) =>
          '<tr><td>' +
          (x.alias || '<span class="alias empty">—</span>') +
          '</td><td class="sk2">' +
          esc(x.skillSig) +
          '</td><td class="wr ' +
          (x.rr != null ? (x.rr >= 0.6 ? 'g' : x.rr >= 0.5 ? 'm' : 'l') : '') +
          '">' +
          (x.rr != null ? (x.rr * 100).toFixed(1) + '%' : '—') +
          '</td><td>' +
          (x.games ?? '—') +
          '</td></tr>',
      )
      .join('');
    return (
      '<div class="dupgrp"><div class="duphd">' +
      esc(head) +
      ' · 同三将 ' +
      g.length +
      ' 版</div><table class="dupt"><tbody>' +
      body +
      '</tbody></table></div>'
    );
  })
  .join('');

const html =
  '<!DOCTYPE html><html lang="zh"><head><meta charset="utf-8"><title>配方库 ' +
  rows.length +
  ' 条 · 全互打</title><style>' +
  'body{font:14px/1.55 system-ui,-apple-system,"Microsoft YaHei",sans-serif;margin:0;background:#f5f6f8;color:#222}' +
  '.hd{background:#1f2937;color:#fff;padding:18px 24px}.hd h1{margin:0 0 8px;font-size:20px}' +
  '.hd p{margin:3px 0;font-size:12.5px;opacity:.85}.hd b{color:#fbbf24}' +
  '.bar{position:sticky;top:0;background:#fff;border-bottom:1px solid #e2e5ea;padding:10px 24px;display:flex;gap:8px;align-items:center;z-index:5}' +
  'input#q{flex:1;border:1px solid #cbd2dc;border-radius:6px;padding:6px 10px;font-size:13px}' +
  'label.sw{font-size:12px;color:#555;white-space:nowrap;cursor:pointer}' +
  '.wrap{padding:14px 24px 60px}table{width:100%;border-collapse:separate;border-spacing:0;background:#fff}' +
  // ★ 同 gen_matchup_html 的坑：collapse + sticky th 在 Chrome 错位 → separate；top 用 JS 量的 --barh（窄面板工具栏会折行）
  'th{position:sticky;top:var(--barh,53px);background:#eef1f5;font-size:12px;text-align:left;padding:8px 10px;border-bottom:2px solid #d3d8e0;z-index:4}' +
  'td{padding:8px 10px;border-bottom:1px solid #eceff3;vertical-align:top;font-size:13px}tr:hover td{background:#f6f9ff}' +
  'td.slot{min-width:130px}.sk2{color:#555;font-size:12px}.pt{color:#8a6d1a;font-size:12px}' +
  '.alias{font-weight:700;font-size:14px}.alias.empty{color:#b6bcc5;font-weight:400}' +
  '.trio{display:block;font-size:11.5px;color:#8a919b;margin-top:2px}' +
  '.wr{font-weight:700;font-size:14px;white-space:nowrap}.wr.g{color:#c0392b}.wr.m{color:#b7791f}.wr.l{color:#555}' +
  '.tag{display:inline-block;font-size:10.5px;border-radius:4px;padding:0 5px;margin-left:4px;vertical-align:1px}.tag.cs{background:#ecfdf5;color:#047857;border:1px solid #6ee7b7}' +
  '.src a{color:#2563eb;text-decoration:none;font-size:12px}td.rk{color:#8a919b;font-size:12px}' +
  '.counters{font-size:12px;color:#333;max-width:230px}.cnt{padding:1px 0}.grpn{color:#9aa0a8;font-size:10.5px}.counters summary{cursor:pointer;color:#2563eb;font-size:11.5px;margin-top:2px}.wr0{color:#b91c1c;font-weight:600}.wr1{color:#047857;font-weight:600}' +
  '.dup{border:1px solid #e2e5ea;border-radius:8px;background:#fff;margin:24px 0;padding:14px 16px}' +
  '.dup h2{font-size:15px;margin:0 0 4px}.dup p{margin:0 0 10px;font-size:12px;color:#777}' +
  '.dupgrp{border-top:1px dashed #e2e5ea;padding:8px 0}.duphd{font-size:13px;font-weight:600;margin-bottom:4px}' +
  '.dupt td{font-size:12px;padding:4px 8px;border-bottom:1px solid #f1f3f6}' +
  '@media(prefers-color-scheme:dark){body{background:#15171b;color:#d6d9de}.bar{background:#1c1f24;border-color:#2c3036}input#q{background:#1c1f24;color:#e5e8ec;border-color:#3a4048}table,.dup{background:#1c1f24}th{background:#23272e;color:#c8cdd4;border-color:#343a42}td{border-color:#262b31}tr:hover td{background:#232a35}.alias{color:#f0f2f5}.dup{border-color:#2c3036}}' +
  '</style></head><body>' +
  '<div class="hd"><h1>配方库 · ' +
  rows.length +
  ' 条 · 全互打排名</h1>' +
  '<p><b>全互打怎么打</b>：' +
  rows.length +
  ' 条配方<b>两两对战</b>' +
  (rrMeta ? '（' + rrMeta.teams + ' 队、' + (rrMeta.teams * (rrMeta.teams - 1)) / 2 + ' 对 × ' + rrMeta.runs + ' 场 = ' + rrMeta.battles + ' 场）' : '') +
  '，双方都动，含控制命中、兵种克制、速度出手顺序；每队胜率 =（胜 + 平×0.5）/ 场次。</p>' +
  '<p><b>队伍名</b>：只用攻略原文别名（' +
  aliasCount +
  ' 条有，其余攻略没起名号 → 空着）。绿标 = 全语料扫描自动登记。单对只有 ' +
  (rrMeta ? rrMeta.runs : 2) +
  ' 场，「怕谁」是参考值，整体胜率看全部 ' +
  (rows.length - 1) +
  ' 个对手。</p></div>' +
  '<div class="bar"><input id="q" placeholder="搜别名 / 武将 / 战法…"><label class="sw"><input type="checkbox" id="onlyAlias"> 只看有别名</label></div>' +
  '<div class="wrap">' +
  '<table id="t"><thead><tr><th>#</th><th>互打胜率</th><th>队伍别名</th><th>大营</th><th>中军</th><th>前锋</th><th>怕谁</th><th>克谁</th><th>出处</th></tr></thead><tbody>' +
  rows
    .map(
      (r) =>
        '<tr data-alias="' +
        (r.alias ? '1' : '0') +
        '" data-txt="' +
        esc(r.alias + ' ' + r.name + ' ' + r.slots) +
        '"><td class="rk">' +
        (r.rrRank ?? '—') +
        '</td><td>' +
        (r.rr != null
          ? '<span class="wr ' + (r.rr >= 0.6 ? 'g' : r.rr >= 0.5 ? 'm' : 'l') + '">' + (r.rr * 100).toFixed(1) + '%</span><br><span style="font-size:11px;color:#9aa0a8">' + r.games + ' 场</span>' + (r.gearBadge ? '<br><span style="font-size:10.5px;color:#8a90a0">' + esc(r.gearBadge) + '</span>' : '')
          : '<span class="err">—</span>') +
        '</td><td>' +
        (r.alias ? '<span class="alias">' + esc(r.alias) + '</span>' : '<span class="alias empty">—</span>') +
        (r.cs ? '<span class="tag cs">语料层</span>' : '') +
        '</td>' +
        r.slots +
        '<td class="counters">' +
        (r.counters && r.counters.length
          ? r.counters
              .slice(0, 3)
              .map((c) => '<div class="cnt">' + esc(c.name) + ' <span class="wr0">' + (c.rate * 100).toFixed(0) + '%</span> <span class="grpn">#' + c.rank + '</span></div>')
              .join('') +
            (r.countersTotal > 3
              ? '<details><summary>展开其余 ' + (r.counters.length - 3) + ' 支（共 ' + r.countersTotal + ' 支压着打）</summary>' +
                r.counters.slice(3).map((c) => '<div class="cnt">' + esc(c.name) + ' <span class="wr0">' + (c.rate * 100).toFixed(0) + '%</span></div>').join('') +
                '</details>'
              : '')
          : '<span class="alias empty">无（前80强里没有压制它的）</span>') +
        '</td><td class="src">' +
        r.src +
        '</td></tr>',
    )
    .join('') +
  '</tbody></table>' +
  '<div class="dup"><h2>同武将 · 不同战法（' +
  dupGroups.length +
  ' 组）</h2><p>三将相同、战法不同的版本各自参加全互打，按互打胜率排序 —— 直接看出同一条队伍哪个战法版本更强。</p>' +
  dupHtml +
  '</div></div>' +
  '<script>const q=document.getElementById("q"),oa=document.getElementById("onlyAlias");' +
  'function apply(){const t=q.value.trim().toLowerCase();document.querySelectorAll("#t tbody tr").forEach(tr=>{const okT=!t||tr.dataset.txt.toLowerCase().includes(t);const okA=!oa.checked||tr.dataset.alias==="1";tr.style.display=okT&&okA?"":"none"})}' +
  'q.oninput=apply;oa.onchange=apply;' +
  'var bar=document.querySelector(".bar");function setBarH(){document.documentElement.style.setProperty("--barh",(bar.offsetHeight+1)+"px")}window.addEventListener("resize",setBarH);setBarH();' +
  '</scr' +
  'ipt></body></html>';

fs.writeFileSync(OUT, html, 'utf8');
console.log('written', OUT, '| rows', rows.length, '| alias', aliasCount, '| rr', !!rr, '| dupGroups', dupGroups.length);
