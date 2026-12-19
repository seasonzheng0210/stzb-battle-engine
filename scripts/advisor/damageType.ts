/**
 * 配将 Agent · **伤害类型适配**（物理将 / 谋略将 ↔ 物理战法 / 谋略战法）
 * ---------------------------------------------------------------------------
 * 用户 2026-10-25 指出：「陈到是物理性攻击武将，你给他配谋略性战法，
 * 我很怀疑你的配将水平」—— 查证后**确实存在，错配率 50%**：
 *   · XP黄忠（攻 205 / 谋 97）配了「不攻」（strategy_damage）
 *   · 沙摩柯（攻 210 / 谋 **54**）配了「不攻」（strategy_damage）
 *
 * 根因：`buildSkillPool` 只按「品级 + 机制标签」选战法，
 * **从不读战法的 `output.kind`（physical_damage / strategy_damage）**，
 * 也不管武将面板是攻高还是谋高。S 级的谋略战法自然会被分给物理将。
 *
 * 本模块提供三件事（全是纯函数）：
 *   ① `skillDamageKind(id)`  —— 战法是物理伤害 / 谋略伤害 / 无伤害段
 *   ② `heroDamageRole(id)`   —— 武将是物理将 / 谋略将 / 双修
 *   ③ `skillsForHero(...)`   —— 按武将定位过滤战法池
 */
import { SKILL_REGISTRY } from '../../src/data/skills';
import { buildGeneral } from '../../web/heroes';

/** 战法的伤害类型 */
export type DamageKind = 'physical' | 'strategy';

/**
 * 读战法的伤害类型（递归走容器）。
 *
 * 引擎里伤害段可能挂在 `chance_group` / `random_pick` / `morale_branch` / `conditional`
 * 等容器内层（见 `src/engine/action.ts` 的 `isDamageClassSkill`），所以必须递归。
 * 一个战法同时有物理和谋略伤害时，返回**第一个**遇到的（按 output 顺序）。
 */
export function skillDamageKind(skillId: string): DamageKind | null {
  const def = SKILL_REGISTRY[skillId] as unknown as Record<string, unknown> | undefined;
  if (!def) return null;

  // ⚠️ **先看 `chainSkillPickGroups`**（链式随机发动）。
  //    踩过的坑（用户 2026-10-25 指出「河内只适合谋略型武将」）：
  //    河内世泽的 `output` 里只有一个 conditional（司马懿带时减伤 10%），**没有伤害段**，
  //    它的本体在 `chainSkillPickGroups`：随机发动 落雷/迷阵/溃堤/夹攻 + 伐谋/雀伏/火辎/毒泉
  //    —— 这 8 个里 7 个是**谋略伤害**（只有毒泉是无伤害的恐慌）。
  //    只读 output → 判成"无伤害段通用战法" → 物理将（陈到）也能配 → 打不出伤害。
  const groups = def.chainSkillPickGroups as Array<{ skillIds?: string[] }> | undefined;
  if (Array.isArray(groups)) {
    let sawStrategy = false;
    for (const g of groups) {
      for (const sub of g.skillIds ?? []) {
        const subDef = SKILL_REGISTRY[sub] as unknown as Record<string, unknown> | undefined;
        const j = JSON.stringify(subDef?.output ?? '');
        if (/physical_damage|positional_physical_damage/.test(j)) return 'physical';
        if (/strategy_damage/.test(j)) sawStrategy = true;
      }
    }
    if (sawStrategy) return 'strategy';
  }

  const outs = Array.isArray(def.output) ? def.output : [def.output];
  const walk = (arr: unknown[]): DamageKind | null => {
    for (const o of arr) {
      if (!o || typeof o !== 'object') continue;
      const r = o as Record<string, unknown>;
      // 直接伤害段
      if (r.kind === 'physical_damage' || r.kind === 'positional_physical_damage') return 'physical';
      if (r.kind === 'strategy_damage') return 'strategy';
      // 容器：chance_group.outputs / random_pick.options / morale_branch.* / conditional.*
      for (const key of ['outputs', 'options', 'branches']) {
        const sub = r[key];
        if (Array.isArray(sub)) {
          const flat: unknown[] = [];
          for (const x of sub) {
            if (Array.isArray(x)) flat.push(...x);
            else flat.push(x);
          }
          const got = walk(flat);
          if (got) return got;
        }
      }
      // conditional / morale_branch 可能把 outputs 挂在任意子对象里
      for (const v of Object.values(r)) {
        if (v && typeof v === 'object' && !Array.isArray(v)) {
          const sub = (v as Record<string, unknown>).outputs;
          if (Array.isArray(sub)) {
            const got = walk(sub);
            if (got) return got;
          }
        }
      }
    }
    return null;
  };
  return walk(outs);
}

/**
 * 战法给**携带者自己**挂的「伤害增益」属于哪种类型（`physical` / `strategy` / `null` = 不限）。
 *
 * 用户 2026-10-27：「**击势是物理武将带的**，你这个击势是从哪里来的」。
 * 击势的定义：
 *   `inflict_status{ status:{ type:'damage_boost', damageType:'physical', rate:0.5,
 *                            direction:'caused' }, target:'self' }`
 * 也就是「**自身**造成的**物理**伤害 +50%」。谋略将（大乔）带了 = 一点收益都没有。
 *
 * 但 `skillDamageKind` 只认「有没有 damage 段」，击势没有伤害段 → 返回 null →
 * `skillFitsSlot` 里一句 `if (!kind) return true` 直接放行。这就是它溜到大乔身上的原因。
 *
 * 注意区分：
 *   · **自身向**增益（`target:'self'` 或 `direction:'caused'` + self）→ 必须类型匹配
 *   · **给队友/全体**的增益（神兵天降 targetSide:enemy、大赏三军 targetSide:ally）
 *     → 携带者自己是什么类型无所谓，**不能**因为类型不符就排除
 */
