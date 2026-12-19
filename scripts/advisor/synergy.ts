/**
 * 配将 Agent · **战法协同规则**
 * ---------------------------------------------------------------------------
 * 用户 2026-10-25 两轮批评，都指向同一类问题：**光看"伤害属性"不够，还要看"触发机制"**。
 *
 * 第一轮：「陈到是物理将，你给他配谋略战法」→ 已修（damageType.ts 的攻/谋适配）
 * 第二轮：「吕布带乘胜追击？只有普攻武将配先驱、或张辽触发多次普攻时配这种追击战法
 *          收益才最大化，这个攻略没有告诉你吗」
 *
 * 第二轮查证（引擎源码 + 战法注册表）：
 *   · 追击战法（`type: 'pursuit'`，共 **17 个**）在**每次普攻后**按触发率触发
 *     （`src/engine/action.ts:3197` `unit.general.pursuitSkillIds` → `triggerPursuitSkill`）
 *   · 普攻次数由 combo 状态决定：`action.ts:3224`
 *       `const comboCount = hasStatus(unit,'combo') ? 2 : 1;`
 *       → **有连击 = 2 次普攻 = 追击触发翻倍**
 *   · 施加 combo 的可学战法只有 **6 个**：先驱突击 / 连战 / 穷追猛打 / 先声夺人 /
 *     除恶务尽 / 疾战
 *   · 主战法自带 combo 的武将只有 **4 个**：XP关兴＆张苞 / 张辽 / 曹丕 / 马云禄
 *
 * 所以正确玩法是**成对配**：「(连击来源) + (追击战法)」放在**同一个将**身上 ——
 * 先驱突击让该将每回合普攻 2 次，乘胜追击的 35% 触发率跟着翻倍。
 * 吕布（辕门射戟）没有连击 → 配乘胜追击只能吃到一半收益，是错的。
 */
import { SKILL_REGISTRY } from '../../src/data/skills';
import { getHeroById } from '../../web/heroes';
import { skillFitsSlot, slotContext } from './slotFit';
import { heroDamageRole } from './damageType';

/** 战法类型（引擎 `SkillType` 的子集，只取本模块关心的） */
export type SkillType = 'pursuit' | 'active' | 'command' | 'passive' | 'other';

/** 读战法类型 */
export function skillType(skillId: string): SkillType {
  const t = (SKILL_REGISTRY[skillId] as unknown as Record<string, unknown> | undefined)?.type;
  if (t === 'pursuit' || t === 'active' || t === 'command' || t === 'passive') return t;
  return 'other';
}

/** 是否追击战法（普攻后按触发率触发） */
export function isPursuitSkill(skillId: string): boolean {
  return skillType(skillId) === 'pursuit';
}

/**
 * 战法是否**施加连击（combo）状态**。
 * 直接扫 output 里的 `{"type":"combo"}`（含容器内层）。
 */
export function skillGrantsCombo(skillId: string): boolean {
  const def = SKILL_REGISTRY[skillId] as unknown as Record<string, unknown> | undefined;
  if (!def) return false;
  return /"type"\s*:\s*"combo"/.test(JSON.stringify(def.output ?? ''));
}

/** 武将**主战法**是否自带连击（张辽·其疾如风 / 曹丕·魏武之泽 / 马云禄·红颜铁骑 / 关兴张苞·将门有将） */
export function heroMainGrantsCombo(heroId: string): boolean {
  const h = getHeroById(heroId) as unknown as Record<string, unknown> | undefined;
  const msid = h?.mainSkillId;
  return typeof msid === 'string' && msid.length > 0 && skillGrantsCombo(msid);
}

/**
 * 某个槽位**是否有连击来源** —— 主战法自带，或该槽位的可学战法里有连击战法。
 * 只有返回 true 时，给这个槽位配追击战法才有意义。
 */
export function slotHasCombo(heroId: string, slotSkillIds: string[]): boolean {
  if (heroMainGrantsCombo(heroId)) return true;
  return slotSkillIds.some((id) => skillGrantsCombo(id));
}

/**
 * ★ **连击提供者（张辽这类）必须有「吃连击的队友」**（2026-10-28 用户指出）。
 *
 * 用户原话：「张辽要配普攻输出的武将比如马超，或者自带追击战法的武将比如太史慈，
 *            配赵云收益很低」。
 *
 * 机制上完全成立：`其疾如风` 给**我军全体**上 combo（连击）——
 * 连击只放大**普攻次数**（`action.ts` `comboCount = hasStatus('combo') ? 2 : 1`），
 * 而伤害来自主动战法的将（赵云·银龙冲阵）普攻占比极低，
 * 连击对他来说只是「多打一下 400 伤害的普攻」，等于把张辽一个战法格浪费了。
 *
 * 攻略佐证（`web/data/guides`「张辽精品大型攻略」原文）：
 *   「张辽…配合普攻（追击）类武将（马超、王异、张绣、蒋钦，太史慈等）」
 *
 * ⇒ 组队时：队里只要有 combo 提供者，就至少要有一个「吃连击」的队友，否则这队不成型。
 */
