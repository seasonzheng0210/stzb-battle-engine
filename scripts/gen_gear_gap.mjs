/**
 * 精修缺口清单：513 条配方 × 3 格 × 5 项养成字段，谁缺、缺的能不能从原文捞
 * 用法：node scripts/gen_gear_gap.mjs [输出 JSON 路径] [输出 HTML 路径]
 *
 * 判定（保守，不猜）：
 *   · 某格缺字段 → 在该配方出处原文里找「武将名 ±200 字」窗口
 *   · 窗口里出现该字段关键词（加点：全谋/全攻/全防/全速；兵种：兵种/转/骑/步/弓…；
 *     特性；宝物；陈寿）→ 标 `nearby`（原文可能写了，值得人工核）
 *   · 否则标 `none`（原文没提这项，只能实测或人工补）
 *
 * 输出：web/data/teams/gear_gap.json + HTML 清单
 */
import fs from 'node:fs';

const OUT_JSON = process.argv[2] ?? 'web/data/teams/gear_gap.json';
const OUT_HTML = process.argv[3] ?? 'C:/Users/Administrator/WorkBuddy/2026-07-30-20-07-34/精修缺口清单-2026-12-03.html';

const TEXT = new Map();
for (const f of ['web/data/guides/articles.json', 'web/data/guides/ds_articles.json']) {
  try {
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    for (const a of Object.values(j.articles ?? {})) if (a?.url) TEXT.set(a.url, String(a.text ?? ''));
  } catch { /* skip */ }
}

const doc = JSON.parse(fs.readFileSync('web/data/teams/recipes.json', 'utf8'));
const recipes = Array.isArray(doc) ? doc : doc.recipes;
const guides = doc.guides ?? {};

const FIELDS = ['points', 'troop', 'traits', 'treasure', 'chenshou'];
const FIELD_CN = { points: '加点', troop: '兵种', traits: '特性', treasure: '宝物', chenshou: '陈寿' };
const KW = {
  points: /全谋|全攻|全防|全速|加点|属性点/,
  troop: /兵种|转(?:成|为)?(?:轻骑|重骑|轻步|重步|禁卫|长枪|弓|弩|死士)|轻骑|重骑|禁卫|长枪|死士|无当|白毦|虎豹/,
  traits: /特性|守备|勇毅|疾行|精策|雄略|强攻|固阵|地利|迂回|扰后|难测/,
  treasure: /宝物|匕首|长枪|铁脊蛇矛|双股剑|七星宝刀|天资|锋锐|固执/,
  chenshou: /陈寿|典籍|纵横|砥砺|敏学|长驱|拔城/,
};

function textOfRecipe(r) {
  const ids = r.guideIds ?? [];
  for (const g of ids) {
    const gd = guides[g];
    const url = gd?.url;
    if (url && TEXT.has(url)) return TEXT.get(url);
  }
  // 兜底：出处串里的 URL
  const direct = /https?:\/\/[^\s）)]+/.exec(String(r.source ?? ''))?.[0];
  return direct && TEXT.has(direct) ? TEXT.get(direct) : '';
}

const rows = [];
const stat = { slots: 0, missing: Object.fromEntries(FIELDS.map((f) => [f, 0])), nearby: Object.fromEntries(FIELDS.map((f) => [f, 0])) };

for (const r of recipes) {
  const text = textOfRecipe(r);
  const gaps = [];
  r.slots.forEach((s, i) => {
    stat.slots += 1;
    for (const f of FIELDS) {
      const has = f === 'traits' ? Array.isArray(s.traits) && s.traits.length > 0 : Boolean(s[f]);
      if (has) continue;
      stat.missing[f] += 1;
      let how = 'none';
      if (text) {
        const hero = s.hero?.name ?? '';
        const at = text.indexOf(hero);
        if (at >= 0) {
          const win = text.slice(Math.max(0, at - 200), at + 200);
          if (KW[f].test(win)) how = 'nearby';
        } else {
          // 武将名在原文里没出现（图片抽取的队）→ 全文兜底
          if (KW[f].test(text)) how = 'none'; // 全文有但没锚点，不算可抽
        }
      }
      if (how === 'nearby') stat.nearby[f] += 1;
      gaps.push({ slot: i, hero: s.hero?.name ?? '', field: f, how });
    }
  });
  if (gaps.length) rows.push({ id: r.id, alias: r.alias ?? '', name: r.name, gaps, hasText: Boolean(text) });
}

const out = {
  generatedAt: new Date().toISOString(),
  note: '精修缺口：missing=缺的格数；nearby=原文同一武将 ±200 字内出现该字段关键词（可能能抽，需人工核）',
  slots: stat.slots,
  missing: stat.missing,
  nearby: stat.nearby,
  recipesWithGap: rows.length,
  rows,
};
fs.writeFileSync(OUT_JSON, JSON.stringify(out, null, 1), 'utf8');

// ── HTML ──
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const total = (f) => stat.missing[f];
const cov = (f) => ((1 - total(f) / stat.slots) * 100).toFixed(1);

const cards = FIELDS.map(
  (f) =>
    '<div class="card"><div class="k">' + FIELD_CN[f] + '</div><div class="v">' + cov(f) + '%</div>' +
    '<div class="s">缺 ' + total(f) + ' 格 · 其中原文可能写了 <b>' + stat.nearby[f] + '</b> 格</div></div>',
).join('');

