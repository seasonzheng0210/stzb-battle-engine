/**
 * 带宝物版 vs 主榜 对比报告 HTML —— 用户 2026-12-04：「对比报告在哪」
 * 数据：round_robin.json（主榜 12 场裸奔口径） vs round_robin_gear.json（只喂宝物 12 场）
 */
import fs from 'node:fs';

const base = JSON.parse(fs.readFileSync('web/data/teams/round_robin.json', 'utf8'));
const gear = JSON.parse(fs.readFileSync('web/data/teams/round_robin_gear.json', 'utf8'));
const baseById = new Map(base.teams.map((t) => [t.id, t]));

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const lab = (t) => esc(t.alias ? `${t.alias}（${t.heroes.join('·')}）` : t.heroes.join('·'));

const rows = [];
for (const g of gear.teams) {
  const b = baseById.get(g.id);
  if (!b) continue;
  rows.push({
    id: g.id,
    lab: lab(g),
    br: b.rank,
    gr: g.rank,
    bw: b.winRate * 100,
    gw: g.winRate * 100,
    gems: g.gearTreasure ?? 0,
  });
}

const full = rows.filter((x) => x.gems === 3);
const none = rows.filter((x) => x.gems === 0);
const part = rows.filter((x) => x.gems === 1 || x.gems === 2);

const q = (arr, p) => {
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * p))];
};
const dAll = rows.map((x) => Math.abs(x.gw - x.bw));
const avg = (xs) => xs.reduce((s, x) => s + (x.gw - x.bw), 0) / xs.length;

const moversTable = (list, n) =>
  '<table><thead><tr><th>带宝物#</th><th>主榜#</th><th>队伍</th><th>主榜胜率</th><th>带宝物胜率</th><th>Δ</th><th>排名</th><th>宝物</th></tr></thead><tbody>' +
  [...list]
    .sort((a, b) => Math.abs(b.gr - b.br) - Math.abs(a.gr - a.br))
    .slice(0, n)
    .map((x) => {
      const d = x.br - x.gr;
      const dw = x.gw - x.bw;
      return (
        `<tr><td>${x.gr}</td><td>${x.br}</td><td>${x.lab}</td><td>${x.bw.toFixed(1)}%</td><td>${x.gw.toFixed(1)}%</td>` +
        `<td class="${dw >= 0 ? 'up' : 'dn'}">${dw >= 0 ? '+' : ''}${dw.toFixed(1)}pp</td>` +
        `<td class="${d > 0 ? 'up' : d < 0 ? 'dn' : ''}">${d > 0 ? '↑' + d : d < 0 ? '↓' + Math.abs(d) : '='}</td>` +
        `<td>宝${x.gems}/3</td></tr>`
      );
    })
    .join('') +
  '</tbody></table>';

const top20 =
  '<table><thead><tr><th>#</th><th>队伍</th><th>带宝物胜率</th><th>主榜</th><th>Δ</th><th>宝物</th></tr></thead><tbody>' +
  [...gear.teams]
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 20)
    .map((t) => {
      const b = baseById.get(t.id);
      const dw = (t.winRate - b.winRate) * 100;
      return (
        `<tr><td>${t.rank}</td><td>${lab(t)}</td><td class="wr">${(t.winRate * 100).toFixed(1)}%</td>` +
        `<td>#${b.rank} ${(b.winRate * 100).toFixed(1)}%</td>` +
        `<td class="${dw >= 0 ? 'up' : 'dn'}">${dw >= 0 ? '+' : ''}${dw.toFixed(1)}pp</td>` +
        `<td>宝${t.gearTreasure ?? 0}/3</td></tr>`
      );
    })
    .join('') +
  '</tbody></table>';