export function heroBenefitsFromCombo(heroId: string): boolean {
  const h = getHeroById(heroId) as unknown as Record<string, unknown> | undefined;
  const msid = h?.mainSkillId;
  const def = typeof msid === 'string' && msid ? (SKILL_REGISTRY[msid] as unknown as Record<string, any>) : undefined;
  // ① 主战法是追击（太史慈·方阵突击）→ 连击直接翻倍追击次数
  if (def?.type === 'pursuit') return true;
  // ② 主战法是被动增伤型（马超·血溅黄砂）→ 伤害靠普攻，连击 = 输出翻倍
  if (def?.type === 'passive') {
    const tags = (def.tags ?? []) as string[];
    if (tags.includes('damage') || tags.includes('damage_boost')) return true;
  }
  // ③ 主战法自带连击（他自己就是普攻流）
  if (heroMainGrantsCombo(heroId)) return true;
  return false;
}

/**
 * 队伍里「连击提供者 → 吃连击的队友」是否成立。
 * 没有 combo 提供者的队一律放行（这条规则只管有提供者的队）。
 */
export function teamComboCompatible(heroIds: string[]): boolean {
  const granters = heroIds.filter((id) => heroMainGrantsCombo(id));
  if (!granters.length) return true;
  return heroIds.some((id) => !granters.includes(id) && heroBenefitsFromCombo(id));
}

/**
 * ★ **自伤类战法必须放在最后一个战法格**（2026-10-28 用户指出）。
 *
 * 例：折戟强攻（主动·225% 群体物理）打完**给自己降 50 攻击、持续 1 回合**。
 * 如果它排在另一个主动战法前面，同回合后面那个战法就吃着自己 -50 攻击打出去，
 * 伤害白掉一截 —— 所以它必须**后置**。
 *
 * 攻略佐证（「主城五大体系之始计孙权流氓体系」原文）：
 *   「大营武将如果只能带双主动输出，第二格一定带输出高的战法」
 *   （也就是「会削自己/伤害低的那个往后放」）
 */
export function skillSelfDebuffs(skillId: string): boolean {
  const def = SKILL_REGISTRY[skillId] as unknown as Record<string, unknown> | undefined;
  if (!def) return false;
  const walk = (arr: unknown): boolean => {
    if (!Array.isArray(arr)) return false;
    for (const o of arr) {
      if (!o || typeof o !== 'object') continue;
      const r = o as Record<string, unknown>;
      if (r.kind === 'inflict_status' && r.target === 'self') {
        const st = r.status as Record<string, unknown> | undefined;
        if (st && typeof st.amount === 'number' && st.amount < 0) return true;
      }
      for (const key of ['output', 'outputs', 'initialOutput', 'options', 'branches']) {
        if (Array.isArray(r[key]) && walk(r[key])) return true;
      }
    }
    return false;
  };
  return walk(def.output) || walk(def.initialOutput);
}

/** 把自伤类战法挪到该槽位的最后（顺序变了才有意义 —— 引擎按数组顺序执行） */
export function orderSelfDebuffLast(skills: string[][]): { skills: string[][]; moved: number } {
  let moved = 0;
  const out = skills.map((arr) => {
    if (arr.length < 2) return [...arr];
    const selfDebuff = arr.filter((id) => skillSelfDebuffs(id));
    if (!selfDebuff.length) return [...arr];
    const rest = arr.filter((id) => !skillSelfDebuffs(id));
    const next = [...rest, ...selfDebuff];
    if (next.join() !== arr.join()) moved += 1;
    return next;
  });
  return { skills: out, moved };
}

/**
 * 武将是否**普攻输出型**（值得带追击战法）。
 *
 * 追击战法在**每次普攻后**触发 —— 所以只有「普攻次数多」或「普攻伤害占比高」的将才值得。
 *
 * 判据（按优先级）：
 *   ① 主战法施加 combo（张辽·其疾如风 / 关兴张苞·将门有将 / 曹丕 / 马云禄）→ **是**
 *   ② 主战法是 `active` 且有伤害段（关羽·樊渊泅囚、吕布·辕门射戟）→ **否**
 *      这类将的伤害来自主动战法，追击那 35% 的一场几次远不如把槽给增伤
 *      （实测关羽孤立对照：双增伤 52383 ≫ 连击+追击 38251，低 27%）
 *   ③ 其余（被动/指挥型、无主战法伤害）→ 保守判**是**，交给实测决定
 */