export function skillSelfBoostKind(skillId: string): DamageKind | null {
  const def = SKILL_REGISTRY[skillId] as unknown as Record<string, unknown> | undefined;
  if (!def) return null;
  const outs = Array.isArray(def.output) ? def.output : [def.output];

  const walk = (arr: unknown[]): DamageKind | null => {
    for (const o of arr) {
      if (!o || typeof o !== 'object') continue;
      const r = o as Record<string, unknown>;
      if (r.kind === 'inflict_status') {
        const st = r.status as Record<string, unknown> | undefined;
        const selfTargeted = r.target === 'self' || r.targetMode === 'self';
        if (st?.type === 'damage_boost' && selfTargeted) {
          const t = st.damageType;
          if (t === 'physical' || t === 'strategy') return t;
        }
      }
      for (const key of ['outputs', 'options', 'branches']) {
        const sub = r[key];
        if (Array.isArray(sub)) {
          const flat: unknown[] = [];
          for (const x of sub) if (Array.isArray(x)) flat.push(...x); else flat.push(x);
          const got = walk(flat);
          if (got) return got;
        }
      }
      for (const v of Object.values(r)) {
        if (v && typeof v === 'object' && !Array.isArray(v)) {
          const sub = (v as Record<string, unknown>).outputs;
          if (Array.isArray(sub)) {
            const got = walk(sub);
            if (got) return got;
          }
        }
      }
    }
    return null;
  };
  return walk(outs);
}

/** 武将的伤害定位 */
export type HeroRole = 'physical' | 'strategy' | 'both';/**
 * 判断武将是物理将还是谋略将（**用 buildGeneral 算真实面板**）。
 *
 * ⚠️ `web/data/heroes.json` 里**没有** attack/strategy 字段（只有 id/name/faction/troopType/
 * cost/mainSkillId 等），必须用 `buildGeneral` 按等级成长算出来。
 * 阈值 1.15：攻明显高于谋才算物理将，否则算双修（避免把"攻 150 / 谋 140"这种判死）。
 */
export function heroDamageRole(heroId: string, level = 45): HeroRole {
  try {
    const g = buildGeneral(heroId, [], {}, '前锋', 0, level, 120) as unknown as Record<string, unknown>;
    const a = Number(g.attack ?? 0);
    const s = Number(g.strategy ?? 0);
    if (a <= 0 || s <= 0) return 'both';
    if (a > s * 1.15) return 'physical';
    if (s > a * 1.15) return 'strategy';
    return 'both';
  } catch {
    return 'both';
  }
}

/** 武将面板（调试 / 展示用） */
export function heroPanel(heroId: string, level = 45): { attack: number; strategy: number; role: HeroRole } {
  try {
    const g = buildGeneral(heroId, [], {}, '前锋', 0, level, 120) as unknown as Record<string, unknown>;
    return {
      attack: Number(g.attack ?? 0),
      strategy: Number(g.strategy ?? 0),
      role: heroDamageRole(heroId, level),
    };
  } catch {
    return { attack: 0, strategy: 0, role: 'both' };
  }
}

/**
 * 战法是否**只施加连击（combo）、没有任何伤害段**。
 *
 * 这类战法（先驱突击 / 连战 / 穷追猛打 / 除恶务尽 / 疾战）的收益**完全来自普攻次数**，
 * 所以只对「靠普攻输出的物理将」有意义 —— 给谋略将等于白占一个战法槽
 * （用户 2026-10-25 第二轮批评的延伸：追击战法要连击，那连击本身也得给对人）。
 */
export function isComboOnlySkill(skillId: string): boolean {
  const def = SKILL_REGISTRY[skillId] as unknown as Record<string, unknown> | undefined;
  if (!def) return false;
  const j = JSON.stringify(def.output ?? '');
  if (!/"type"\s*:\s*"combo"/.test(j)) return false;
  // 只要有任意伤害段，就不是「纯连击」
  return !/physical_damage|strategy_damage|positional_physical_damage/.test(j);
}

/**
 * 某个战法对某个武将是否**适配**：
 *   · 物理将 + 谋略伤害战法 → 不适配
 *   · 谋略将 + 物理伤害战法 → 不适配
 *   · 双修 → 伤害类型都适配
 *   · **纯连击战法（无伤害段）→ 只适配物理将**（谋略将不靠普攻输出）
 *   · 其余无伤害段战法（增益 / 控制 / 治疗 / 休整）→ 所有武将都适配
 */
export function skillFitsHero(skillId: string, role: HeroRole): boolean {
  // 纯连击：只给物理普攻将
  if (isComboOnlySkill(skillId)) return role === 'physical';
  const kind = skillDamageKind(skillId);
  if (!kind) return true; // 其余无伤害段，通用
  if (role === 'both') return true;
  return (role === 'physical') === (kind === 'physical');
}

/** 按武将定位过滤战法池（保持原顺序） */
export function skillsForHero(skillIds: string[], role: HeroRole): string[] {
  return skillIds.filter((id) => skillFitsHero(id, role));
}

/**
 * 从候选池里给某武将挑战法（按池顺序取 n 个，跳过不适配的与已被占用的）。
 * 池已按优先级排好序，所以这里只是"过滤 + 截断"。
 */
export function pickSkillsForHero(
  pool: string[],
  role: HeroRole,
  n: number,
  used: Set<string>,
): string[] {
  const out: string[] = [];
  for (const id of pool) {
    if (out.length >= n) break;
    if (used.has(id)) continue;
    if (!skillFitsHero(id, role)) continue;
    out.push(id);
    used.add(id);
  }
  return out;
}