const html =
  '<!DOCTYPE html><html lang="zh"><head><meta charset="utf-8"><title>带宝物版 vs 主榜 对比报告</title><style>' +
  'body{font:14px/1.6 system-ui,"Microsoft YaHei",sans-serif;margin:0;background:#f5f6f8;color:#222}' +
  '.hd{background:#1f2937;color:#fff;padding:16px 24px}.hd h1{margin:0 0 6px;font-size:19px}.hd p{margin:2px 0;font-size:12.5px;opacity:.85}' +
  '.wrap{padding:16px 24px 60px;max-width:1100px}' +
  'h2{font-size:16px;margin:26px 0 10px;border-left:4px solid #2563eb;padding-left:10px}' +
  '.cards{display:flex;gap:14px;flex-wrap:wrap}.card{background:#fff;border:1px solid #e6e9ee;border-radius:8px;padding:12px 18px;min-width:150px}' +
  '.card b{font-size:20px;display:block}.card span{font-size:12px;color:#667}' +
  'table{width:100%;border-collapse:separate;border-spacing:0;background:#fff;border:1px solid #e6e9ee;border-radius:8px;overflow:hidden;font-size:13px}' +
  'th{background:#eef1f5;text-align:left;padding:7px 10px;font-size:12px}td{padding:6px 10px;border-top:1px solid #f0f2f5}' +
  '.up{color:#c0392b;font-weight:600}.dn{color:#16803c;font-weight:600}.wr{font-weight:600}' +
  '.note{background:#fff8e6;border:1px solid #f0dfae;border-radius:8px;padding:10px 16px;font-size:13px;margin:14px 0}' +
  '</style></head><body>' +
  '<div class="hd"><h1>带宝物版 vs 主榜（裸奔口径）对比报告</h1>' +
  `<p>两组各 157 万场（512 队全互打 × 12 场/对）· 唯一差异 = 带宝物版喂宝物（Lv10、锻造词条取区间中值），兵种/特性/加点口径两组完全相同 · 生成 ${new Date().toLocaleString('zh-CN')}</p></div>` +
  '<div class="wrap">' +
  '<div class="note"><b>结论</b>：宝物记录偏差对排名的污染 ≈ 2.6pp（中位），是统计误差（0.38%）的 7 倍。满宝队被系统性抬高、裸奔老队被压——「没宝物的都是老队伍」被数据证实：裸奔掉名榜全是关银屏·刘备系 / 郝昭系 / 流氓老配。比强度看主榜（口径公平），比「攻略怎么配就怎么打」看带宝物版。</div>' +
  '<div class="cards">' +
  `<div class="card"><b>${full.length}</b><span>满宝队（平均 ${avg(full) >= 0 ? '+' : ''}${avg(full).toFixed(2)}pp）</span></div>` +
  `<div class="card"><b>${part.length}</b><span>部分宝（平均 ${avg(part) >= 0 ? '+' : ''}${avg(part).toFixed(2)}pp）</span></div>` +
  `<div class="card"><b>${none.length}</b><span>裸奔队（平均 ${avg(none).toFixed(2)}pp）</span></div>` +
  `<div class="card"><b>${q(dAll, 0.5).toFixed(2)}pp</b><span>|Δ胜率| 中位数</span></div>` +
  `<div class="card"><b>${q(dAll, 0.9).toFixed(2)}pp</b><span>p90</span></div>` +
  `<div class="card"><b>${q(dAll, 1).toFixed(2)}pp</b><span>最大变动</span></div>` +
  '</div>' +
  '<h2>带宝物版 Top20</h2>' + top20 +
  '<h2>满宝队（3/3）排名变动 Top15</h2>' + moversTable(full, 15) +
  '<h2>裸奔队（0/3）排名变动 Top15</h2>' + moversTable(none, 15) +
  '</div></body></html>';

const OUT = 'C:/Users/Administrator/WorkBuddy/2026-07-30-20-07-34/对比报告-带宝物vs主榜-2026-12-04.html';
fs.writeFileSync(OUT, html, 'utf8');
console.log('written', OUT, 'rows', rows.length);
