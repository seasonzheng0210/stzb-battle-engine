/**
 * 全战法**场景矩阵**（P0-3：黄金结果升级）
 * ---------------------------------------------------------------------------
 * 来源：`docs/Stronghold复刻版拆解与引擎优化建议.md` §P0-3
 *
 * 为什么要这层（现状问题）：
 *   现有 `tests/golden.test.ts` 把 10 套 fixture 的**完整事件流**塞进 614 KB 的
 *   `golden.json` 做 `toEqual` —— 失败信息只有「某个 614 KB 快照不一致」，
 *   既读不出"哪个场景的哪个字段从旧变新"，也没人愿意去 diff 614 KB。
 *   而它"再生成"的方式是「删文件重跑」，全有全无。
 *
 * 本模块的做法（照抄 Stronghold 的 digest 思路）：
 *   ① **按内容矩阵枚举**：`SKILL_REGISTRY` 全量战法 × **2 组固定 3v3 fixture** × 固定种子，
 *      每条战法各跑两场 —— 876 场 ≈ 0.9s，可进 `npm test`；
 *   ② 每场压成**摘要**（result / rounds / 兵力 / 伤害 / 事件直方图 / **RNG 抽签次数**），
 *      于是 diff 能读出「`skill:xxx` 的 myDamage 旧值→新值」；
 *   ③ `rngDraws` 通过**在测试内包一层 `Rng.prototype.next`** 统计 ——
 *      **零侵入引擎**（不改 rng.ts 一行），但对"只改了抽签顺序/次数"这类隐形变更极其敏感。
 *
 * ⚠️ 这层是**重构的安全网**：拆 `action.ts`（P0-2）时，逐文件搬完先跑这个，
 *    876 条场景的 digest 一条都不许变。
 *
 * ── 为什么是两组 fixture（2026-10-25 实测调优） ────────────────────────────
 * 第一版只用一组「10000 兵 · 敌方正常还手」，跑出来 **437/438 是 draw、rounds 全是 8**
 * —— 8 回合内谁也打不死谁，`result` 与 `rounds` 两个字段**零信息量**，
 * 等于安全网少了一只眼睛。于是拿全量 438 条战法做参数探针（兵力 × 是否木桩），
 * 结论是两个极端各有不可替代的覆盖，所以两组都要：
 *
 *   · `duel`  1200 兵 · 敌方正常还手 → win 185 / draw 253，rounds 3–8。
 *      覆盖**受击触发**类战法（`onHurt` 洞察、百战无怯这类「挨打才生效」的），
 *      木桩组里它们一辈子不触发。
 *   · `inert`  800 兵 · 敌方**不还手**（`inertSides`）→ 438 场全 win，
 *      rounds 从 3 到 8 分散（7 回合 226 / 6 回合 96 / 5 回合 73 / 4 回合 31 / 3 回合 10）。
 *      **打光对手要几回合** = 该战法输出强度的直接刻度，是区分力最强的一维。
 *
 * 兵力不能更低：再低就出现 2 回合速胜，战斗样本太短，多数战法来不及发动。
 */
import { runBattle } from '../src/engine/combat';
import { Rng } from '../src/engine/rng';
import { SKILL_REGISTRY } from '../src/data/skills';
import type { BattleConfig, General, Skill } from '../src/engine/types';

/** 固定种子（改它 = 改全部 digest，等同于重生成快照） */
export const SCENARIO_SEED = 20261025;

/** 场景组别：对抗 / 木桩（含义见文件头注释） */
export type ScenarioVariant = 'duel' | 'inert';
export const SCENARIO_VARIANTS: readonly ScenarioVariant[] = ['duel', 'inert'] as const;

/** 各组初始兵力（探针实测：duel 1200 有胜负分散、inert 800 回合数分散） */
const TROOPS: Record<ScenarioVariant, number> = { duel: 1200, inert: 800 };