const tableRows = rows
  .sort((a, b) => b.gaps.length - a.gaps.length)
  .map((r) => {
    const byField = FIELDS.map((f) => {
      const g = r.gaps.filter((x) => x.field === f);
      if (!g.length) return '<td class="ok">✓</td>';
      const nb = g.filter((x) => x.how === 'nearby').length;
      return '<td>' + g.map((x) => esc(x.hero)).join('、') + (nb ? ' <span class="nb">原文有线索 ' + nb + '</span>' : ' <span class="mu">原文未给</span>') + '</td>';
    }).join('');
    return (
      '<tr data-near="' + (r.gaps.some((x) => x.how === 'nearby') ? 1 : 0) + '" data-txt="' + esc(r.alias + r.name + r.gaps.map((g) => g.hero).join('')) + '">' +
      '<td><b>' + esc(r.alias || '—') + '</b><span class="trio">' + esc(r.name) + '</span></td>' +
      byField +
      '<td class="mu">' + (r.hasText ? '有原文' : '无原文（图片/统计抽取）') + '</td></tr>'
    );
  })
  .join('');

const html =
  '<!DOCTYPE html><html lang="zh"><head><meta charset="utf-8"><title>精修缺口清单</title><style>' +
  'body{font:14px/1.55 system-ui,-apple-system,"Microsoft YaHei",sans-serif;margin:0;background:#f5f6f8;color:#222}' +
  '.hd{background:#1f2937;color:#fff;padding:16px 24px}.hd h1{margin:0 0 6px;font-size:19px}.hd p{margin:2px 0;font-size:12.5px;opacity:.85}' +
  '.cards{display:flex;gap:12px;flex-wrap:wrap;padding:16px 24px}' +
  '.card{flex:1;min-width:170px;background:#fff;border:1px solid #e6e9ee;border-radius:8px;padding:10px 14px}' +
  '.card .k{font-size:12px;color:#6b7280}.card .v{font-size:22px;font-weight:700}.card .s{font-size:11.5px;color:#8a919b}' +
  '.bar{position:sticky;top:0;background:#fff;border-bottom:1px solid #e2e5ea;padding:10px 24px;display:flex;gap:8px;align-items:center;z-index:5}' +
  'input{flex:1;border:1px solid #cbd2dc;border-radius:6px;padding:6px 10px;font-size:13px}' +
  'label{font-size:12px;color:#555;white-space:nowrap}' +
  '.wrap{padding:0 24px 60px}table{width:100%;border-collapse:collapse;background:#fff}th{background:#eef1f5;font-size:12px;text-align:left;padding:8px 10px}' +
  'td{padding:7px 10px;border-bottom:1px solid #eef1f5;font-size:12.5px;vertical-align:top}tr:hover td{background:#f6f9ff}' +
  '.ok{color:#047857}.nb{color:#b45309;font-size:11px;border:1px solid #fcd34d;background:#fffbeb;border-radius:4px;padding:0 4px}' +
  '.mu{color:#9aa0a8;font-size:11px}.trio{display:block;font-size:11.5px;color:#8a919b}' +
  '@media(prefers-color-scheme:dark){body{background:#15171b;color:#d6d9de}.bar,.card,table{background:#1c1f24;border-color:#2c3036}input{background:#1c1f24;color:#e5e8ec;border-color:#3a4048}th{background:#23272e;color:#c8cdd4}td{border-color:#262b31}.nb{background:#3b2f0b;border-color:#8a6d1a;color:#fcd34d}}' +
  '</style></head><body>' +
  '<div class="hd"><h1>精修缺口清单 · ' + recipes.length + ' 条配方 / ' + stat.slots + ' 格</h1>' +
  '<p>「原文未给」= 该武将名前后 200 字内没有任何该项关键词，攻略确实没写；<span class="nb">原文有线索</span> = 原文提到过该项，但抽取器没识别出来，值得人工核对后补录。</p></div>' +
  '<div class="cards">' + cards + '</div>' +
  '<div class="bar"><input id="q" placeholder="搜别名 / 武将…"><label><input type="checkbox" id="onlyNb"> 只看原文有线索</label></div>' +
  '<div class="wrap"><table id="t"><thead><tr><th>队伍</th><th>加点</th><th>兵种</th><th>特性</th><th>宝物</th><th>陈寿</th><th>原文</th></tr></thead><tbody>' +
  tableRows +
  '</tbody></table></div>' +
  '<script>var q=document.getElementById("q"),nb=document.getElementById("onlyNb");' +
  'function ap(){var t=q.value.trim().toLowerCase();Array.prototype.forEach.call(document.querySelectorAll("#t tbody tr"),function(tr){var ok1=!t||tr.dataset.txt.toLowerCase().indexOf(t)>=0;var ok2=!nb.checked||tr.dataset.near==="1";tr.style.display=ok1&&ok2?"":"none"})}' +
  'q.oninput=ap;nb.onchange=ap;' +
  '</scr' + 'ipt></body></html>';

fs.writeFileSync(OUT_HTML, html, 'utf8');
console.log(`缺口统计：${stat.slots} 格`);
for (const f of FIELDS) console.log(`  ${FIELD_CN[f]}: 缺 ${stat.missing[f]}（覆盖 ${cov(f)}%），其中原文可能有线索 ${stat.nearby[f]}`);
console.log(`有缺口的配方 ${rows.length} 条 → ${OUT_JSON} / ${OUT_HTML}`);
