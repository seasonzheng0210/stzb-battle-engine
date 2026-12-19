/**
 * 生成「攻略配图·宝物可识别性排查」清单（`图片宝物排查-2026-11.html`）。
 *
 * 数据：
 *   `web/data/guides/image_screen.json` —— `_scan/rank.py` 的自动预筛结果
 *       判据：右栏（x 74.5%~90.5%）「中灰像素占比 mid < 0.22 且亮度中位数 < 0.30」
 *             且长宽比 2.0~2.42
 *       实测依据：12 张已确认的「部队阵容」图 mid 0.04~0.20；战报 0.24~0.43
 *   下面 READ / EMPTY 是**人工读图结论**，只写读过的篇目
 *
 * 目的：一眼看到 95 篇里哪些配图真有部队阵容弹窗、哪些已读进库、哪些还没读，
 *      点缩略图直接开原图核对。
 */
import { readFileSync, writeFileSync } from 'node:fs';

const OUT = 'C:/Users/Administrator/WorkBuddy/2026-07-30-20-07-34/图片宝物排查-2026-11.html';
const SCREEN = 'web/data/guides/image_screen.json';

interface Item {
  url: string;
  title: string;
  total: number;
  passers: Array<{ i: number; u: string }>;
}

/**
 * 已读图 = `_scan/teams_img.json` 里真有队伍落库的篇目（按 8 位 aid 归组）。
 * 不手写，避免清单和实际入库脱节（2026-12-01 全量读完 59 篇后改的）。
 */
const TEAMS = JSON.parse(readFileSync('_scan/teams_img.json', 'utf8')) as {
  teams: Array<{ key: string; name: string }>;
};
const READ: Record<string, string> = (() => {
  const n = new Map<string, string[]>();
  for (const t of TEAMS.teams) {
    const aid = t.key.split('_')[0]!;
    n.set(aid, [...(n.get(aid) ?? []), t.name]);
  }
  const out: Record<string, string> = {};
  for (const [aid, names] of n) out[aid] = `已按图入库 ${names.length} 支：${names.join(' / ')}`;
  return out;
})();

/** 有阵容图但整队宝物格全空（目前没有整篇都空的情况，留空表保持状态机完整） */
const EMPTY: Record<string, string> = {};

/** 有「疑似」但人工核过：全是战报 / 战法统计 / 武将图鉴 / 卡包 / 公告，没有阵容弹窗 */
const NONE: Record<string, string> = {
  '6a1461166793b91fb5eb679c': '典韦前锋：18 张全是战报与战法统计（只有三将+战法，无宝物列）',
  '695a65894e32d25fb924fdb2': 'XP司马懿法刀：12 张全是战法统计，无宝物列',
  '698bcdc02390780cbbe08838': '技能百科·于禁：16 张全是回合战斗日志',
  '6930272670d89e10177d5ae5': '程昱魏智「断手流」：只有战报，无弹窗',
  '69731ed507a8752508e936e3': '懿统队：战报（底部只见宝物/特性，无战法列）',
  '695dc92898ec0d71d7c1d940': 'xp黄忠：武将详情 + 战报',
  '6a4dce0e25ab7e5b95e12262': '五星典韦解析：武将图鉴 / 战法详情 / 兵种页',
  '692eff14f42843020f5ff49f': '令无空悬：荣誉标识界面',
  '693e85528cd97376bd6b9cce': '版本真神T0：回合战斗日志',
  '69e739912286db49ab0d97fb': '青春服更新预告：卡包招募图',
  '6971b2f3315d635827f4b3d7': '平民打武勋斩龙刀：战报详情',
  '6a293366c2dc103573a8c76a': '完全解剖斩龙刀：战报结算（只有三将立绘与宝物，无战法）',
};