export function heroIsBasicAttackCarrier(heroId: string): boolean {
  // ① **谋略向的将不靠普攻**（2026-10-28）
  //    张机 / 孙权这类 strategy 将，主战法既不是主动伤害也不是连击（是治疗 / 控制），
  //    下面几条判据全都不命中，会一路漏到最后的 `return true`，
  //    于是被当成「普攻承载者」，被 `pairPursuitCombo` 配上连击 + 追击。
  //    实测：鬼吕流氓（h479/h30/h526）打「群雄控制阵容」时，
  //    张机（攻132 / 谋160）被配上 除恶务尽（连击）+ 乘胜追击（物理追击），
  //    追击伤害近乎白给 —— 这是三个回归用例同时红的原因。
  if (heroDamageRole(heroId) === 'strategy') return false;
  const h = getHeroById(heroId) as unknown as Record<string, unknown> | undefined;
  const msid = h?.mainSkillId;
  if (typeof msid !== 'string' || !msid) return true;
  // ① 主战法自带连击 → 普攻流
  if (skillGrantsCombo(msid)) return true;
  const def = SKILL_REGISTRY[msid] as unknown as Record<string, unknown> | undefined;
  if (!def) return true;
  // ② 主动伤害型主战法 → 输出靠主动战法，追击价值低
  const isActiveDamage = def.type === 'active'
    && /physical_damage|strategy_damage|positional_physical_damage/.test(JSON.stringify(def.output ?? ''));
  if (isActiveDamage) return false;

  // ③ **纯辅助型主战法（甄洛·洛水佳人 = 治疗）不该被判成普攻承载者**（2026-10-28）
  //    `heroDamageRole` 给甄洛判的是 'both'（她主战法既有治疗也有伤害），
  //    上面几条都不命中 → 漏到 `return true` → 被 `pairPursuitCombo` 配成
  //    【先驱突击】+【温酒斩将】（连击 + 追击）。
  //    实测 A/B（同阵容、只换甄洛这两格，各 480 场）：
  //      甄洛【战必断金】【反计之策】→ 77.5% ±3.7
  //      甄洛【先驱突击】【温酒斩将】→ 56.5% ±4.4   差 21 个点，根本不是噪声。
  //    （因为配对那个"更优"的判据也是**木桩总伤**：追击让她总伤涨了，胜率却崩了。）
  const tags = (def.tags ?? []) as string[];
  const supportish =
    tags.some((t) => ['heal', 'first_aid', 'rest', 'immunity', 'evasion', 'insight', 'cover', 'damage_reduce', 'buff_defense'].includes(t)) &&
    !tags.includes('damage');
  if (!heroBenefitsFromCombo(heroId) && supportish) return false;
  return true;
}

/** 池里所有「连击来源」战法 */
export function comboSkillIds(pool: string[]): string[] {
  return pool.filter((id) => skillGrantsCombo(id));
}

/** 池里所有追击战法 */
export function pursuitSkillIds(pool: string[]): string[] {
  return pool.filter((id) => isPursuitSkill(id));
}

/**
 * **追击配对修正**（在伤害类型修正之后调用）。
 *
 * 做两件事：
 *   ① **移除错配**：某槽位有追击战法但没有连击来源 → 把追击战法换成池里的非追击战法
 *   ② **主动配对**：若池里同时有连击战法和追击战法，且当前**没有任何槽位**具备连击，
 *      就把这一对配给「攻击最高的物理输出槽位」—— 这才是「先驱突击 + 乘胜追击」的正确用法
 *
 * @param skills 每槽位的战法（会被复制，不改原数组）
 * @param heroIds 三槽武将 id
 * @param pool 全体候选池（已按意图排好序）
 * @param attackOf 取武将攻击面板（用于挑最合适的输出将）
 */
/**
 * **强制修正**：把「没有连击支撑的追击战法」换掉。
 *
 * 这一步是**必须做**的、不参与"取优"权衡 —— 追击战法在没连击的将身上只有一半触发，
 * 换成一个普通战法一定不亏（因为追击战法本身也占槽）。
 * （2026-10-25 踩过的坑：把这一步和"主动配对"绑在一起取优，结果
 *  「移除错配」被放弃，方案里出现 SP赵云带乘胜追击但同槽没有连击来源。）
 */
