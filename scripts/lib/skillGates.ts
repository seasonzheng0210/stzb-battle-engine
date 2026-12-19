/**
 * 配将**三闸**的单一实现（兵种限定 / 位置距离 / 属性适配）。
 * ---------------------------------------------------------------------------
 * 为什么单独抽成模块（2026-11-13）：
 *   这三道闸原来在 `plan_system.mts`（枚举）和 `audit_ladders.mts`（体检）里
 *   **各抄了一份**，注释还写着「改闸时两边一起改」。结果属性闸在 plan_system 里
 *   从「单一缩放属性」改成「形态 + 位置」之后，audit 那份没改 → 体检报出
 *   「肉步/流氓前锋阶梯过窄，18/35 个五星将一本合法战法都选不出」，
 *   而实际枚举早就能配了。工具自己骂自己，根源是判据有副本。
 *
 * 三闸各自的判据来源（都不是「我感觉」）：
 *   ① 兵种限定 —— `src/data/skillTroopTypes.ts` 从引擎 `troopTypes` 反推（全库 14 本）
 *   ② 位置距离 —— 大营的**伤害类主动**要 range≥4 才够到敌方中军/大营
 *   ③ 属性适配 —— 见 `attrFitsById()` 的注释（挨打向看位置，纯输出看向属性）
 */
import { SKILL_REGISTRY } from '../../src/data/skills';
import { heroDamageRoleOf } from '../advisor/slotFit';

/** 位置角色（与 `systemRules.ts` 的 `SlotRule['role']` 同集合） */
export type PosRole = 'tank' | 'support' | 'physDps' | 'stratDps';

export type SkillShape = {
  /** 伤害段的缩放属性；null = 无伤害段（或物理/谋略混伤） */
  dmg: 'physical' | 'strategy' | null;
  /** 是否有治疗/恢复段（含 rest / first_aid 这类状态） */
  heal: boolean;
  /** 治疗量是否按**谋略**缩放（strategyScaled）—— 物理将带收益极低 */
  healScaled: boolean;
  /** 是否带「挨打才有用」的标签：嘲讽/援护/减伤/规避/反击 */
  tanky: boolean;
};

const RAW = SKILL_REGISTRY as unknown as Record<string, Record<string, any>>;

const SHAPE_CACHE = new Map<string, SkillShape>();
export function skillShapeOfId(skillId: string | undefined): SkillShape {
  const id = skillId ?? '';
  const hit = SHAPE_CACHE.get(id);
  if (hit) return hit;
  const def = RAW[id];
  let shape: SkillShape = { dmg: null, heal: false, healScaled: false, tanky: false };
  if (def) {
    let ph = false;
    let st = false;
    let heal = false;
    let healScaled = false;
    const walk = (v: unknown): void => {
      if (!v || typeof v !== 'object') return;
      if (Array.isArray(v)) {
        v.forEach(walk);
        return;
      }
      const o = v as Record<string, unknown>;
      if (o.kind === 'strategy_damage') st = true;
      if (o.kind === 'physical_damage' || o.kind === 'positional_physical_damage') ph = true;
      // 治疗段：直接 kind=heal / 恢复类状态（rest=重整旗鼓、first_aid=急救）
      const isHeal =
        o.kind === 'heal' ||
        o.type === 'heal' ||
        o.type === 'rest' ||
        o.type === 'first_aid';
      if (isHeal) {
        heal = true;
        if (o.strategyScaled === true) healScaled = true;
      }
      for (const k of Object.keys(o)) walk(o[k]);
    };
    walk(def);
    const tags = new Set<string>(Array.isArray(def.tags) ? def.tags.map(String) : []);
    if (tags.has('heal')) heal = true;
    const tanky = ['taunt', 'cover', 'damage_reduce', 'evasion', 'retaliate'].some((t) => tags.has(t));
    // 物理 + 谋略 双伤害段（混伤主动）→ dmg 记 null，视作通用放行
    const dmg = ph && !st ? 'physical' : st && !ph ? 'strategy' : null;
    shape = { dmg, heal, healScaled, tanky };
  }
  SHAPE_CACHE.set(id, shape);
  return shape;
}

/**
 * 位置-距离闸：大营的主动战法 range≥4 才打得到敌方中军/大营；
 * range 2~3 只能刮敌方前锋（最硬的一格）——危崖困军(2)/破胆(3) 放大营是浪费格
 * （用户 2026-11-12 指出）。指挥/被动不吃位置距离，放行。
 * 只有**伤害类**主动才查距离：连战（自身连击）、增援/安抚军心（治疗友军）不吃距离，别误拦。
 */
export function posRangeOkById(skillId: string | undefined, pos: string): boolean {
  if (pos !== '大营') return true;
  const def = RAW[skillId ?? ''];
  if (!def || def.type !== 'active') return true;
  if (!Array.isArray(def.tags) || !def.tags.includes('damage')) return true;
  return Number(def.range ?? 5) >= 4;
}

/**
 * 属性适配闸（2026-11-12 用户抓出「物理吕布带谋略恢复【重整旗鼓】」，11-13 三次修定）。
 *
 * 判据只问一件事：**这本战法的收益是不是按武将的攻/谋缩放**。
 * ① **挨打向**（嘲讽/援护/减伤/规避/反击）→ 关，谁都一样：坦克带【以诱待来】
 *    【健卒不殆】【避其锋芒】是本职，物理前排照样带。
 *    （第一版把以诱待来按 heal 判成谋略战法 → 肉步前锋 3 个物理将全被拦 → **组合数归 0**）
 * ② **有伤害段** → 按伤害的缩放属性判：物理将不带谋略伤害本，谋略将不带物理伤害本。
 * ③ **无伤害段、但治疗量按谋略缩放**（重整旗鼓/安抚军心/三军之众）→ 物理将带收益极低，
 *    判成谋略本。**固定值治疗**（青囊秘要 150、擅兵不寡 180、兵无常势 250，strategyScaled=false）
 *    → 谁带都一样，放行。（第二版用「输出位不许带治疗」一刀切，把物理将常用的
 *    【兵无常势】也判成死档 —— 它恰恰是 self 固定值回血 + 属性 buff）
 */
export function attrFitsById(skillId: string | undefined, heroId: string | undefined, posRole: PosRole | string): boolean {
  const sh = skillShapeOfId(skillId);
  if (sh.tanky) return true;
  const role = heroDamageRoleOf(heroId ?? '');
  const lean = role === 'physical' || role === 'strategy' ? role : null; // both / 未知 → 不判
  if (!lean) return true;
  if (sh.dmg) return sh.dmg === lean;
  if (sh.heal && sh.healScaled) return lean === 'strategy';
  return true;
}
