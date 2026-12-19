/**
 * 配将 Agent · **武将战斗定位 + 战法适用性完整判据**
 * ---------------------------------------------------------------------------
 * 用户 2026-10-25 第三轮批评：
 *   「陈到带百战无怯和河内你是怎么想的？适合百战无怯的英雄是哪些攻略没写吗，
 *     河内只适合谋略型武将，百战无怯适合像夏侯这种武将，
 *     为什么你自己分析下，再反推哪些武将适合带百战无怯」
 *
 * 查证出两个**比属性错配更严重**的问题：
 *
 * **① 限定武将的战法（10 个）—— 带错 = 0 收益**
 *   战法 `output[].require.casterNames` 限定施法者。不在名单里，整个 conditional 不触发：
 *     河内世泽→司马懿 / 定军山→黄忠 / 当阳桥→张飞 / 威震逍遥→张辽 /
 *     汜水关→关羽 / 单骑救主→赵云 / 枭雄→曹操 / 人中吕布→吕布 /
 *     火烧连营→陆逊 / 正始之变→司马懿·司马师·司马昭
 *   陈到带「河内世泽」= 白占一个战法槽，**一点效果都没有**。
 *
 * **② 站位限制的战法（2 个）+ 站位分配本身是随机的**
 *   · 百战无怯 `casterPositions: ['中军','前锋']` —— 站大营**整次不生效**
 *     （引擎 `passesCasterPosition`：不满足 → 本战法整次不生效）
 *   · 一夫当关 `casterPositions: ['前锋']`
 *   而原来槽位顺序 = 候选池顺序（完全随机），肉盾可能被放大营、输出被放前锋。
 *
 * **③ 收益条件与定位错配**
 *   百战无怯的本质（`stacksReduceHeal`，引擎在 battle_start 直接挂
 *   `perStack 0.2 × maxStacks 3 = 60% 常驻减伤` + 回血）：
 *   **越挨打越值**。所以它适合「站前排、会吸引火力、能扛住」的肉盾（夏侯惇这类），
 *   给一个站后排的输出将是浪费 —— 他本来就不挨打。
 */
import { SKILL_REGISTRY } from '../../src/data/skills';
import { skillAllowedForTroop } from '../../src/data/skillTroopTypes';
import { buildGeneral, getHeroById } from '../../web/heroes';
import { skillDamageKind, skillSelfBoostKind } from './damageType';
import { skillType, heroIsBasicAttackCarrier } from './synergy';
import type { TroopType } from '../../src/engine/types';

/** 站位（与引擎 `Position` 一致） */
export type Position = '大营' | '中军' | '前锋';

/** 战斗定位 */
export type CombatRole = 'tank' | 'dps' | 'support';

/** 伤害定位 */
export type DamageRole = 'physical' | 'strategy' | 'both';

/** 一个槽位的完整上下文（判战法是否适配用） */
export interface SlotContext {
  heroId: string;
  position: Position;
  damageRole: DamageRole;
  combatRole: CombatRole;
}

// ─────────────────────────── 读战法的适用限制 ───────────────────────────

/** 战法限定的施法者名字（空 = 不限）。递归走 output 里的 conditional 容器。 */
export function skillCasterNames(skillId: string): string[] {
  const def = SKILL_REGISTRY[skillId] as unknown as Record<string, unknown> | undefined;
  if (!def) return [];
  const names: string[] = [];
  const walk = (arr: unknown[]): void => {
    for (const o of arr) {
      if (!o || typeof o !== 'object') continue;
      const r = o as Record<string, unknown>;
      const req = r.require as Record<string, unknown> | undefined;
      if (req && Array.isArray(req.casterNames)) {
        for (const n of req.casterNames) if (typeof n === 'string') names.push(n);
      }
      for (const key of ['outputs', 'options', 'branches']) {
        const sub = r[key];
        if (Array.isArray(sub)) walk(sub.flat());
      }
    }
  };
  walk(Array.isArray(def.output) ? def.output : [def.output]);
  return [...new Set(names)];
}

