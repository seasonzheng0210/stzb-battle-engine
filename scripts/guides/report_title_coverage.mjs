/**
 * 称号（羁绊）覆盖率报告
 * ---------------------------------------------------------------------------
 * 回答「titles.ts 引用的 41 个不在库 id 到底意味着什么」：
 *   · titles.ts = 官方称号表：任一 trios 三人组到齐 → 本队全体加四维点数
 *   · 成员 id 是官方 hero id；不在卡库的成员 = 该三人组永远凑不齐（死组）
 *   · 但一个称号通常有几十组三人组，死掉几组不等于称号失效
 *
 * 产出 _out_cbg/称号表未入库成员-细挖.md
 * 用法：node scripts/guides/report_title_coverage.mjs
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const COUNTRY = { 1: '汉', 2: '魏', 3: '蜀', 4: '吴', 5: '群', 6: '晋' };
const HTYPE = { 1: '弓', 2: '步', 3: '骑', 4: '枪' };
const RARITY = { 5: '5星', 4: '4星', 3: '3星', 2: '2星', 1: '1星' };

const LIB = JSON.parse(readFileSync('web/data/heroes.json', 'utf8'));
const byId = new Map(LIB.map((c) => [String(c.id), c]));
const VER = JSON.parse(readFileSync('web/data/hero_versions.json', 'utf8'));
const verById = new Map((VER.cards ?? []).map((c) => [String(c.officialHeroId), c]));
const SRC = readFileSync('src/data/titles.ts', 'utf8');

// 官方/id → 版本表记录（用统一 id 反查）
const toUnified = (id) => {
  const n = Number(String(id).slice(1));
  return n >= 100000 ? 'h' + n : 'h' + n;
};
const infoOf = (hid) => {
  const card = byId.get(hid);
  if (card) return { where: '库内', name: card.name, rarity: card.rarity, faction: card.faction, troop: card.troopType, obtainable: card.isRelease !== false };
  const v = verById.get(String(Number(hid.slice(1)) >= 100000 ? hid.slice(1) : '1' + String(Number(hid.slice(1))).padStart(5, '0')));
  if (v)
    return {
      where: '官方有·库无',
      name: v.name,
      rarity: v.rarity,
      faction: v.faction,
      troop: v.troopType,
      season: v.season,
      obtainable: v.isRelease,
      note: v.isRelease ? '已上线但缺面板（进不了引擎）' : '绝版：不可再获取，已拥有可用',
    };
  return { where: '官方源无此 id', name: '?', note: '官网武将库 404（已实测 102050 / 5002）' };
};

const blocks = [...SRC.matchAll(/id: '(t\d+)',\s*\n\s*name: '([^']+)',([\s\S]*?)\n  },/g)];
const rows = [];
const missingAll = new Map(); // hid → {titles:Set}
let totalTrios = 0;
let okTrios = 0;
let okSoftTrios = 0;

for (const b of blocks) {
  const [, tid, name, body] = b;
  const trios = [...body.matchAll(/\[([^\]]*?)\]/g)]
    .map((m) => [...m[1].matchAll(/'(h\d+)'/g)].map((x) => x[1]))
    .filter((a) => a.length === 3);
  if (!trios.length) continue;
  totalTrios += trios.length;
  const ok = trios.filter((t) => t.every((id) => byId.has(id) && byId.get(id).isRelease !== false));
  const okSoft = trios.filter((t) => t.every((id) => byId.has(id)));
  okTrios += ok.length;
  okSoftTrios += okSoft.length;
  const members = [...new Set(trios.flat())];
  const missing = members.filter((id) => !byId.has(id));
  for (const id of missing) {
    if (!missingAll.has(id)) missingAll.set(id, { titles: new Set(), trioCount: 0 });
    missingAll.get(id).titles.add(name);
  }
  // 含缺失成员的三人组数
  const dead = trios.length - okSoft.length;
  if (missing.length) rows.push({ tid, name, trios: trios.length, ok: ok.length, okSoft: okSoft.length, dead, missing });
}

const L = [];
L.push('# 称号表（titles.ts）未入库成员 —— 细挖');
L.push('');
L.push(`生成时间：${new Date().toISOString()}`);
L.push('');
L.push('## 1. 这个文件是什么');
L.push('');
L.push('`src/data/titles.ts` 是**称号（羁绊）表**，不是配将表。机制：');
L.push('');
L.push('- 每个称号有 `memberIds`（并集，仅展示）和 `trios`（**判定只看三人组**）');
L.push('- 本队三名武将的 id 集合盖住任意一组 `trios` → 称号生效，给**全队**加四维点数');
L.push('- 数据来源：官方包称号表（tb_cfg），成员写的是**官方 hero id**，不是我们定的');
L.push('');
L.push('所以「引用了不在卡库的 id」的真实含义是：**这个三人组永远凑不齐**（缺一张我们没有的卡），而不是"称号坏了"。');
L.push('');
L.push('## 2. 总账');
L.push('');
L.push('| 指标 | 数值 |');
L.push('|---|---|');
L.push(`| 称号数 | ${rows.length ? blocks.length : blocks.length} |`);
L.push(`| 三人组总数 | ${totalTrios} |`);
L.push(`| 全员在库且**可再获取**的三人组 | ${okTrios}（${((okTrios / totalTrios) * 100).toFixed(1)}%） |`);
L.push(`| 全员在库（含绝版卡） | ${okSoftTrios}（${((okSoftTrios / totalTrios) * 100).toFixed(1)}%） |`);
L.push(`| 含未入库成员的称号 | ${rows.length} |`);
L.push(`| 完全失效的称号 | ${rows.filter((r) => r.okSoft === 0).map((r) => r.name).join('、') || '无'} |`);
L.push('');
L.push('## 3. 缺失 id 的三种身份（去重 38 个 / 按出现位置 41 处）');
L.push('');
L.push('| id | 身份 | 名字 | 星级 | 阵营兵种 | 状态 | 出现在称号 |');
L.push('|---|---|---|---|---|---|---|');
for (const [hid, meta] of [...missingAll.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
  const i = infoOf(hid);
  L.push(
    `| ${hid} | ${i.where} | ${i.name} | ${i.rarity ?? '—'} | ${i.faction ?? '—'}${i.troop ? '/' + i.troop : ''}${i.season && i.season !== 'N' ? '·' + i.season : ''} | ${i.note ?? '可再获取'} | ${[...meta.titles].join('、')} |`,
  );
}
L.push('');
const kind = { 库内: 0, '官方有·库无': 0, '官方源无此 id': 0 };
for (const [hid] of missingAll) kind[infoOf(hid).where]++;
L.push(`分类计数：官方有卡但库缺 **${kind['官方有·库无']}** 个（全是 is_release=0 绝版卡）/ 官方源根本没有 **${kind['官方源无此 id']}** 个 / 库内 ${kind['库内']} 个。`);
L.push('');
L.push('> 口径（用户 2026-12-06）：`is_release=0` = **不可再获取，但已拥有的号仍能使用**。');
L.push('> 所以第一类不是错误，而是"该三人组需要已拥有绝版卡"。');
L.push('');
L.push('## 4. 每个受影响的称号还剩几组');
L.push('');
L.push('| 称号 | 可触发（全员可获取） | 全员在库（含绝版） | 死组 | 缺的成员 |');
L.push('|---|---|---|---|---|');
for (const r of rows.sort((a, b) => a.ok - b.ok)) {
  L.push(`| ${r.name} | ${r.ok}/${r.trios} | ${r.okSoft}/${r.trios} | ${r.dead} | ${r.missing.join('、')} |`);
}
L.push('');
const ghost = [...missingAll.keys()].filter((hid) => infoOf(hid).where === '官方源无此 id');
L.push(`## 5. ${ghost.length} 个"官方源也没有"的 id`);
L.push('');
L.push('`' + ghost.join('` / `') + '`');
L.push('');
L.push('- 实测 `https://stzb.163.com/herolist/5002.html`、`/102050.html` 均 **404**，官网武将库不展示这些 id');
L.push('- `102xxx` 是 **SP 卡号段**（官方源里 102001 赵云 / 102012 姜维 … 都是 `is_sp_card=1`），102098/102099 应是**更新的 SP 卡**，我们这份官方源快照里没有');
L.push('- `5002–5007` 不在任何已知号段（官方源只有 3 / 100xxx / 102xxx / 110xxx / 130xxx / 132xxx / 140xxx）→ 疑为官方称号表内部的**未上线/废弃卡 id**');
L.push('- 结论：含这些 id 的三人组是**官方数据自带的死组**，与我们的卡库无关；要定名必须拿到官方称号表原文或废弃卡表');
L.push('');
L.push('## 6. 建议（不改官方数据的前提下）');
L.push('');
L.push('1. **titles.ts 的成员/三人组一个都不删**——它是官方数据，删了就是伪造；');
L.push('2. 给 `trios` 打派生标记（构建期算）：`dead`（含官方源无的 id）/ `needsLegacy`（含 is_release=0 卡）/ `ok`，配将时**只把 ok 组当目标**，其余仅展示；');
L.push('3. 页面称号面板显示「本称号 N 组可触发 / 共 M 组」，避免玩家以为称号全废；');
L.push('4. 8 个幽灵 id 单独挂「待官方包核对」清单，不阻塞其他工作。');
mkdirSync('_out_cbg', { recursive: true });
writeFileSync('_out_cbg/称号表未入库成员-细挖.md', L.join('\n') + '\n');
console.log(`已写 _out_cbg/称号表未入库成员-细挖.md`);
console.log(
  `称号 ${blocks.length} · 三人组 ${totalTrios} · 可获取 ${okTrios}(${((okTrios / totalTrios) * 100).toFixed(1)}%) · 含绝版 ${okSoftTrios} · 受影响称号 ${rows.length} · 缺失 id ${missingAll.size}`,
);
console.log('完全失效:', rows.filter((r) => r.okSoft === 0).map((r) => r.name).join('、') || '无');
