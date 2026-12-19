/**
 * 对现有语料跑一次槽位归一化（构建管线里的同一实现）
 * 用法：node_modules/.bin/tsx scripts/normalize_corpus_slots.ts [--apply]
 */
import { readFileSync, writeFileSync } from 'node:fs';

import { normalizeSlots } from './lib/normalizeSlots';

const APPLY = process.argv.includes('--apply');
const targets = ['web/data/guides/verified_teams.json', 'web/data/guides/web_guide_teams.json'];

for (const f of targets) {
  let doc;
  try {
    doc = JSON.parse(readFileSync(f, 'utf8'));
  } catch {
    continue;
  }
  const stat = normalizeSlots(doc);
  console.log(
    `${f}: 清空非法二级兵种 ${stat.clearedSecondaryTroop} · 同步阵营 ${stat.syncedFaction} · 同步兵种 ${stat.syncedTroop}`,
  );
  for (const l of stat.log.slice(0, 15)) console.log('  ' + l);
  if (stat.log.length > 15) console.log(`  …另有 ${stat.log.length - 15} 条`);
  if (APPLY) writeFileSync(f, JSON.stringify(doc, null, 1));
}
console.log(APPLY ? '✅ 已写盘' : '[dry] 未写盘');
