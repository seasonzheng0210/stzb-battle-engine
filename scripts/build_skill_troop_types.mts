/**
 * 生成 `src/data/skillTroopTypes.ts` —— 战法的**兵种限制**
 * ---------------------------------------------------------------------------
 * 来源：`scripts/skill_extra.json`（网易战法库原始数据，647 条），字段 `soldierType`：
 * `弓步骑`（三种都能带）/ `步骑` / `步` / `弓` / `骑` / `弓步` / `弓骑`。
 *
 * 为什么现在才接（2026-10-28 用户报障）：
 *   用户指出「折戟强攻只能骑兵和步兵带」，而引擎给**弓兵的吕布**配了折戟强攻。
 *   一查才发现这个限制**从来就没进过引擎** —— `SKILL_REGISTRY` 里根本没这个字段，
 *   `skillFitsSlot` 只校验站位/伤害类型/扛伤定位，完全不看兵种。
 *   原始数据里 647 条战法有 **334 条**带限制（步 108 / 骑 106 / 弓 93 / 步骑 20 / 弓步 6 / 弓骑 1）
 *   → 不只折戟强攻，**任何弓将带步骑战法、步将带骑战法都是错的**。
 *
 * 匹配方式：按**战法名**对到内部 id（`SKILL_REGISTRY` 没存官方数字 id）。
 * ⚠️ 直接用 `SKILL_REGISTRY` 而不是正则抠源码 —— 正则漏了 1/4 的战法（格式不一）。
 *
 * 用法：`npx tsx scripts/build_skill_troop_types.mts`
 */
import fs from 'node:fs';
import path from 'node:path';
import { SKILL_REGISTRY } from '../src/data/skills';

const ROOT = path.resolve(import.meta.dirname, '..');
const EXTRA = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/skill_extra.json'), 'utf8')) as Array<{
  name?: string;
  soldierType?: string;
}>;

const TROOP: Record<string, string> = { 步: 'infantry', 弓: 'archer', 骑: 'cavalry' };
const ALL = ['infantry', 'archer', 'cavalry'];

const byName = new Map<string, string[]>();
const clash: string[] = [];
for (const s of EXTRA) {
  const nm = (s.name ?? '').trim();
  const st = (s.soldierType ?? '').trim();
  if (!nm || !st) continue;
  const set = [...new Set(st.split('').map((c) => TROOP[c]).filter(Boolean))].sort();
  const prev = byName.get(nm);
  if (prev && prev.join() !== set.join()) clash.push(`${nm}: ${prev.join('/')} vs ${set.join('/')}`);
  byName.set(nm, set);
}
if (clash.length) console.log(`同名不同限制 ${clash.length} 条（保留最后一条）：\n  ${clash.slice(0, 8).join('\n  ')}`);

const out: Record<string, string[]> = {};
const unmatched: string[] = [];
for (const [id, def] of Object.entries(SKILL_REGISTRY) as Array<[string, { name?: string }]>) {
  const set = byName.get(String(def.name ?? '').trim());
  if (!set) {
    unmatched.push(String(def.name ?? id));
    continue;
  }
  if (set.length === ALL.length) continue; // 三种都能带 = 无限制，不写进表
  out[id] = set;
}

const lines = Object.keys(out)
  .sort()
  .map((id) => `  ${id}: [${out[id].map((t) => `'${t}'`).join(', ')}],`);

const body = `/**
 * 战法的**兵种限制**（自动生成，勿手改）
 * ---------------------------------------------------------------------------
 * 由 \`scripts/build_skill_troop_types.mts\` 从 \`scripts/skill_extra.json\` 的
 * \`soldierType\` 字段生成。**表里没有的战法 = 三种兵种都能带**（官方写「弓步骑」）。
 *
 * 依据（2026-10-28 用户报障）：「折戟强攻只能骑兵和步兵带」，引擎却给弓兵的吕布配了它。
 * 原始数据 647 条战法里 334 条带限制，之前一条都没进引擎 ——
 * 也就是说「弓将带步骑战法」「步将带骑战法」这类错配一直是放行的。
 *
 * 覆盖：注册表 ${Object.keys(SKILL_REGISTRY).length} 个战法，其中 ${Object.keys(out).length} 个带兵种限制。
 * 未匹配 ${unmatched.length} 条（引擎自造/百家战法，官方库里没有同名条目）。
 */
import type { TroopType } from '../engine/types';

export const SKILL_TROOP_TYPES: Record<string, TroopType[]> = {
${lines.join('\n')}
};

/** 该战法能不能被这种兵种携带（表里没有 = 三种都行） */
export function skillAllowedForTroop(skillId: string, troop: TroopType | string | undefined): boolean {
  const limit = SKILL_TROOP_TYPES[skillId];
  if (!limit) return true;
  if (!troop) return true;
  return limit.includes(troop as TroopType);
}

/** 战法的兵种限制（null = 无限制），调试/展示用 */
export function troopLimitOf(skillId: string): TroopType[] | null {
  return SKILL_TROOP_TYPES[skillId] ?? null;
}
`;

fs.writeFileSync(path.join(ROOT, 'src/data/skillTroopTypes.ts'), body);
console.log(
  `✓ 写入 src/data/skillTroopTypes.ts：注册表 ${Object.keys(SKILL_REGISTRY).length} 个战法，` +
    `${Object.keys(out).length} 个带兵种限制，未匹配 ${unmatched.length} 条`,
);
if (unmatched.length) console.log(`  未匹配：${unmatched.slice(0, 12).join('、')}${unmatched.length > 12 ? ' …' : ''}`);
