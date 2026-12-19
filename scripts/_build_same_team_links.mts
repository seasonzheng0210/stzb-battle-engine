/**
 * 生成「同队多配法共存」登记（2026-12-13）
 * ---------------------------------------------------------------------------
 * `web/data/guides/same_team_links.json` 登记「同一支队有几种配法、各自出处是什么」，
 * 是用户口径「有什么配什么」的显式台账 —— 语料里同队多套配法**不合并**，
 * 但要能回答「这几支是同一队的不同配法吗」。
 *
 * 本脚本从当前语料自动生成：
 *   · 同一 heroId 组合有 ≥2 套记录 → 一条登记（列出各套 id + 战法 + 出处）
 *   · 已有登记条目**保留**（里面有手写的原因说明，不覆盖）
 *
 * 用法：
 *   npx tsx scripts/_build_same_team_links.mts          # dry-run（只报告）
 *   npx tsx scripts/_build_same_team_links.mts --apply  # 写盘
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APPLY = process.argv.includes('--apply');
const VT = path.join(ROOT, 'web/data/guides/verified_teams.json');
const LINKS = path.join(ROOT, 'web/data/guides/same_team_links.json');

const vt = JSON.parse(fs.readFileSync(VT, 'utf8'));
const teams: any[] = vt.teams ?? [];

/** heroId 组合 → 记录们 */
const byCombo = new Map<string, any[]>();
for (const t of teams) {
  const ids = (t.slots ?? []).map((s: any) => String(s.heroIds?.[0] ?? '')).filter(Boolean);
  if (ids.length !== 3) continue;
  const k = [...ids].sort().join('·');
  if (!byCombo.has(k)) byCombo.set(k, []);
  byCombo.get(k)!.push(t);
}

/** 一支队的战法链摘要（按 pos 排序） */
function chainsOf(t: any): string[] {
  const order: Record<string, number> = { 大营: 0, 中军: 1, 前锋: 2 };
  return [...(t.slots ?? [])]
    .sort((a: any, b: any) => (order[a.pos] ?? 9) - (order[b.pos] ?? 9))
    .map((s: any) => (s.priority ?? []).join('+'));
}

/** 已有登记（按 id 集合去重，保留手写 reason） */
const linksDoc = fs.existsSync(LINKS) ? JSON.parse(fs.readFileSync(LINKS, 'utf8')) : { note: '', links: [] };
const existing = new Set<string>();
for (const l of linksDoc.links ?? []) {
  existing.add([...(l.ids ?? [])].sort().join('·'));
}

const added: any[] = [];
for (const [combo, list] of byCombo) {
  if (list.length < 2) continue;
  // ⚠️ 只登记**战法链真的不同**的组 —— 同组里若有两套战法链完全相同，
  //    那它们是「同一套配法被不同文章各记一遍」（duplicate），不是「多配法」。
  const chainSets = new Map<string, any[]>();
  for (const t of list) {
    const ck = chainsOf(t).join(' / ');
    if (!chainSets.has(ck)) chainSets.set(ck, []);
    chainSets.get(ck)!.push(t);
  }
  if (chainSets.size < 2) continue;

  const ids = list.map((t) => t.id).sort();
  const key = [...ids].sort().join('·');
  if (existing.has(key)) continue;
  const heroNames = (list[0].slots ?? []).map((s: any) => s.heroName).join('·');
  const detail = list
    .sort((a: any, b: any) => a.id.localeCompare(b.id))
    .map((t: any) => {
      const src = t.sources?.[0]?.title ?? '';
      return `${t.id}（${chainsOf(t).join(' / ')}；出自《${src}》）`;
    })
    .join('；');
  added.push({
    ids,
    reason: `同一支队（${heroNames}），${chainSets.size} 套原文实测配法，战法不同故分别保留、不合并。${detail}`,
  });
}

console.log(`语料 ${teams.length} 支，同队多配法组合 ${[...byCombo.values()].filter((l) => l.length >= 2).length} 组`);
console.log(`已有登记 ${linksDoc.links?.length ?? 0} 条，本次新增 ${added.length} 条`);
for (const a of added.slice(0, 5)) console.log(`  ${a.ids.join(' + ')}`);

if (!APPLY) {
  console.log('\n（dry-run。加 --apply 写盘）');
  process.exit(0);
}

linksDoc.links = [...(linksDoc.links ?? []), ...added];
linksDoc.note = linksDoc.note
  ?? '同队多配法共存登记：同一 heroId 组合有多套原文实测配法时各自成队、不合并（用户口径「有什么配什么」）。本文件由 scripts/_build_same_team_links.mts 生成，手写条目会保留。';
fs.writeFileSync(LINKS, JSON.stringify(linksDoc, null, 1), 'utf8');
console.log(`\n✓ 已写盘：${linksDoc.links.length} 条`);
