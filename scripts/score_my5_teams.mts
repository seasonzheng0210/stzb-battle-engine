/**
 * **这五队的评分**（截图 2026-11-01 20:46 五张「部队阵容」）
 *
 * 口径 = 2026-11-01 新评分体系（`scripts/lib/layeredPool.ts`）：
 *   B 平均层 = 318 支攻略队 + 17 支热预（白板 45 级），10 场/对手
 *   C 基线层 = 8 支旧固定集，40 场/对手
 *   综合 = B×0.85 + C×0.15   （A 满红锚点层已按用户口径取消）
 *   我方：逐将红度来自截图提取的 `web/data/my_redness.json`；等级用截图上的真实等级；
 *        宝物用截图上实际装备的那件（引擎库里没有的印类记为无宝物）
 *
 * ⚠ 引擎没有「战法等级」这个输入维度 → 战法一律按满级算。
 *   截图上 击势 Lv.4 / 始计 Lv.5 / 胜兵求战 Lv.8 / 势无虚动 Lv.7 / 健卒不殆 Lv.6 / 磐阵善守 Lv.7 /
 *   空城 Lv.8 / 伐谋 Lv.8 实际没满，这五队分数因此**偏高**，尤其第 4 队（击势 4 级、始计 5 级）。
 */
import { writeFileSync } from 'node:fs';
import { SKILL_REGISTRY } from '../src/data/skills';
import { TREASURES } from '../src/data/treasures';
import { scoreLayered, loadMyRedness, fmtLayered, WEIGHTS, buildLayers } from './lib/layeredPool';

const SID = new Map<string, string>();
for (const s of Object.values(SKILL_REGISTRY) as unknown as Array<Record<string, any>>) SID.set(String(s.name), String(s.id));
const TID = new Map<string, number>();
for (const t of TREASURES as unknown as Array<Record<string, any>>) TID.set(String(t.name).trim(), Number(t.id));

const sid = (n: string): string => {
  const id = SID.get(n);
  if (!id) throw new Error(`战法「${n}」不在注册表`);
  return id;
};

interface SlotDef { pos: '大营' | '中军' | '前锋'; name: string; id: string; lv: number; extra: string[]; tre: string | null }
interface TeamDef { idx: number; tag: string; slots: SlotDef[] }

const TEAMS: TeamDef[] = [
  {
    idx: 1, tag: '吕布 / 木鹿大王 / 貂蝉（群弓 · 鬼吕）',
    slots: [
      { pos: '大营', name: '吕布', id: 'h479', lv: 48, extra: ['百战精兵', '凤仪亭'], tre: '彤素' },
      { pos: '中军', name: '木鹿大王', id: 'h452', lv: 46, extra: ['掎角之势', '知己知彼'], tre: '钢刀' },
      { pos: '前锋', name: '貂蝉', id: 'h337', lv: 46, extra: ['形兵之极', '空城'], tre: '环首刀' },
    ],
  },
  {
    idx: 2, tag: '庞统 / 刘备 / 董卓（蜀肉步）',
    slots: [
      { pos: '大营', name: '庞统', id: 'h477', lv: 44, extra: ['诱敌深入', '三术奇谋'], tre: '寒金匕首' },
      { pos: '中军', name: '刘备', id: 'h16', lv: 44, extra: ['步步为营', '妖术'], tre: '八楞镔铁锤' },
      { pos: '前锋', name: '董卓', id: 'h480', lv: 42, extra: ['以诱待来', '健卒不殆'], tre: '八楞镔铁锤' },
    ],
  },
  {
    idx: 3, tag: '曹纯 / 文鸯 / 张辽（菜刀）',
    slots: [
      { pos: '大营', name: '曹纯', id: 'h498', lv: 46, extra: ['长兵方阵', '温酒斩将'], tre: null },
      { pos: '中军', name: '文鸯', id: 'h704', lv: 44, extra: ['势无虚动', '疾击其后'], tre: '元戎' },
      { pos: '前锋', name: '张辽', id: 'h27', lv: 46, extra: ['一夫当关', '反计之策'], tre: null },
    ],
  },
  {
    idx: 4, tag: 'SP赵云 / 诸葛亮 / 司马炎',
    slots: [
      { pos: '大营', name: 'SP赵云', id: 'h102001', lv: 43, extra: ['胜兵求战', '击势'], tre: null },
      { pos: '中军', name: '诸葛亮', id: 'h496', lv: 43, extra: ['始计', '浑水摸鱼'], tre: '白团扇' },
      { pos: '前锋', name: '司马炎', id: 'h703', lv: 43, extra: ['擅兵不寡', '重整旗鼓'], tre: '三尖刀' },
    ],
  },
  {
    idx: 5, tag: '荀彧 / 贾诩 / 郭嘉（魏智）',
    slots: [
      { pos: '大营', name: '荀彧', id: 'h24', lv: 43, extra: ['众谋不懈', '焰焚箕轸'], tre: null },
      { pos: '中军', name: '贾诩', id: 'h618', lv: 40, extra: ['楚歌四起', '伐谋'], tre: '链锤' },
      { pos: '前锋', name: '郭嘉', id: 'h476', lv: 43, extra: ['磐阵善守', '锋矢'], tre: '钢刀' },
    ],
  },
];