/** 战法限定的站位（空 = 不限） */
export function skillCasterPositions(skillId: string): Position[] {
  const def = SKILL_REGISTRY[skillId] as unknown as Record<string, unknown> | undefined;
  const pos = def?.casterPositions;
  if (!Array.isArray(pos) || !pos.length) return [];
  return pos.filter((p): p is Position => p === '大营' || p === '中军' || p === '前锋');
}

/** 受谋略缩放的战法，要求携带者谋略下限（引擎公式：效果 = base + growthRate×(谋略-80)） */
export const STRATEGY_SCALED_MIN = 120;

/**
 * 战法的效果强度是否**受施法者谋略缩放**。
 *
 * 依据（攻略 + 引擎双证）：
 *   · `rate-rag/references/guides/战法体系综述.md`：
 *     「神兵天降+大赏三军…**携带者需高谋略+高速度**」
 *   · 引擎 `action.ts:9360`：
 *     `实际增伤% = 基础 + 成长率×(生效谋略-80)`（`grant_damage_boost` 走 `effectiveStat(caster,'strategy')`）
 *
 * 所以同一个「神兵天降」，庞统（谋193）带 = 47.0% 增伤，吕布（谋43）带 = 24.4% —— 差 23 个百分点。
 * 判据：output 里出现 `growthRate` 且伴随 `strategyScaled` / `grant_damage_boost` / 谋略伤害类。
 */
export function skillScalesByStrategy(skillId: string): boolean {
  return skillMeta(skillId).scalesByStrategy;
}

/**
 * **DoT 类战法的伤害结算属性**（无伤害段、靠持续状态打伤害）。
 *
 * 返回 null = 不是 DoT 战法（或该 DoT 不带 rate，不产伤害）。
 * 详见 `skillMeta` 里的注释：妖术系按谋略、动摇按攻击。
 */
export function skillDotDamageKind(skillId: string): 'physical' | 'strategy' | null {
  return skillMeta(skillId).dotDamageKind;
}

/**
 * 战法元数据缓存（**性能必需**）。
 *
 * ⚠️ 这些判据都要 `JSON.stringify(def.output)`，而战法对象不小；
 *   `skillFitsSlot` 在搜索热路径里被调用上万次（池 × 槽位 × 轮次 × 候选），
 *   不缓存会让一次搜索从 30 秒涨到几分钟（2026-10-25 实测测试超时）。
 */
interface SkillMeta {
  json: string;
  targetPositions: Position[];
  needsToBeHit: boolean;
  scalesByStrategy: boolean;
  damageKind: 'physical' | 'strategy' | null;
  /** DoT 类伤害的结算属性（无伤害段、靠持续状态打伤害的战法用） */
  dotDamageKind: 'physical' | 'strategy' | null;
}

const skillMetaCache = new Map<string, SkillMeta>();

