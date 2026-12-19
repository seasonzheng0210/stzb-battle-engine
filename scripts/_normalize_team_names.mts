/**
 * 语料队名规范化落盘（2026-12-13）
 * ---------------------------------------------------------------------------
 * 把 `gt-` 队（LLM 解析产物）的 name 从**攻略标题**改成规范三将名，
 * 让语料文件本身自洽 —— 前端/其他脚本直接读文件时看到的是队名而不是标题。
 *
 * ⚠️ 原攻略标题**不丢**：仍在 `sources[0].title` 里，溯源照旧。
 *
 * 用法：
 *   npx tsx scripts/_normalize_team_names.mts          # dry-run（只报告）
 *   npx tsx scripts/_normalize_team_names.mts --apply  # 写盘
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeCorpusNames } from './lib/corpusNaming';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APPLY = process.argv.includes('--apply');
const VF = path.join(ROOT, 'web/data/guides/verified_teams.json');

const vt = JSON.parse(fs.readFileSync(VF, 'utf8'));
const teams: any[] = vt.teams ?? [];

const before = teams.map((t) => t.name);
const changed = normalizeCorpusNames(teams, ['gt-']);

console.log(`语料 ${teams.length} 支，改动 ${changed} 支`);
for (let i = 0; i < teams.length; i += 1) {
  if (before[i] !== teams[i].name && i < 8) {
    console.log(`  ${teams[i].id}：「${before[i]}」 → 「${teams[i].name}」`);
  }
}

if (!APPLY) {
  console.log('\n（dry-run。加 --apply 写盘）');
  process.exit(0);
}

vt.version = String(Number(vt.version ?? 2) + 1);
vt.generatedAt = new Date().toISOString();
fs.writeFileSync(VF, JSON.stringify(vt, null, 1), 'utf8');
console.log(`\n✓ 已落盘（version ${vt.version}）`);