/** 开荒属于另一个功能，先不做：这批图不再读 */
const SKIP_KAIHUANG: Record<string, string> = {
  '695e39499f791f0c45efa8b5': '斩龙开荒—建安风云本（开荒功能，暂不做）',
  '69e63c6142d7e97707fd41e3': '斩龙刀开荒教学（开荒功能，暂不做）',
  '69b43c6e1516e64182d26355': '率土开荒队大全&转型详解（开荒功能，暂不做）',
  '698dae25d2d4bb4b22bb89b8': '董卓开荒转型出山第一战（开荒功能，暂不做）',
  '69c23804a7ad6863b7d80bed': '当前版本开荒队伍排行榜（开荒功能，暂不做）',
};

const raw = JSON.parse(readFileSync(SCREEN, 'utf8')) as { items: Record<string, Item> };
const items = Object.entries(raw.items)
  .map(([id, v]) => ({ id, ...v }))
  .filter((x) => x.total > 0)
  .sort((a, b) => b.passers.length - a.passers.length || (a.id < b.id ? 1 : -1));

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const thumb = (u: string): string => `${u}${u.includes('?') ? '&' : '?'}imageView&thumbnail=260x260`;

/** 表里既可能写全 24 位 aid，也可能写 8 位前缀（teams_img 的 key 只有前缀） */
const pick = (map: Record<string, string>, id: string): string | undefined => map[id] ?? map[id.slice(0, 8)];

const stateOf = (x: { id: string; passers: unknown[] }): string =>
  pick(SKIP_KAIHUANG, x.id)
    ? 'skip'
    : pick(READ, x.id)
      ? 'read'
      : pick(EMPTY, x.id)
        ? 'empty'
        : pick(NONE, x.id)
          ? 'none'
          : x.passers.length
            ? 'todo'
            : 'none';

const rows = items
  .map((it) => {
    const state = stateOf(it);
    const badge =
      state === 'skip'
        ? '<b class="skip">开荒·跳过</b>'
        : state === 'read'
        ? '<b class="yes">已读图</b>'
        : state === 'empty'
          ? '<b class="empty">宝物格为空</b>'
          : state === 'todo'
            ? '<b class="unk">待读</b>'
            : '<b class="no">无阵容图</b>';
    const note =
      pick(SKIP_KAIHUANG, it.id) ??
      pick(READ, it.id) ??
      pick(EMPTY, it.id) ??
      pick(NONE, it.id) ??
      (it.passers.length ? '自动筛出疑似阵容图，尚未逐张读' : '未筛出部队阵容弹窗（多为战报/表格/立绘）');
    const imgs = it.passers
      .slice(0, 8)
      .map(
        (p) =>
          `<a href="${esc(p.u)}" target="_blank" rel="noopener" title="第 ${p.i + 1} 张"><img src="${esc(thumb(p.u))}" loading="lazy" referrerpolicy="no-referrer" alt=""></a>`,
      )
      .join('');
    return `<article class="row" data-v="${state}">
  <header><a href="${esc(it.url)}" target="_blank" rel="noopener">${esc(it.title.replace(/_来自大神.*$/, ''))}</a>
    ${badge}<span class="meta">共 ${it.total} 张 · 疑似阵容图 ${it.passers.length} 张</span>
    <code>${it.id}</code></header>
  <div class="note">${esc(note)}</div>
  ${imgs ? `<div class="imgs">${imgs}</div>` : ''}
</article>`;
  })
  .join('\n');

const cnt = (s: string): number => items.filter((x) => stateOf(x) === s).length;
const hasImg = items.filter((x) => x.passers.length).length;