/** 取战法元数据（带缓存） */
function skillMeta(skillId: string): SkillMeta {
  const hit = skillMetaCache.get(skillId);
  if (hit) return hit;
  const def = SKILL_REGISTRY[skillId] as unknown as Record<string, unknown> | undefined;
  const outJson = JSON.stringify(def?.output ?? '');
  const segJson = JSON.stringify(def?.onActSegments ?? '');
  const all = `${outJson}${segJson}`;

  // 目标槽位
  const positions: Position[] = [];
  const re = /"positions":\s*\[\s*"([^"]+)"\s*\]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(all)) !== null) {
    const p = m[1];
    if (p === '大营' || p === '中军' || p === '前锋') positions.push(p as Position);
  }

  // 需挨打拿洞察
  const onHurtJson = JSON.stringify(def?.onHurt ?? '');
  const needsToBeHit = Boolean(def?.onHurt) && /"type"\s*:\s*"insight"/.test(onHurtJson);

  // 受谋略缩放
  let scalesByStrategy = false;
  if (/"growthRate"/.test(all)) {
    scalesByStrategy = /"strategyScaled"\s*:\s*true/.test(all)
      || /grant_damage_boost/.test(all)
      || /"kind"\s*:\s*"strategy_damage"[^}]*"growthRate"/.test(all);
  }

  // 伤害类型（先看 chainSkillPickGroups，再看 output）
  let damageKind: 'physical' | 'strategy' | null = null;
  const groups = def?.chainSkillPickGroups as Array<{ skillIds?: string[] }> | undefined;
  if (Array.isArray(groups)) {
    let sawStrategy = false;
    for (const g of groups) {
      for (const sub of g.skillIds ?? []) {
        const subDef = SKILL_REGISTRY[sub] as unknown as Record<string, unknown> | undefined;
        const j = JSON.stringify(subDef?.output ?? '');
        if (/physical_damage|positional_physical_damage/.test(j)) { damageKind = 'physical'; break; }
        if (/strategy_damage/.test(j)) sawStrategy = true;
      }
      if (damageKind) break;
    }
    if (!damageKind && sawStrategy) damageKind = 'strategy';
  }
  if (!damageKind) {
    if (/physical_damage|positional_physical_damage/.test(outJson)) damageKind = 'physical';
    else if (/strategy_damage/.test(outJson)) damageKind = 'strategy';
  }

  // ★ DoT 类伤害的结算属性（2026-10-28 用户报障：「奇术折冲是谋略性武将的战法，吕布不该带」）
  //
  //   奇术折冲的 output **一个伤害段都没有**，只有 `inflict_status: {type:'sorcery', rate:116}`。
  //   伤害是「妖术」状态按 rate 结算，官方描述写死「受谋略属性影响」，引擎里
  //   `computeDotTickDamage` 也是按 `sourceStrategy` 算跳伤 —— 所以 `damageKind` 返回 null
  //   就把它放成了「通用战法」，物理将（吕布·谋43）也能带。
  //
  //   引擎的 DoT 结算口径（src/engine/action/core.ts）：
  //     `sorcery` / `burning` / `panic` / `curse` / `ignite` → 按 **谋略**
  //     `unrest`（动摇）                                      → 按 **攻击**（唯一例外）
  let dotDamageKind: 'physical' | 'strategy' | null = null;
  {
    const STRATEGY_DOT = ['sorcery', 'burning', 'panic', 'curse', 'ignite'];
    for (const t of STRATEGY_DOT) {
      if (new RegExp(`"type"\\s*:\\s*"${t}"[\\s\\S]{0,160}?"rate"\\s*:\\s*-?[\\d.]+`).test(all)) {
        dotDamageKind = 'strategy';
        break;
      }
    }
    if (!dotDamageKind && /"type"\s*:\s*"unrest"[\s\S]{0,160}?"rate"\s*:\s*-?[\d.]+/.test(all)) {
      dotDamageKind = 'physical';
    }
  }

  const meta: SkillMeta = {
    json: all,
    dotDamageKind,
    targetPositions: [...new Set(positions)],
    needsToBeHit,
    scalesByStrategy,
    damageKind,
  };
  skillMetaCache.set(skillId, meta);
  return meta;
}

/** 战法只作用于哪些槽位（空 = 不限）。读 `onActSegments` / `output` 里的 `positions`。 */
export function skillTargetPositions(skillId: string): Position[] {
  return skillMeta(skillId).targetPositions;
}

/**
 * 战法是否**靠挨打（onHurt）才能拿到洞察**。
 *
 * 依据（网易大神攻略 + 引擎实现双证）：
 *   · 攻略《一夫樊渊的超一线输出》：「带【始计】的武将如果有先手，会显著提升无法洞察的概率…
 *     带【始计】的武将**最好不要加速度**，确保轮到该武将行动时，**已经受到过伤害**，从而进入洞察状态」
 *   · 引擎：`始计.onHurt = { victim:'self', endRound:4, output:[insight 状态] }`
 *     —— 洞察**只在挨打后**获得
 *
 * ⇒ 这类战法的携带者必须**站得到挨打的位置**（中军/前锋），站大营（后排输出位）等于白带。
 */
export function skillNeedsToBeHit(skillId: string): boolean {
  return skillMeta(skillId).needsToBeHit;
}

/** 战法是否「扛伤型」（有减伤/治疗、但没有任何伤害段）—— 越挨打越值 */
export function isDefensiveSkill(skillId: string): boolean {
  const def = SKILL_REGISTRY[skillId] as unknown as Record<string, unknown> | undefined;
  if (!def) return false;
  const tags = (def.tags ?? []) as string[];
  if (!tags.includes('damage_reduce') && !tags.includes('heal') && !tags.some((t) => t.startsWith('buff_'))) return false;
  const j = JSON.stringify(def.output ?? '');
  return !/physical_damage|strategy_damage|positional_physical_damage/.test(j);
}

