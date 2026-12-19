/**
 * **我方宝物背包 → 逐将配装**（截图口径）
 *
 * 数据来源：`web/data/my_treasures.json`（26 件，从「总览 → 宝物」tab 三页截图提取）。
 * 数值口径：`src/data/treasures.ts` 的默认 10 级（slot1/2 = value×5，slot3 固定）。
 * 词条：截图只显示词条**池子提示**（且「顿悟」根本不在 36 条词条里）→ 判定为未锻造，不计 affix。
 *
 * 为什么不让引擎穷举：宝物效应量级 1~3 个胜率点，而粗筛（318 队 × 3 场）半宽就有 ±3 点，
 * 引擎分辨不出优劣。所以按「特效语义 → 站位角色」规则配，配完再用完整三层跑增益验证。
 */
import { readFileSync } from 'node:fs';
import { TREASURES_BY_ID, type TreasureDef } from '../../src/data/treasures';
import type { TreasureLoadout, Position } from '../../src/engine/types';

export interface MineTreasure {
  name: string;
  def: TreasureDef;
  grade: string;
  tier: number;
}

/** 特效名 → 收益方向。没列到的名字一律当「中性」（只贡献强度分）。 */
const GROUP: Record<string, 'def' | 'phys' | 'skill' | 'strat' | 'heal' | 'speed'> = {
  // 防御向
  稳固: 'def', 坚忍: 'def', 沉稳: 'def', 强韧: 'def', 戒备: 'def', 不屈: 'def',
  坚毅: 'def', 安贞: 'def', 不移: 'def', 威势: 'def', 艮止: 'def',
  // 物理输出向
  骁锐: 'phys', 破敌: 'phys', 陷阵: 'phys', 无畏: 'phys', 蓄锐: 'phys', 奔袭: 'phys',
  击虚: 'phys', 强击: 'phys', 选锋: 'phys', 迸发: 'phys', 奇袭: 'phys',
  // 主动/追击战法增伤
  亢厉: 'skill', 至策: 'skill', 善谋: 'skill', 英勇: 'skill', 机敏: 'skill',
  熟虑: 'skill', 识破: 'skill', 惑言: 'skill',
  // 谋略向
  天资: 'strat', 颖悟: 'strat', 炫惑: 'strat', 驱火: 'strat', 筹算: 'strat', 先知: 'strat',
  // 恢复
  仁心: 'heal', 济世: 'heal', 不懈: 'heal',
  // 速度
  灵动: 'speed',
};

export type SlotRole = 'tank' | 'physDps' | 'stratDps' | 'support';

/** 站位角色想看什么：权重越高越优先 */
const WANT: Record<SlotRole, Partial<Record<'def' | 'phys' | 'skill' | 'strat' | 'heal' | 'speed', number>>> = {
  tank: { def: 3, heal: 1 },
  physDps: { phys: 3, skill: 2, speed: 1 },
  stratDps: { strat: 3, skill: 2, speed: 1 },
  support: { def: 2, heal: 2, skill: 1 },
};

export function loadMyTreasures(path = 'web/data/my_treasures.json'): MineTreasure[] {
  const raw = JSON.parse(readFileSync(path, 'utf8')) as {
    items: Array<{ name: string; id: number; grade: string; tier: number }>;
  };
  const out: MineTreasure[] = [];
  for (const it of raw.items) {
    const def = TREASURES_BY_ID[it.id];
    if (!def) continue;
    out.push({ name: it.name, def, grade: it.grade, tier: it.tier });
  }
  return out;
}

/** 一件宝物的「总量级」—— 用于同向候选之间比大小（百分点按 1、点值按 0.5 折算） */
function power(t: MineTreasure): number {
  return t.def.effects.reduce((a, e) => a + e.value * (e.unit === 'percent' ? 1 : 0.5), 0);
}

/** 该宝物对某个角色的适配分 */
function fit(t: MineTreasure, role: SlotRole): number {
  const want = WANT[role];
  let s = 0;
  for (const e of t.def.effects) {
    const g = GROUP[e.name.trim()];
    if (g) s += (want[g] ?? 0) * e.value * (e.unit === 'percent' ? 1 : 0.5);
  }
  return s;
}

export interface AssignSlot {
  heroId: string;
  heroName: string;
  position: Position | string;
  role: SlotRole;
}

export interface AssignResult {
  /** heroId → 宝物 */
  byHero: Map<string, TreasureLoadout>;
  /** 展示用 */
  rows: Array<{ position: string; heroName: string; role: SlotRole; treasure: string; effect: string }>;
  /** 没用上的（给报告看） */
  unused: string[];
}

/**
 * 逐位置挑宝物：每轮给「适配分最高的位置 × 该位置最合适的宝物」先配（贪心，物品唯一）。
 * 26 件 / 3 个人，贪心与穷举差别可以忽略（好货集中在 5 件罕俦 + 2 件稀世上）。
 */
export function assignTreasures(slots: AssignSlot[], items: MineTreasure[]): AssignResult {
  const pool = [...items];
  const byHero = new Map<string, TreasureLoadout>();
  const rows: AssignResult['rows'] = [];
  const todo = [...slots];

  while (todo.length && pool.length) {
    let best: { si: number; ti: number; score: number } | null = null;
    for (let si = 0; si < todo.length; si++) {
      for (let ti = 0; ti < pool.length; ti++) {
        const sc = fit(pool[ti], todo[si].role);
        if (!best || sc > best.score) best = { si, ti, score: sc };
      }
    }
    if (!best) break;
    const s = todo[best.si];
    const t = pool[best.ti];
    byHero.set(s.heroId, { treasureId: t.def.id, level: 10 });
    rows.push({
      position: String(s.position), heroName: s.heroName, role: s.role,
      treasure: `${t.name}（${t.grade}·${t.def.effects.length}阶）`,
      effect: t.def.effects.map((e) => `${e.name}${e.value}${e.unit === 'percent' ? '%' : ''}×${e.slot === 3 ? 1 : 5}`).join(' + '),
    });
    pool.splice(best.ti, 1);
    todo.splice(best.si, 1);
  }
  return { byHero, rows, unused: pool.map((t) => t.name) };
}
