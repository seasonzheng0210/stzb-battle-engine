/**
 * `engine/action` 目录入口的导出面必须**与拆分前逐名字一致**（P0-2 承诺）
 * ---------------------------------------------------------------------------
 * P0-2 把 `src/engine/action.ts`（11,750 行）拆成目录时，承诺「对外导出面逐名字一致」，
 * 外部所有 `from '../engine/action'` 的 import 点零改动。承诺本身没有测试兜底 ——
 * 做 P2-7 时顺手发现 `DEBUFF_TYPES` 在拆分前是**模块私有**（`const`，无 export），
 * 拆分后为跨文件可用补了 export，若无节制就会悄悄扩大对外导出面。
 *
 * 下面这份名单 = 拆分前 action.ts 的全部 export 名字 + P2-7 新增的 STATUS_CATALOG。
 * 改动导出面时，请连带更新本名单并说明理由。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as actionModule from '../src/engine/action';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

/**
 * 读源码前**必须剥注释**：本文件与 index.ts 的注释里都写了 `export { X } from '…'`
 * 这种**举例**（说明为什么要用 export type），不剥掉的话会被自己的正则当成真代码
 * 匹配出来 —— 自己踩自己（2026-10-26 第一次跑就误报了自己）。
 */
function stripComments(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))   // 保留行结构 → 行号仍准
    .replace(/(^|\s)\/\/[^\n]*/g, (m) => m.replace(/[^\n]/g, ' '));
}

const EXPECTED_EXPORTS: string[] = [
  'STATUS_CATALOG',
  'STATE_FIRST_WINS_TYPES',
  'consumeIgnoreEvasionCharge',
  'isStateFirstWins',
  'BasicHitProcEffect',
  'CombatContext',
  'DamageHitContext',
  'FirstAidCounter',
  'LockedCommand',
  'StackBuffEffect',
  'actUnit',
  'applyDamage',
  'applyTreasureAfterActive',
  'applyTreasureBasicHit',
  'avoidChargeRateOf',
  'casterTreasureKind',
  'consumeEvasion',
  'damageClassKey',
  'dealDotDamage',
  'decayWoundedPool',
  'effectiveMorale',
  'effectiveStat',
  'elephantImmuneToCommand',
  'getStatus',
  'grantSecondaryTroopStatuses',
  'hasRequiredSelfStatus',
  'hasStatus',
  'inflictStatus',
  'isBeneficialStatus',
  'markFirstHitReduceUsed',
  'outputConditionMatches',
  'pickExtraControlTarget',
  'recoverTroops',
  'removeBeneficialStatuses',
  'removeDebuffs',
  'statusMatchesHit',
  'sumReduce',
  'teamAttackRangesDistinct',
  'teamFactionsDistinct',
  'teamFactionsSame',
  'teamGendersMatch',
  'teamPassesTroopFilter',
  'teamTroopsDistinct',
  'teamTroopsSame',
  'tickRoundStartStatuses',
  'tickStatuses',
  'triggerActHooks',
  'triggerActiveSkill',
  'triggerAfterEnemyActWatch',
  'triggerAllyActCommands',
  'triggerAllyActStacks',
  'triggerAllyBeforeActiveCommands',
  'triggerAllyRecastCommands',
  'triggerBeforeActiveCommands',
  'triggerCommandSkills',
  'triggerCurseOnPursuit',
  'triggerDelayedOutputs',
  'triggerImperialDecrees',
  'triggerLastActStrike',
  'triggerOnAttrChange',
  'triggerPassiveAfterAct',
  'triggerPassiveAfterActive',
  'triggerPassiveSkills',
  'triggerPendingRoundOutputs',
  'triggerPostDelayedRoundStartCommands',
  'triggerPreparedEffectOnAct',
  'triggerRangeDecayPassives',
  'triggerRoundCommandOnAct',
  'triggerRoundEndChanceOutputs',
  'triggerRoundEndCommands',
  'triggerRoundStartChance',
  'troopRatioMatches',
  'updateTreasureOnHurt',
  // 宝物「虎啸」/「穿影」/「奋武」（11/4 甘肃联动三阶特技，2026-12-13 补）
  'triggerTreasureActStart',
  'treasureMainBoostTotal',
  'updateTreasureOnAttackHit',
  'fenwuStatusOf',
  'fenwuBypass',
];

