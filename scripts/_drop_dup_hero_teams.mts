/**
 * 标记「同一将占两格」的坏队为不可配（2026-12-13）
 * ---------------------------------------------------------------------------
 * 坏数据来源：语料里的 410 支 `gt-` 队来自 `_out_cbg/guide_reg/*.json`，
 * 那是 **LLM 解析代理**的产物 —— 它把一篇攻略的所有槽位**平铺**，
 * 丢了「哪三格是一套阵容」的边界 → 跨段落拼队 → 同一将占了两格。
 *
 * 玩家照配**组不出来**（一个大营一个中军不能是同一个将）→ 必须挡在配将池外。
 *
 * ⚠️ **不要物理删除**（2026-12-13 踩过的坑）：
 *   循环赛 base 存档 `_out_cbg/cross400.json` 是 797 队池的**汇总**战绩（w/d/l，没有逐场明细）。
 *   一旦从语料里删掉这 12 支，base 里每队仍带着「vs 这 12 支」的 12×20=240 场，
 *   而新比赛池里它们不存在 → **每队场次不一致**（老队 19300 vs 新队 19060），
 *   总胜≠总负，排名失真。扣掉这 240 场需要逐场明细，存档里没有 → 做不到。
 *
 *   所以正确做法：**保留在语料里 + 打 `engineNote` 标记**。
 *   配将时它们会被 `checkTeamSanity` 判为 DUP_HERO → 进 X 类 → 不进 A 类配将池，
 *   两个端口径都不受影响。
 *
 * 判据（唯一真源）：三格 heroIds 去重后不足 3 个 → 坏队。
 *   ⚠️ 与 `scripts/lib/dataSanity.ts` 的 DUP_HERO 一致，这里只是把该检查
 *      扩展到**存量**语料（当初注册器只对新登记的队跑硬闸）。
 *
 * 用法：
 *   npx tsx scripts/_drop_dup_hero_teams.mts          # dry-run（只列）
 *   npx tsx scripts/_drop_dup_hero_teams.mts --apply  # 打标记并写盘
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APPLY = process.argv.includes('--apply');
const VF = path.join(ROOT, 'web/data/guides/verified_teams.json');

const vt = JSON.parse(fs.readFileSync(VF, 'utf8'));
const teams: any[] = vt.teams ?? [];

const NOTE = '同一将占两格（LLM 解析产物跨段落拼队），玩家组不出来 → 不进配将池';
const NOTE_FEW = '有战法的格不足 2 格（原文未写全 / 跨体系拼队），玩家组不出来 → 不进配将池';

const tagged: any[] = [];
const untagged: string[] = [];

for (const t of teams) {
  const ids = (t.slots ?? []).map((s: any) => String(s.heroIds?.[0] ?? '')).filter(Boolean);
  const uniq = new Set(ids);
  const dupHero = ids.length < 3 || uniq.size !== ids.length;
  const withSkills = (t.slots ?? []).filter((s: any) => (s.priority ?? []).length > 0).length;
  const fewSkills = withSkills < 2;
  const note = dupHero ? NOTE : fewSkills ? NOTE_FEW : null;

  if (note && t.engineNote !== note) {
    tagged.push({
      id: t.id,
      name: t.name,
      slots: (t.slots ?? []).map((s: any) => `${s.pos}:${s.heroName}[${(s.priority ?? []).join('+')}]`).join(' | '),
      rank: t.rankCross ?? null,
    });
    if (APPLY) t.engineNote = note;
  } else if (!note && t.engineNote === NOTE) {
    untagged.push(t.id);
    if (APPLY) delete t.engineNote;
  }
}

console.log(`共 ${teams.length} 支，需打标记 ${tagged.length} 支：`);
for (const d of tagged) {
  console.log(`  ${d.id} ${d.name}  rank=${d.rank ?? '-'}`);
  console.log(`      ${d.slots}`);
}
if (untagged.length) console.log(`\n需清除标记（已修复）：${untagged.join(', ')}`);

if (!APPLY) {
  console.log('\n（dry-run。加 --apply 打标记）');
  process.exit(0);
}

vt.version = String(Number(vt.version ?? 2) + 1);
vt.generatedAt = new Date().toISOString();
fs.writeFileSync(VF, JSON.stringify(vt, null, 1), 'utf8');
console.log(`\n✓ 已打标记 ${tagged.length} 支（version ${vt.version}）`);
console.log('ℹ 这些队仍保留在语料里（不删），配将时进 X 类，不进 A 类配将池');
