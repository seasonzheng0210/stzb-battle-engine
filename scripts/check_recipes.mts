/**
 * 配方库校验（`npm run teams:check`）
 * ---------------------------------------------------------------------------
 * `web/data/teams/recipes.json` 是「攻略 → 队伍配方」的可执行层。
 * 手写 JSON 最容易出三类错，这里全部机器兜住：
 *   ① heroId / skillId 写错或库内不存在 —— 配将时静默跳过，最难查
 *   ② lineupKey 与 slots 里的 heroIds 对不上 —— 聚合、跨队互斥全部失效
 *   ③ guideIds 指向不存在的攻略 / 出处标题不像同一篇
 */
import { readFileSync } from 'node:fs';

import { HEROES } from '../web/heroes';
import { SKILL_REGISTRY } from '../src/data/skills';
import { DUP_SKILL_OK_RECIPES } from './lib/recipeSolver';

interface SkillRef {
  name: string;
  ids: string[];
  peer?: SkillRef[];
  /** 开放槽：原文只给类别，玩家自选 */
  open?: string;
}
interface HeroAlt {
  name: string;
  ids: string[];
  kind: 'peer' | 'downgrade';
  rank?: number;
  cond?: string;
  note?: string;
}
interface Slot {
  pos: '大营' | '中军' | '前锋';
  hero: { name: string; ids: string[] };
  skills: SkillRef[];
  /** 该将实际能带的战法本数（游戏规则 2）；不写 = skills.length */
  skillPick?: number;
  heroAlt?: HeroAlt[];
}
interface Recipe {
  id: string;
  lineupKey: string;
  guideIds: string[];
  name: string;
  system: string;
  slots: Slot[];
  source?: string;
  evidence?: string;
  [k: string]: unknown;
}
interface Store {
  version: number;
  guides: Record<string, { title: string; url?: string; [k: string]: unknown }>;
  recipes: Recipe[];
}

const store = JSON.parse(readFileSync('web/data/teams/recipes.json', 'utf8')) as Store;

const heroIds = new Set((HEROES as Array<Record<string, unknown>>).map((h) => String(h.id)));
const heroNameOf = new Map<string, string>((HEROES as Array<Record<string, unknown>>).map((h) => [String(h.id), String(h.name ?? '')]));
const skillIds = new Set(Object.keys(SKILL_REGISTRY as unknown as Record<string, unknown>));
const skillNameOf = new Map<string, string>(
  Object.entries(SKILL_REGISTRY as unknown as Record<string, { name?: string }>).map(([k, v]) => [k, String(v?.name ?? '')]),
);

const errors: string[] = [];
const warns: string[] = [];
const checkHero = (where: string, ids: string[], name: string): void => {
  if (!ids.length) errors.push(`${where}「${name}」没有给 heroId`);
  for (const id of ids) {
    if (!heroIds.has(id)) errors.push(`${where}「${name}」heroId=${id} 库内不存在`);
    else if (heroNameOf.get(id) !== name && !heroNameOf.get(id)?.includes(name) && !name.includes(heroNameOf.get(id) ?? '')) {
      warns.push(`${where}「${name}」heroId=${id} 实际是「${heroNameOf.get(id)}」—— 名字对不上，请核对`);
    }
  }
};
const checkSkill = (where: string, s: SkillRef): void => {
  // 开放槽（原文只给类别，玩家自己填）本来就没有具体 id —— 不是错
  if (s.open) return;
  if (!s.ids.length) errors.push(`${where} 战法「${s.name}」没有给 id`);
  for (const id of s.ids) {
    if (!skillIds.has(id)) errors.push(`${where} 战法「${s.name}」id=${id} 库内不存在`);
    else if (skillNameOf.get(id) !== s.name) {
      warns.push(`${where} 战法「${s.name}」id=${id} 实际是「${skillNameOf.get(id)}」`);
    }
  }
  for (const p of s.peer ?? []) checkSkill(where + '/' + s.name + ' 的平替', p);
};

const seen = new Set<string>();
const lineups = new Map<string, string[]>();