describe('action 目录的导出面（P0-2 承诺的兜底）', () => {
  it('对外导出既不多也不少（多一个都会破坏「零改动」承诺）', () => {
    // 运行时导出 = Object.keys(module)
    const runtime = new Set(Object.keys(actionModule));
    // 类型导出**运行时不存在**（interface 被擦掉），只能从源码里读 `export type { … }` 列表。
    // ⚠️ 2026-10-26 踩过：index.ts 把类型和值混在一句 `export { … } from` 里转发，
    //    vite dev 下 esbuild 认不出是类型 → 保留成运行时导入 → 整页白屏（tsc 与 build 都发现不了）。
    //    所以类型必须单独用 `export type { … }` —— 本测试把这一条也钉住。
    const indexSrc = stripComments(readFileSync(join(ROOT, 'src/engine/action/index.ts'), 'utf8'));
    const typeExports = new Set<string>();
    for (const m of indexSrc.matchAll(/export\s+type\s*\{([\s\S]*?)\}/g)) {
      for (const s of m[1].split(',')) {
        const t = s.trim();
        if (t) typeExports.add(t.split(/\s+as\s+/).pop()!.trim());
      }
    }
    // 类型不能出现在普通 export 里（否则 vite dev 白屏）。
    // ⚠️ 判断要**独立**做（自己去目标文件看它是不是类型），不能拿 typeExports 去求交集 ——
    //    一旦有人把 `export type { X }` 整个改成 `export { X }`，typeExports 就空了，
    //    求交集恒为空 → 断言变成永远绿（自己骗自己）。
    const isTypeInSource = (source: string, name: string): boolean => {
      if (new RegExp(`export\\s+(?:declare\\s+)?(?:interface|type)\\s+${name}\\b`).test(source)) return true;
      for (const m of source.matchAll(/export\s+type\s*\{([\s\S]*?)\}/g)) {
        if (m[1].split(',').map((s) => s.trim()).filter(Boolean).includes(name)) return true;
      }
      return false;
    };
    const leakedTypes: string[] = [];
    for (const m of indexSrc.matchAll(/export\s*\{([\s\S]*?)\}\s*from\s*['"]([^'"]+)['"]/g)) {
      const spec = m[2];
      if (!spec.startsWith('.')) continue;
      const base = resolve(dirname(join(ROOT, 'src/engine/action/index.ts')), spec);
      const target = [base + '.ts', join(base, 'index.ts')].find((p) => existsSync(p));
      if (!target) continue;
      const src = stripComments(readFileSync(target, 'utf8'));
      for (const raw of m[1].split(',')) {
        const s = raw.trim();
        if (!s) continue;
        const orig = s.split(/\s+as\s+/)[0].trim();
        if (isTypeInSource(src, orig)) leakedTypes.push(`${orig} (from '${spec}')`);
      }
    }
    expect(
      leakedTypes,
      `这些类型出现在普通 export 里 → vite dev 会白屏，必须单独用 export type：${leakedTypes.join(' ')}`,
    ).toEqual([]);

    const actual = [...runtime, ...typeExports].sort();
    const expected = [...EXPECTED_EXPORTS].sort();
    expect(
      actual.filter((n) => !expected.includes(n)),
      '这些名字被新导出到了 `engine/action` 入口 —— 确认是有意为之后，把它们加进 EXPECTED_EXPORTS：',
    ).toEqual([]);
    expect(
      expected.filter((n) => !actual.includes(n)),
      '这些名字从 `engine/action` 入口消失了 —— 外部 import 点会直接编译失败：',
    ).toEqual([]);
  });

  it('名单本身不重复（手写名单最常见的错）', () => {
    expect(EXPECTED_EXPORTS.length).toBe(new Set(EXPECTED_EXPORTS).size);
  });
});