/**
 * **敌方负面状态**（只针对敌人、对携带者自身零提升）。
 *
 * 与「增益」的区别直接决定一个战法该给谁带：
 *   · 神兵天降 / 大赏三军 = `grant_damage_boost`（给我方加伤）→ 谁带都值，但**越高谋略越值**
 *   · 反计之策 / 战必断金 / 浑水摸鱼 = 给敌方上这些状态 → **谁带都一样**，
 *     携带者的攻击/谋略一点不参与结算
 */
const ENEMY_DEBUFF_STATUS = new Set([
  'cowardice', 'confusion', 'hesitation', 'silence', 'disarm', 'bind',
  'tremor', 'fear', 'weak', 'slow', 'stun', 'seal', 'taunt', 'panic',
]);

/**
 * 战法是不是**纯敌方工具型**（对携带者自身零输出贡献）。
 *
 * 判据（三条全满足）：
 *   ① 没有任何伤害段（自身打不出一点伤害）
 *   ② 没有任何 `grant_*` 段（不给我方加任何东西）
 *   ③ 至少有段是「给敌方上负面状态 / 给敌方降伤」
 *
 * 2026-10-27：用户报「反计之策竟然带到了大营」。根因是这类战法在
 * `skillFitsSlot` 里对谁都「适配」（既不算防御型、伤害类型又是 null），
 * 于是被 `assignSkills` 按池顺序塞给了大营 dps —— 而它的收益**与携带者无关**，
 * 给全队唯一的输出位等于白扔一个输出槽（和「大乔为什么要带神兵」是同一类问题）。
 */