export function removePursuitMismatch(
  skills: string[][],
  heroIds: string[],
  pool: string[],
): { skills: string[][]; removed: number } {
  const out = skills.map((arr) => [...arr]);
  let removed = 0;
  for (let slot = 0; slot < out.length; slot += 1) {
    const heroId = heroIds[slot];
    if (!heroId) continue;
    const ctx = slotContext(heroId, (['大营', '中军', '前锋'] as const)[slot] ?? '中军');
    let k = 0;
    while (k < (out[slot]?.length ?? 0)) {
      const sid = out[slot]![k];
      if (!sid || !isPursuitSkill(sid) || slotHasCombo(heroId, out[slot]!)) {
        k += 1;
        continue;
      }
      // ★ 替换必须**校验适配**（2026-10-28 实测踩到）：
      //   原来只过「未占用 + 非追击」，于是许褚（大营·物理 dps）被塞了
      //   【避其锋芒】【重整旗鼓】两本**纯防御**战法 —— 输出位全成了辅助。
      const used = new Set(out.flat().filter(Boolean));
      used.delete(sid);
      const rep = pool.find((c) => !used.has(c) && !isPursuitSkill(c) && skillFitsSlot(c, ctx));
      if (rep) {
        out[slot]![k] = rep;
        k += 1;
      } else {
        // ★ 找不到适配的替换 → **移除并留空**，不要保留错配的追击战法
        //   （用户 2026-10-25 的原话就是「吕布带乘胜追击是错的」）。
        //   空槽由 engine 的 `fillEmptySlots` 兜底再补一次。
        out[slot]!.splice(k, 1);
      }
      removed += 1;
    }
  }
  return { skills: out, removed };
}

/**
 * **可选优化**：把「连击来源 + 追击战法」成对配给攻击最高的物理输出位。
 *
 * ⚠️ 这**不必然更优**，调用方必须复算对比后取高者。
 * 实测反例（关羽 40 场同种子）：双物理 52383 ≫ 连击+追击 38251（低 27%）——
 * 关羽是主动战法输出将，另一个槽用来增伤收益远高于追击的 35% 触发。
 */
export function pairPursuitCombo(
  skills: string[][],
  heroIds: string[],
  pool: string[],
  attackOf: (heroId: string) => number,
): { skills: string[][]; paired: boolean } {
  const out = skills.map((arr) => [...arr]);
  const comboAvail = comboSkillIds(pool);
  const pursuitAvail = pursuitSkillIds(pool);
  let paired = false;
  if (comboAvail.length && pursuitAvail.length) {
    const used = new Set(out.flat());
    const comboPick = comboAvail.find((c) => !used.has(c));
    const pursuitPick = pursuitAvail.find((c) => !used.has(c));
    // 只有「当前没有任何槽位吃到连击」时才主动配（避免拆掉已经配好的）
    const anyCombo = out.some((arr, i) => heroIds[i] && slotHasCombo(heroIds[i], arr));
    if (comboPick && pursuitPick && !anyCombo) {
      // 挑攻击最高的槽位，但**必须**是普攻输出型（追击依赖普攻）
      let best = -1;
      let bestAtk = -1;
      for (let slot = 0; slot < out.length; slot += 1) {
        const hid = heroIds[slot];
        if (!hid) continue;
        // 主动战法输出将（关羽/吕布）不接追击 —— 实测低 27%
        if (!heroIsBasicAttackCarrier(hid)) continue;
        const a = attackOf(hid);
        if (a > bestAtk) { bestAtk = a; best = slot; }
      }
      if (best >= 0) {
        // 用「连击 + 追击」替换该槽位里优先级最低的两个战法
        const cur = out[best];
        // 先腾位置：保留长度，从尾部替换
        if (cur.length >= 2) {
          cur[cur.length - 1] = pursuitPick;
          cur[cur.length - 2] = comboPick;
        } else if (cur.length === 1) {
          cur[0] = comboPick;
          cur.push(pursuitPick);
        } else {
          cur.push(comboPick, pursuitPick);
        }
        paired = true;
      }
    }
  }

  return { skills: out, paired };
}

/**
 * 兼容旧调用：先强制移除错配，再尝试配对（两步合并）。
 * @deprecated 新代码请分别调用 `removePursuitMismatch`（强制）与 `pairPursuitCombo`（取优）。
 */
export function applyPursuitPairing(
  skills: string[][],
  heroIds: string[],
  pool: string[],
  attackOf: (heroId: string) => number,
): { skills: string[][]; removed: number; paired: boolean } {
  const fixed = removePursuitMismatch(skills, heroIds, pool);
  const p = pairPursuitCombo(fixed.skills, heroIds, pool, attackOf);
  return { skills: p.skills, removed: fixed.removed, paired: p.paired };
}
