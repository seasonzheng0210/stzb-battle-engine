/**
 * 从 lineups.ts 的 JSDoc 注释里抽取「攻略原文摘句」（`npm run teams:quotes`）
 * ---------------------------------------------------------------------------
 * 用户 2026-11-29 指出：太监队·张角法刀 那篇（ds.163 5e6ce49b）原文明明逐格给了
 *   大营张角 落雷/迷阵/深谋远虑/河内世泽+楚歌四起/风声鹤唳
 *   中军十常侍 掎角之势/焰焚萁轸/水淹七军/绝水遏敌/极火佐攻/河内世泽/众谋不懈
 *   前锋甄洛 百战精兵/六守精兵+避其锋芒/无心恋战
 * 但核对器判「只提到一本」。
 *
 * 根因：**原文逐格摘句写在 JSDoc 注释里，notes 只有概述**。
 *   核对器 / 配方库 / 页面读的都是 `notes`，注释在运行时根本不存在。
 *   于是全库大面积误判「无原文摘句」。
 *
 * 本脚本把注释里带「」的原文句抽成 JSON，作为**第二证据源**喂给核对器。
 * 不改 notes、不改源码 —— 只让已有证据重新可见。
 */
import { readFileSync, writeFileSync } from 'node:fs';

const SRC = 'scripts/advisor/lineups.ts';
const OUT = 'web/data/teams/source_quotes.json';

const text = readFileSync(SRC, 'utf8');

/**
 * 抽句规则：
 *   · 只取「…」里的内容（原文引用一律带书名/引号）
 *   · 长度 ≥ 8：太短的多半是名词（「肉控」），不当语法证据
 *   · 丢掉纯推断句（含「本库/我按/推断/命名」）
 */
const BAD = /本库|我按|推断|命名|待补|未建模/;

interface Entry {
  id: string;
  quotes: string[];
}

const entries: Entry[] = [];

const idRe = /\bid:\s*'([A-Za-z0-9_]+)'/g;
let m: RegExpExecArray | null;
while ((m = idRe.exec(text))) {
  const id = m[1]!;
  const idPos = m.index;

  // 向前找最近的注释结束 */，再找它的起点 /**
  const end = text.lastIndexOf('*/', idPos);
  if (end < 0) continue;
  // */ 与 id 之间必须是纯空白（否则注释不属于这个对象）
  if (text.slice(end + 2, idPos).trim() !== '') continue;
  // 注释不能是已处理过的上一段（用 end 距离限制）
  const start = text.lastIndexOf('/**', end);
  if (start < 0) continue;
  // 注释块内不能有另一个 id:（说明跨了对象）
  const block = text.slice(start, end + 2);
  if (/\bid:\s*'/.test(block)) continue;

  const quotes: string[] = [];
  for (const q of block.matchAll(/「([^」]+)」/g)) {
    const s = q[1]!.trim();
    if (s.length < 8) continue;
    if (BAD.test(s)) continue;
    if (!quotes.includes(s)) quotes.push(s);
  }
  // 双引号写法（少数文章用 "")
  for (const q of block.matchAll(/"([^"]{10,})"/g)) {
    const s = q[1]!.trim();
    if (BAD.test(s)) continue;
    if (!quotes.includes(s)) quotes.push(s);
  }

  if (quotes.length) entries.push({ id, quotes });
}

const out = {
  generatedAt: new Date().toISOString(),
  _doc: '从 lineups.ts 的 JSDoc 注释里抽出的攻略原文摘句，作为核对器的第二证据源（notes 之外的补充）。',
  quotes: Object.fromEntries(entries.map((e) => [e.id, e.quotes])),
};

writeFileSync(OUT, JSON.stringify(out, null, 2), 'utf8');

const total = entries.reduce((n, e) => n + e.quotes.length, 0);
console.log(`抽出 ${entries.length} 支队伍的原文摘句，共 ${total} 句`);
console.log(`已写 ${OUT}`);