export function skillIsEnemyToolOnly(skillId: string): boolean {
  const def = SKILL_REGISTRY[skillId] as unknown as Record<string, unknown> | undefined;
  if (!def) return false;
  // 只扫顶层 output + onHurt.output（攻其不备这类效果挂在受击钩子下）
  const outs: unknown[] = [];
  if (Array.isArray(def.output)) outs.push(...(def.output as unknown[]));
  const onHurt = def.onHurt as Record<string, unknown> | undefined;
  if (onHurt && Array.isArray(onHurt.output)) outs.push(...(onHurt.output as unknown[]));
  if (!outs.length) return false;

  const j = JSON.stringify(outs);
  // ① 有伤害段 → 不是纯工具
  if (/physical_damage|strategy_damage|positional_physical_damage/.test(j)) return false;
  // ② 给我方/自身加东西 → 是增益，不是敌方工具
  //    ⚠️ `grant_` 只是一部分：单骑救主是 `inflict_status` + `targetSide:'ally'`（给我军规避），
  //    光看 grant_ 会把它误判成工具战法（2026-10-27）
  if (/"grant_/.test(j) || /"targetSide"\s*:\s*"ally"/.test(j) || /"target"\s*:\s*"self"/.test(j)) return false;

  // ③ 必须真的在恶心敌人
  for (const o of outs) {
    const rec = o as Record<string, unknown>;
    if (rec.kind !== 'inflict_status') continue;
    const st = rec.status as Record<string, unknown> | undefined;
    if (!st) continue;
    if (ENEMY_DEBUFF_STATUS.has(String(st.type ?? ''))) return true;
    // 给敌方降伤（damage_boost 且 caused 方向为负 = 敌方打出来的伤害下降）
    if (st.type === 'damage_boost' && Number(st.rate ?? 0) < 0) return true;
  }
  return false;
}

// ─────────────────────────── 武将定位 ───────────────────────────

/** 武将主战法的 tags */
function mainSkillTags(heroId: string): Set<string> {
  const h = getHeroById(heroId) as unknown as Record<string, unknown> | undefined;
  const msid = h?.mainSkillId;
  if (typeof msid !== 'string' || !msid) return new Set();
  const def = SKILL_REGISTRY[msid] as unknown as Record<string, unknown> | undefined;
  const tags = (def?.tags ?? []) as string[];
  return new Set(tags);
}

/**
 * 武将面板（**带缓存**）。
 *
 * ⚠️ 缓存是**性能必需**：`buildGeneral` 要算成长率/兵力/面板，很贵；
 * 而 `skillFitsSlot` 在搜索热路径里被调用上千次（池 × 槽位 × 轮次），
 * 不缓存会让一次搜索从 30 秒变成几分钟（2026-10-25 实测超时）。
 */
const statsCache = new Map<string, { attack: number; defense: number; strategy: number; speed: number }>();

export function heroStats(heroId: string, level = 45): { attack: number; defense: number; strategy: number; speed: number } {
  const key = `${heroId}@${level}`;
  const hit = statsCache.get(key);
  if (hit) return hit;
  let out: { attack: number; defense: number; strategy: number; speed: number };
  try {
    const g = buildGeneral(heroId, [], {}, '前锋', 0, level, 120) as unknown as Record<string, unknown>;
    out = {
      attack: Number(g.attack ?? 0),
      defense: Number(g.defense ?? 0),
      strategy: Number(g.strategy ?? 0),
      speed: Number(g.speed ?? 0),
    };
  } catch {
    out = { attack: 0, defense: 0, strategy: 0, speed: 0 };
  }
  statsCache.set(key, out);
  return out;
}

/** 伤害定位（攻 vs 谋，阈值 1.15） */
const damageRoleCache = new Map<string, DamageRole>();

export function heroDamageRoleOf(heroId: string, level = 45): DamageRole {
  const key = `${heroId}@${level}`;
  const hit = damageRoleCache.get(key);
  if (hit) return hit;
  // ★ **主战法伤害类型优先**（2026-11-13）：
  //   面板阈值 1.15 只是在「攻/谋接近」时才失效 —— 而这类将恰恰是最多的，
  //   旧版一律返回 'both'，于是两个下游闸（physDps 槽位的 roleMatch、战法属性适配）
  //   全部放行，等于没有闸。实测后果：张春华（攻 132 / 谋 150 = 1.14 < 1.15 → both）
  //   被塞进流氓变种大营带物理战法【凤仪亭】，整格全废。
  //   判据改为：主战法打什么伤害就是什么将（谋略主战法 → strategy），
  //   面板只在「主战法无伤害段」（纯治疗/解控/嘲讽）时才用来兜底。
  const hero = getHeroById(heroId);
  const mainKind = hero?.mainSkillId ? skillDamageKind(String(hero.mainSkillId)) : null;
  if (mainKind === 'physical' || mainKind === 'strategy') {
    damageRoleCache.set(key, mainKind);
    return mainKind;
  }
  // 主战法**没有伤害段**（纯控制/增减益/治疗）时，看它挂的状态按哪个属性缩放：
  //   张春华【强势】= damage_boost(策略缩放) + 犹豫 → 谋略将（旧版靠面板判 both，
  //   于是她进了物理输出位还带【凤仪亭】）；
  //   姜维【列营守险】= 四维增益（攻/谋都缩放）→ 判不出倾向，落回面板。
  if (hero?.mainSkillId) {
    const def = SKILL_REGISTRY[String(hero.mainSkillId)] as unknown as Record<string, unknown> | undefined;
    if (def) {
      let scaled = false;
      let attackBuff = false;
      const scan = (v: unknown): void => {
        if (!v || typeof v !== 'object') return;
        if (Array.isArray(v)) {
          v.forEach(scan);
          return;
        }
        const o = v as Record<string, unknown>;
        if (o.strategyScaled === true) scaled = true;
        if (o.type === 'attack_buff' || o.type === 'attack') attackBuff = true;
        for (const k of Object.keys(o)) scan(o[k]);
      };
      scan(def);
      if (scaled && !attackBuff) {
        damageRoleCache.set(key, 'strategy');
        return 'strategy';
      }
      if (attackBuff && !scaled) {
        damageRoleCache.set(key, 'physical');
        return 'physical';
      }
    }
  }
  const s = heroStats(heroId, level);
  let out: DamageRole;
  if (s.attack <= 0 || s.strategy <= 0) out = 'both';
  else if (s.attack > s.strategy * 1.15) out = 'physical';
  else if (s.strategy > s.attack * 1.15) out = 'strategy';
  else out = 'both';
  damageRoleCache.set(key, out);
  return out;
}

/**
 * **战斗定位**（tank / dps / support）。
 *
 * 判据顺序（先看主战法语义，再看面板）：
 *   ① 主战法有嘲讽/援护/反击 → **tank**（他会主动吸引火力）
 *   ② 主战法有治疗且无伤害 → **support**
 *   ③ 防御 ≥ 攻击与谋略的 0.9 倍 → **tank**（面板偏肉）
 *   ④ 其余 → **dps**
 *
 * 例：夏侯惇（刚烈/独眼）→ 主战法无嘲讽但防御高 → tank；
 *     陈到（忠克猛烈：物理 300% + 犹豫）→ dps。
 */
export function heroCombatRole(heroId: string, level = 45): CombatRole {
  const tags = mainSkillTags(heroId);
  const s = heroStats(heroId, level);
  const has = (...t: string[]): boolean => t.some((x) => tags.has(x));
  /** 主战法本身有没有伤害段（巧音唤蝶=damage+burning、九锡黄龙=无伤害） */
  const hero = getHeroById(heroId);
  const dealsDamage =
    (hero?.mainSkillId ? skillDamageKind(hero.mainSkillId) !== null : false) ||
    has('damage', 'burning', 'panic', 'unrest', 'sorcery', 'siege');

  // ① **高攻压制**（优先级最高）：攻击显著高于防御 → 就是输出将，
  //    不管主战法带不带嘲讽。
  //    踩过的坑：h10 吕布「天下无双」tags 含 taunt（嘲讽），照 `taunt→tank` 判会被
  //    当成肉盾；但他攻 282 / 防 198，是全库最高攻输出将。
  // ② 陈到「忠克猛烈」tags 含 retaliate（反击）—— 反击≠肉盾（输出将带反击很常见），
  //    只有 **嘲讽 / 援护** 才算「主动吸引火力」的强标志。
  if (s.defense > 0 && s.attack > s.defense * 1.3) return 'dps';

  // ③ **谋略输出**（2026-10-27 补）：原来完全没有这一档，谋略将只要防御接近谋略
  //    就被判成肉盾。实测大乔：攻70/防150/谋157、主战法「巧音唤蝶」带 damage+burning，
  //    却因为 `防150 >= max(攻,谋)×0.95 = 149.15`（差 7 点）被当成 tank，
  //    结果补位把「神兵天降」这种辅助战法塞给大营 → 全队零输出。
  //    判据：**主战法有伤害段** + 谋略不输防御 + 不是明显的嘲讽/援护位。
  if (dealsDamage && s.strategy >= s.defense && !has('taunt')) return 'dps';

  // ④ 嘲讽/援护 + 防御没明显落后 → 肉盾（防 >= 攻 × 0.95）
  if (has('taunt', 'cover') && s.defense >= s.attack * 0.95) return 'tank';

  // ⑤ 治疗向且无伤害 → 辅助
  if (has('heal', 'first_aid', 'rest') && !dealsDamage) return 'support';

  // ⑥ **纯功能向且无伤害 → 辅助**（2026-10-27 补）：
  //    原来这里没有兜底，孙权「九锡黄龙」（tags=immunity,evasion，纯解控+规避）
  //    一路落到底部 `return 'dps'`，成了全队唯一的"输出位"。
  if (!dealsDamage && has('immunity', 'evasion', 'insight', 'cover', 'damage_reduce', 'buff_defense')) return 'support';

  // ⑦ 面板偏肉：防御 >= 攻与谋略的较高者 × 0.95
  const maxOffense = Math.max(s.attack, s.strategy);
  if (maxOffense > 0 && s.defense >= maxOffense * 0.95) return 'tank';
  return 'dps';
}

// ─────────────────────────── 综合适配判定 ───────────────────────────

/**
 * **战法对某个槽位是否适配**（一次性覆盖四类：
 * 伤害属性 / 限定武将 / 限定站位 / 收益定位）。
 *
 * 这是本模块的**唯一真源** —— 分配、修正、测试都走它。
 */
export function skillFitsSlot(skillId: string, ctx: SlotContext): boolean {
  const def = SKILL_REGISTRY[skillId] as unknown as Record<string, unknown> | undefined;
  if (!def) return false;
  const tags = (def.tags ?? []) as string[];
  const outJson = JSON.stringify(def.output ?? '');

  // ① **casterNames 不是使用限制**（用户 2026-10-25 纠正：「河内不是限定司马懿带，
  //    而是这个战法从司马懿拆出来的」）。
  //    引擎里它是**「段级条件」（典藏战法【追加】）** —— 只影响那一段 output：
  //      · 河内世泽：conditional(司马懿 → 减伤10%)，但本体在 `chainSkillPickGroups`
  //      · 枭雄：conditional(曹操 → 三维+10%)，但本体在 `roundStartRepeat`
  //    7 个带 casterNames 的战法**全都是通用可学战法**（都在 LEARNABLE_SKILL_IDS 里），
  //    非对应武将带 = 吃不到那段【追加】，**不是完全无效**。
  //    ⇒ 所以**不能**因为 casterNames 不匹配就排除战法（上一版这么干，把 7 个通用战法误杀了）。
  //    真正的限制看 ④ 的伤害属性（河内本体是谋略 → 物理将打不出伤害）。

  // ② **限定站位**：不满足 → 本战法整次不生效
  const positions = skillCasterPositions(skillId);
  if (positions.length && !positions.includes(ctx.position)) return false;

  // ②.5 ★ **兵种限制**（2026-10-28 用户报障：「折戟强攻只能骑兵和步兵带」）
  //    官方战法库的 `soldierType` 字段（弓步骑/步骑/弓…）以前**完全没进引擎**，
  //    于是弓兵的吕布被配了折戟强攻（步骑限定）、步兵的赵云被配了车悬（骑限定）。
  //    这类错配在游戏里是**根本学不会**，比配弱了严重 —— 直接不可执行。
  if (!skillAllowedForTroop(skillId, heroTroopType(ctx.heroId))) return false;

  // ③ **收益定位**：扛伤型战法（减伤/治疗/纯增益，无伤害段）只对 tank 有价值；
  //    后排 dps 本来就不挨打，拿了浪费（用户点名：百战无怯适合夏侯这种武将）
  const isDefensiveOnly = isDefensiveSkill(skillId);
  if (isDefensiveOnly && ctx.combatRole === 'dps') {
    // 但「攻击/谋略增幅」类增益对 dps 有价值，只挡纯减伤/治疗类
    const offensiveBuff = tags.some((t) => t === 'damage_boost' || t === 'attack_buff' || t === 'strategy_buff' || t === 'trigger_boost');
    if (!offensiveBuff) return false;
  }

  // ③.5 **追击战法只给普攻输出型武将**（用户 2026-10-25 追问「关羽带乘胜追击的依据」）
  //      追击在每次普攻后触发；主动战法输出将（关羽·樊渊泅囚）普攻只是附带，
  //      35% 触发率换不来一个战法槽 —— 实测关羽孤立对照低 27%。
  if (skillType(skillId) === 'pursuit' && !heroIsBasicAttackCarrier(ctx.heroId)) return false;

  // ③.4 **靠挨打拿洞察的战法**：携带者不能站大营（后排挨不到打 → 洞察永远进不了）
  //      依据：网易大神攻略「带【始计】的武将最好不要加速度，确保轮到该武将行动时已经受到过伤害」
  //      + 引擎 `始计.onHurt` 只在受击后给洞察
  if (skillNeedsToBeHit(skillId) && ctx.position === '大营') return false;

  // ③.5 **槽位定向战法**（始计/形兵之极 → 只作用大营；形兵列阵 → 只作用前锋）：
  //      增伤按**携带者**属性缩放，所以携带者若就是受益槽位的**低属性输出将**，
  //      缩放打折 → 不适配。攻略的正确用法是「谋略工具人携带 → 给大营输出加伤」。
  {
    const targets = skillTargetPositions(skillId);
    if (targets.length === 1 && targets[0] === ctx.position && skillScalesByStrategy(skillId)) {
      // 携带者自己就是受益位，但他的缩放属性（谋略）不够 → 这战法给不出效果
      if (heroStats(ctx.heroId).strategy < STRATEGY_SCALED_MIN) return false;
    }
  }

  // ③.6 **受谋略缩放的战法要求携带者谋略达标**（攻略「神赏携带者需高谋略」+ 引擎公式）
  //      同一战法：庞统(谋193)带 47.0% 增伤 vs 吕布(谋43)带 24.4% —— 差 23 个百分点
  if (skillScalesByStrategy(skillId)) {
    const str = heroStats(ctx.heroId).strategy;
    if (str < STRATEGY_SCALED_MIN) return false;
  }

  // ④ **伤害属性**：物理将只吃物理伤害，谋略将只吃谋略伤害
  //    用 `skillDamageKind`（它会读 `chainSkillPickGroups`）—— 河内世泽这类
  //    「output 无伤害段、本体在链式发动里」的战法才能判对
  //
  // ③.9 **自身向的伤害增益也要匹配类型**（2026-10-27 用户指出「击势是物理武将带的」）
  //      击势 = `damageType:'physical', target:'self', direction:'caused'`，
  //      即「自身造成的**物理**伤害 +50%」。谋略将（大乔）带了 = 0 收益。
  //      它没有伤害段，所以 `skillDamageKind` 返回 null，原先一路放行。
  //      ⚠️ 只约束**自身向**增益；给队友/全体的（神兵天降、大赏三军）不受此限。
  const boostKind = skillSelfBoostKind(skillId);
  if (boostKind && ctx.damageRole !== 'both' && boostKind !== ctx.damageRole) return false;

  const kind = skillDamageKind(skillId);
  // 纯连击战法只对物理普攻将有意义（连击靠普攻兑现）
  const comboOnly = /"type"\s*:\s*"combo"/.test(outJson) && !kind;
  if (comboOnly) return ctx.damageRole === 'physical';

  // ★ **无伤害段但有 DoT 段的战法按 DoT 的结算属性判**（奇术折冲 = 妖术 → 谋略）
  //   真实伤害段优先；只有它缺失时才用 DoT 属性兜底，避免误伤带真伤害段的战法。
  const effKind = kind ?? skillDotDamageKind(skillId);
  if (!effKind) return true;
  if (ctx.damageRole === 'both') return true;
  return (ctx.damageRole === 'physical') === (effKind === 'physical');
}

/** 构造槽位上下文 */
/** 武将的基础兵种（战法兵种限制的判据；查不到 → undefined = 不限制） */
export function heroTroopType(heroId: string): TroopType | undefined {
  return (getHeroById(heroId) as unknown as { troopType?: TroopType } | undefined)?.troopType;
}

export function slotContext(heroId: string, position: Position, level = 45): SlotContext {
  return {
    heroId,
    position,
    damageRole: heroDamageRoleOf(heroId, level),
    combatRole: heroCombatRole(heroId, level),
  };
}

/** 按战斗定位给三将**分站位**：tank 优先前锋、dps 优先大营、support 中军。 */
export function assignPositions(heroIds: string[], level = 45): Array<{ heroId: string; position: Position }> {
  const POSITIONS: Position[] = ['大营', '中军', '前锋'];
  const scored = heroIds.map((id) => ({ id, role: heroCombatRole(id, level) }));
  // 权重：tank 越靠前锋越好（大营=0 中军=1 前锋=2），dps 反之
  const want = (role: CombatRole): number => (role === 'tank' ? 2 : role === 'support' ? 1 : 0);
  // 排序：想让位置索引大的（前锋）排 tank
  const sorted = [...scored].sort((a, b) => want(b.role) - want(a.role));
  // 输出：按 POSITIONS 顺序（大营第一）填「最不想站前排」的
  const out: Array<{ heroId: string; position: Position }> = [];
  const rev = [...sorted].reverse(); // 最 dps 的在前
  for (let i = 0; i < POSITIONS.length; i += 1) {
    const pick = rev[i];
    if (!pick) break;
    out.push({ heroId: pick.id, position: POSITIONS[i] });
  }
  return out;
}