writeFileSync(
  OUT,
  `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>图片宝物排查</title>
<style>
:root{color-scheme:dark}
body{margin:0;padding:20px 24px 60px;background:#15161a;color:#dfe3ea;font:14px/1.6 -apple-system,"Segoe UI","Microsoft YaHei",sans-serif}
h1{font-size:19px;margin:0 0 6px}
.sum{color:#9aa3b2;margin-bottom:6px}
.sum b{color:#f0c674}
.crit{color:#7f8794;font-size:12px;margin-bottom:14px;line-height:1.7}
.bar{display:flex;gap:8px;margin:0 0 16px;flex-wrap:wrap}
.bar button{background:#22242b;color:#cfd6e2;border:1px solid #333845;border-radius:8px;padding:5px 12px;cursor:pointer;font-size:13px}
.bar button.on{background:#3b4a6b;border-color:#5570a5;color:#fff}
.row{border:1px solid #2a2e38;border-radius:10px;padding:10px 12px;margin-bottom:10px;background:#1b1d23}
.row header{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.row header a{color:#9fc7ff;text-decoration:none;font-weight:600}
.row header a:hover{text-decoration:underline}
.meta{color:#8b93a1;font-size:12px}
.note{color:#a9b2c0;font-size:12.5px;margin-top:4px}
code{color:#6b7382;font-size:11px;margin-left:auto}
b.yes{color:#7dcf8a;font-size:12px;border:1px solid #2f6b3d;padding:1px 7px;border-radius:999px;background:#1d2b21}
b.no{color:#c98282;font-size:12px;border:1px solid #6b3535;padding:1px 7px;border-radius:999px;background:#2b1d1d}
b.unk{color:#c9b173;font-size:12px;border:1px solid #6b5b35;padding:1px 7px;border-radius:999px;background:#2b271d}
b.skip{color:#8f8f8f;font-size:12px;border:1px solid #4a4a4a;padding:1px 7px;border-radius:999px;background:#232323}
b.empty{color:#9aa8c9;font-size:12px;border:1px solid #3b456b;padding:1px 7px;border-radius:999px;background:#1d2130}
.imgs{display:flex;gap:6px;overflow-x:auto;padding-top:8px}
.imgs img{height:104px;border-radius:6px;border:1px solid #2e333d;display:block;background:#000}
</style>
<h1>攻略配图 · 宝物可识别性排查（全量 95 篇）</h1>
<div class="sum">2025 年后带图攻略 <b>${items.length} 篇</b>、配图 2001 张，自动预筛出疑似「部队阵容」弹窗 <b>${hasImg} 篇 / ${items.reduce((a, b) => a + b.passers.length, 0)} 张</b>。
其中 <b>${cnt('read')} 篇</b>已逐张读图并入库、<b>${cnt('todo')} 篇</b>待读、<b>${cnt('skip')} 篇</b>属开荒功能（暂不做）、<b>${cnt('empty')} 篇</b>宝物格为空、${cnt('none')} 篇未筛出阵容弹窗。</div>
<div class="crit">预筛判据：右栏（x 74.5%~90.5%）「中灰像素占比 &lt; 0.22 且亮度中位数 &lt; 0.30」，且长宽比 2.0~2.42。<br>
依据：12 张已确认的阵容图该值落在 0.04~0.20，战报 0.24~0.43。判据只用于**筛选**，最终以读图为准。</div>
<div class="bar">
  <button data-f="all" class="on">全部 ${items.length}</button>
  <button data-f="read">已读图 ${cnt('read')}</button>
  <button data-f="todo">待读 ${cnt('todo')}</button>
  <button data-f="skip">开荒·跳过 ${cnt('skip')}</button>
  <button data-f="empty">宝物格为空 ${cnt('empty')}</button>
  <button data-f="none">无阵容图 ${cnt('none')}</button>
</div>
${rows}
<script>
const btns=[...document.querySelectorAll('.bar button')];
btns.forEach(b=>b.onclick=()=>{btns.forEach(x=>x.classList.toggle('on',x===b));
 const f=b.dataset.f;
 document.querySelectorAll('.row').forEach(r=>{r.style.display=(f==='all'||r.dataset.v===f)?'':'none';});});
</script>
</html>`,
  'utf8',
);
console.log(
  `已生成 ${OUT}\n95 篇：已读 ${cnt('read')} / 待读 ${cnt('todo')} / 开荒跳过 ${cnt('skip')} / 宝物格空 ${cnt('empty')} / 无阵容图 ${cnt('none')}`,
);
