/**
 * 诊断：官方阵容的**攻略原配战法**逐格能不能通过 skillFitsSlot
 * ---------------------------------------------------------------------------
 * 用途：方案卡上「攻略战法命中 x%」偏低时，先查是攻略战法被判定为不适配，
 *       还是被决赛的 L2 战法搜索覆盖掉了（两者表现一样，修法完全不同）。
 *
 * 跑法：npx tsx scripts/_diag_lineup_skills.mts [lineupId]
 */
import { OFFICIAL_LINEUPS } from '../scripts/advisor/lineups';
import { skillFitsSlot, slotContext, skillIsEnemyToolOnly } from '../scripts/advisor/slotFit';

const POS = ['大营', '中军', '前锋'] as const;
const want = process.argv[2];
const targets = want ? OFFICIAL_LINEUPS.filter((l) => l.id === want) : OFFICIAL_LINEUPS.slice(0, 6);

for (const lu of targets) {
  console.log(`\n===== ${lu.id} 「${lu.name}」（${lu.system ?? '—'}）=====`);
  lu.slots.forEach((s, i) => {
    const hid = s.heroIds[0] ?? '';
    const ctx = slotContext(hid, POS[i] ?? '中军');
    const verdict = s.skills
      .flat()
      .map((sid) => `${sid}${skillFitsSlot(sid, ctx) ? '✓' : '✗'}${skillIsEnemyToolOnly(sid) ? '(工具)' : ''}`);
    console.log(
      `  ${POS[i]} ${s.name.padEnd(6)} role=${ctx.combatRole}/${ctx.damageRole}  ${verdict.join(' ')}`,
    );
  });
}