/* ── RNG 抽签计数（测试内包裹，不改引擎） ───────────────────────────── */
let drawCount = 0;
let wrapped = false;
function wrapRngOnce(): void {
  if (wrapped) return;
  wrapped = true;
  const orig = Rng.prototype.next;
  Rng.prototype.next = function patchedNext(this: Rng): number {
    drawCount += 1;
    return orig.call(this);
  };
}

export interface ScenarioDigest {
  /** 场景 id：`skill:<skillId>`（对抗组）或 `skill:<skillId>#inert`（木桩组） */
  id: string;
  /** 战法类型（active/passive/command/pursuit/未知） */
  kind: string;
  /** 场景组别（duel / inert） */
  variant: ScenarioVariant;
  /** 战斗结果；`error` = 该战法跑崩了 */
  result: 'win' | 'loss' | 'draw' | 'error';
  rounds: number;
  /** 我方/敌方终局兵力总和 */
  myTroops: number;
  enemyTroops: number;
  /** 我方/敌方总伤害（普攻 + 战法，来自 report.stats） */
  myDamage: number;
  enemyDamage: number;
  /** 我方总回复量 */
  myHeal: number;
  /** 事件总数 */
  events: number;
  /** 事件类型直方图（只留出现过的，按类型名排序，便于 diff） */
  hist: Record<string, number>;
  /** RNG 抽签次数（`Rng.next` 调用次数） */
  rngDraws: number;
  /** 抛错信息（只取前 120 字） */
  error?: string;
}

/* ── 固定基座（不依赖 tests/fixtures.ts 的私有构造器） ───────────────── */
function mkGeneral(id: string, position: '前锋' | '中军' | '大营', o: Partial<General> = {}): General {
  return {
    id,
    name: `单位${id}`,
    rarity: '5星',
    cost: 3,
    faction: '汉',
    tags: [],
    mutualExclusionGroup: null,
    troopType: 'infantry',
    position,
    attack: 180,
    defense: 150,
    strategy: 150,
    speed: 80,
    attackRange: 2,
    maxTroops: 10000,
    mainSkillName: '',
    skillDesc: '',
    activeSkillIds: [],
    passiveSkillIds: [],
    commandSkillIds: [],
    pursuitSkillIds: [],
    morale: 100,
    ...o,
  };
}

/** 敌方木桩（速度低、四维弱 —— 保证我方 8 回合内有稳定输出可观测） */
function mkDummy(position: '前锋' | '中军' | '大营', troops: number): General {
  return mkGeneral(`dummy-${position}`, position, {
    name: `木桩${position}`,
    attack: 50,
    defense: 80,
    strategy: 60,
    speed: 20,
    maxTroops: troops,
  });
}

/** 把一条战法挂到「我方大营」的对应槽位（按 skill.type 分流） */
const SLOT_OF_KIND: Record<string, 'activeSkillIds' | 'passiveSkillIds' | 'commandSkillIds' | 'pursuitSkillIds'> = {
  active: 'activeSkillIds',
  passive: 'passiveSkillIds',
  command: 'commandSkillIds',
  pursuit: 'pursuitSkillIds',
};

/**
 * 一条战法 → 一场固定战斗。
 * @param variant `duel` = 敌方正常还手；`inert` = 敌方不还手（纯输出靶子）
 */
export function scenarioConfig(skillId: string, variant: ScenarioVariant = 'duel'): BattleConfig {
  const def = SKILL_REGISTRY[skillId] as unknown as Skill | undefined;
  const kind = String((def as unknown as Record<string, unknown> | undefined)?.type ?? 'unknown');
  const slot = SLOT_OF_KIND[kind] ?? 'activeSkillIds';
  const troops = TROOPS[variant];

  const back = mkGeneral('my-back', '大营', {
    name: '施法者',
    maxTroops: troops,
    [slot]: [skillId],
  } as Partial<General>);
  const myTeam: General[] = [
    mkGeneral('my-front', '前锋', { maxTroops: troops }),
    mkGeneral('my-mid', '中军', { maxTroops: troops }),
    back,
  ];
  const enemyTeam: General[] = [mkDummy('前锋', troops), mkDummy('中军', troops), mkDummy('大营', troops)];

  return {
    myTeam,
    enemyTeam,
    seed: SCENARIO_SEED,
    maxRounds: 8,
    ...(variant === 'inert' ? { inertSides: ['enemy' as const] } : {}),
  };
}