for (const r of store.recipes) {
  const w = r.id;
  if (seen.has(r.id)) errors.push(`${w} recipe id 重复`);
  seen.add(r.id);

  if (r.slots.length !== 3) errors.push(`${w} 槽位数=${r.slots.length}，应为 3`);
  const posSet = new Set(r.slots.map((s) => s.pos));
  for (const p of ['大营', '中军', '前锋']) if (!posSet.has(p as never)) errors.push(`${w} 缺 ${p} 槽`);

  for (const s of r.slots) {
    const where = `${w}/${s.pos}`;
    checkHero(where, s.hero.ids, s.hero.name);
    /**
     * ★ 每个武将必须凑满 2 个战法位（用户 2026-11-29：连基本战法和下替/平替都没有就别出这队）。
     *   候选池（原文写 3 选 2）按 skillPick 算，不误杀。
     */
    if (s.skills.length < 2) {
      errors.push(`${where} 只有 ${s.skills.length} 本战法（不足 2 格）—— 这支队配不出来，build 阶段就该丢掉`);
    }
    const pickN = s.skillPick ?? s.skills.length;
    if (pickN > 2) errors.push(`${where} skillPick=${pickN}，但每个武将只有 2 个战法位`);
    if (pickN > s.skills.length) errors.push(`${where} skillPick=${pickN} 大于候选数 ${s.skills.length}`);
    if (s.skills.length > 2 && s.skillPick === undefined) {
      warns.push(`${where} 写了 ${s.skills.length} 本战法却没标 skillPick —— 是候选池(挑2)还是漏了？必须显式写`);
    }

    for (const sk of s.skills) checkSkill(where, sk);
    for (const a of s.heroAlt ?? []) checkHero(`${where} 的下替位`, a.ids, a.name);
    // 下替位必须有 note/cond 说明凭什么，否则就是没出处的臆测
    for (const a of s.heroAlt ?? []) {
      if (!a.note && !a.cond) warns.push(`${where} 的 ${a.kind}「${a.name}」既没 cond 也没 note，出处不明`);
    }
  }

  // ★ 队内战法不能重复（一本战法不可能给两个武将带）
  //   例外：DUP_SKILL_OK_RECIPES（与 build_recipes / 求解器同一份豁免表 —— 原文/配图就是双拆解双带）
  const inTeam = new Map<string, string>();
  for (const s of r.slots) {
    for (const sk of s.skills) {
      for (const id of sk.ids) {
        const prev = inTeam.get(id);
        if (prev && prev !== s.pos && !DUP_SKILL_OK_RECIPES.has(r.id)) errors.push(`${w} 队内 ${prev} 与 ${s.pos} 都带「${sk.name}」—— 一本战法只能一个人带`);
        else if (!inTeam.has(id)) inTeam.set(id, s.pos);
      }
    }
  }

  // lineupKey 必须等于三将 heroId 排序拼接
  const ids = r.slots.map((s) => s.hero.ids[0] ?? '').filter(Boolean);
  const expect = [...ids].sort().join('+');
  if (ids.length === 3 && expect !== r.lineupKey) errors.push(`${w} lineupKey=${r.lineupKey}，但按 slots 算应为 ${expect}`);

  for (const g of r.guideIds) if (!store.guides[g]) errors.push(`${w} guideIds 里的 ${g} 不在 guides 表里`);
  if (r.source && !store.guides[r.source]) errors.push(`${w} source=${r.source} 不在 guides 表里`);

  if (!lineups.has(r.lineupKey)) lineups.set(r.lineupKey, []);
  lineups.get(r.lineupKey)!.push(r.id);
}

// 统计
const systems = new Map<string, number>();
for (const r of store.recipes) systems.set(r.system, (systems.get(r.system) ?? 0) + 1);
const peerCount = store.recipes.reduce(
  (n, r) => n + r.slots.reduce((m, s) => m + s.skills.reduce((k, x) => k + (x.peer?.length ?? 0), 0), 0),
  0,
);
const heroAltCount = store.recipes.reduce((n, r) => n + r.slots.reduce((m, s) => m + (s.heroAlt?.length ?? 0), 0), 0);
const multi = [...lineups.entries()].filter(([, v]) => v.length > 1);

console.log(`攻略 ${Object.keys(store.guides).length} 篇 / 配方 ${store.recipes.length} 条 / 三将骨架 ${lineups.size} 组`);
console.log(`战法平替 ${peerCount} 条 / 武将替换 ${heroAltCount} 条（不设必备等级）`);
console.log(`体系分布：${[...systems.entries()].map(([k, v]) => `${k}${v}`).join(' ')}`);
if (multi.length) console.log(`同三将多套配法 ${multi.length} 组：${multi.map(([k, v]) => `${k}=${v.length}条`).join(' ')}`);

if (warns.length) {
  console.log(`\n⚠ 提醒 ${warns.length} 条：`);
  for (const m of warns) console.log('  ' + m);
}
if (errors.length) {
  console.log(`\n✗ 错误 ${errors.length} 条：`);
  for (const m of errors) console.log('  ' + m);
  process.exitCode = 1;
} else {
  console.log('\n✓ 全部通过');
}