const REDNESS = loadMyRedness();
const L = buildLayers();
console.log(`B 层 ${L.avg.entries.length} 支 × ${L.avg.runs} 场　C 层 ${L.base.entries.length} 支 × ${L.base.runs} 场　权重 ${WEIGHTS.avg}/${WEIGHTS.base}`);

type Row = {
  idx: number; tag: string; avg: number; base: number; composite: number; hw: number;
  worst: { note: string; winRate: number };
  slots: Array<{ pos: string; name: string; id: string; lv: number; red: number; skills: string[]; treasure: string | null }>;
};
const rows: Row[] = [];

for (const t of TEAMS) {
  const plan = {
    slots: t.slots.map((s) => ({ position: s.pos, heroId: s.id, level: s.lv, skillIds: s.extra.map(sid) })),
  };
  const treasureOf = new Map<string, { treasureId: number; level: number }>();
  for (const s of t.slots) {
    if (!s.tre) continue;
    const id = TID.get(s.tre);
    if (!id) throw new Error(`宝物「${s.tre}」不在库`);
    treasureOf.set(s.id, { treasureId: id, level: 10 });
  }
  const t0 = Date.now();
  const r = await scoreLayered(plan, { rednessOf: REDNESS, treasureOf });
  console.log(`\n第 ${t.idx} 队 ${t.tag}　${((Date.now() - t0) / 1000).toFixed(0)}s　${fmtLayered(r)}`);
  console.log(`   最差对手：${r.worstAvg.note} ${(r.worstAvg.winRate * 100).toFixed(0)}%`);
  rows.push({
    idx: t.idx, tag: t.tag, avg: r.avg, base: r.base, composite: r.composite, hw: r.compositeHalfWidth,
    worst: r.worstAvg,
    slots: t.slots.map((s) => ({
      pos: s.pos, name: s.name, id: s.id, lv: s.lv, red: REDNESS.get(s.id) ?? 0,
      skills: s.extra, treasure: s.tre,
    })),
  });
}

// ── 跨队冲突（同一战法只能有一份使用资格）──
const use = new Map<string, number[]>();
for (const r of rows) for (const s of r.slots) for (const k of s.skills) use.set(k, [...(use.get(k) ?? []), r.idx]);
const dup = [...use].filter(([, v]) => v.length > 1);

const sum = rows.reduce((a, r) => a + r.composite, 0);
const md: string[] = [];
const p = (v: number) => (v * 100).toFixed(1) + '%';
md.push('# 这五队 · 评分（2026-11-01 新口径）', '');
md.push(`口径：B 平均层 ${L.avg.entries.length} 支（攻略队 + 白板热预）× ${L.avg.runs} 场　C 基线 8 支 × ${L.base.runs} 场`);
md.push(`综合 = B×${WEIGHTS.avg} + C×${WEIGHTS.base}；逐将红度取自截图、宝物用截图实际装备、等级用截图真实等级`);
md.push('', `## 合计 ${p(sum)}　平均 ${p(sum / rows.length)}`, '');
md.push('| 队 | 阵容 | B 平均 | C 基线 | **综合** | 半宽 |');
md.push('|---|---|---|---|---|---|');
for (const r of [...rows].sort((a, b) => b.composite - a.composite))
  md.push(`| ${r.idx} | ${r.tag} | ${p(r.avg)} | ${p(r.base)} | **${p(r.composite)}** | ±${(r.hw * 100).toFixed(1)} |`);
md.push('');
for (const r of rows) {
  md.push(`### 第 ${r.idx} 队　${r.tag}`);
  md.push(`  B ${p(r.avg)}　C ${p(r.base)}　综合 ${p(r.composite)} ±${(r.hw * 100).toFixed(1)}　最差对手 ${r.worst.note} ${p(r.worst.winRate)}`);
  for (const s of r.slots) md.push(`  ${s.pos}　${s.name}(${s.id}) Lv.${s.lv} ${s.red}红　+${s.skills.join(' + ')}　【${s.treasure ?? '无宝物（库里没有这件印）'}】`);
  md.push('');
}
md.push('## 跨队战法重复', dup.length ? dup.map(([k, v]) => `${k}（队 ${v.join('/')}）`).join('、') : '无');
const text = md.join('\n');
console.log('\n' + text);

writeFileSync('_my5_scored.json', JSON.stringify({ weights: WEIGHTS, teams: rows, dupSkills: dup }, null, 1), 'utf8');
writeFileSync('_my5_scored.md', text, 'utf8');