/**
 * **任意一场战斗 → digest**（通用；`digestOf` 与 `repro_order.test.ts` 共用）。
 *
 * @param cfg   战斗配置
 * @param id    场景 id（写进 digest 便于 diff 定位）
 * @param kind  战法/场景类型标签（可选）
 * @param variant 场景组别（可选，`repro_order` 传 fixture）
 */
export function digestOfConfig(
  cfg: BattleConfig,
  id: string,
  kind = 'battle',
  variant: ScenarioVariant = 'duel',
): ScenarioDigest {
  const base = { id, kind, variant };

  drawCount = 0;
  let report: ReturnType<typeof runBattle>;
  try {
    report = runBattle(cfg);
  } catch (e) {
    return {
      ...base,
      result: 'error',
      rounds: 0,
      myTroops: 0,
      enemyTroops: 0,
      myDamage: 0,
      enemyDamage: 0,
      myHeal: 0,
      events: 0,
      hist: {},
      rngDraws: drawCount,
      error: (e instanceof Error ? e.message : String(e)).slice(0, 120),
    };
  }

  const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);
  const myStats = report.stats.filter((s) => s.side === 'my');
  const enemyStats = report.stats.filter((s) => s.side !== 'my');

  const hist: Record<string, number> = {};
  for (const ev of report.events) {
    const t = String(ev.type);
    hist[t] = (hist[t] ?? 0) + 1;
  }
  const histSorted: Record<string, number> = {};
  for (const k of Object.keys(hist).sort()) histSorted[k] = hist[k]!;

  return {
    ...base,
    result: report.result,
    rounds: report.rounds,
    myTroops: sum(report.finalMyTroops),
    enemyTroops: sum(report.finalEnemyTroops),
    myDamage: sum(myStats.map((s) => s.attackDamage + s.skillDamage)),
    enemyDamage: sum(enemyStats.map((s) => s.attackDamage + s.skillDamage)),
    myHeal: sum(myStats.map((s) => s.healAmount)),
    events: report.events.length,
    hist: histSorted,
    rngDraws: drawCount,
  };
}

/** 单条战法 → digest */
export function digestOf(skillId: string, variant: ScenarioVariant = 'duel'): ScenarioDigest {
  const kind = String(
    ((SKILL_REGISTRY[skillId] as unknown as Record<string, unknown> | undefined)?.type as string) ?? 'unknown',
  );
  return digestOfConfig(
    scenarioConfig(skillId, variant),
    variant === 'duel' ? `skill:${skillId}` : `skill:${skillId}#${variant}`,
    kind,
    variant,
  );
}

/** 全部战法 × 全部组别（按 skillId 排序，保证快照稳定） */
export function allScenarioDigests(): ScenarioDigest[] {
  wrapRngOnce();
  const ids = Object.keys(SKILL_REGISTRY).sort();
  const out: ScenarioDigest[] = [];
  for (const v of SCENARIO_VARIANTS) {
    for (const id of ids) out.push(digestOf(id, v));
  }
  return out;
}

/** 只跑指定战法（排查用：`npx tsx -e "..."` 不方便，直接写小脚本调它） */
export function digestsOf(skillIds: string[], variant: ScenarioVariant = 'duel'): ScenarioDigest[] {
  wrapRngOnce();
  return skillIds.map((id) => digestOf(id, variant));
}

/** 战法总数（给测试断言用，避免快照数量悄悄变少） */
export function scenarioCount(): number {
  return Object.keys(SKILL_REGISTRY).length;
}

/** 场景总条数 = 战法数 × 组数 */
export function totalScenarioCount(): number {
  return scenarioCount() * SCENARIO_VARIANTS.length;
}
