/**
 * 武将 → 二级兵种（可转方向）数据访问层
 * ---------------------------------------------------------------------------
 * 数据源：`web/data/hero_troops.json`
 *   ← 由 `docs/兵种转换表-全五星.md` 解析而来
 *   ← 该文档数据源是 `scripts/_official_hero.json` 的 `hero_type_availible` 字段（**官方原文，非推测**）
 *
 * 背景（2026-10-25 用户「主线还差啥」→ 选「补二级兵种」）：
 *   引擎 `src/engine/secondaryTroop.ts` 早就完整实现了二级兵种
 *   （轻骑兵速度 +15、弓骑兵战法距离 +1、死士四维 +18、长弓兵攻击距离 +1，
 *    还有重步兵/藤甲兵/象兵等的克制改写），**但 Agent 从来没填 `SlotCfg.secondaryTroop`**。
 *   这只是「数据 + 接线」的缺口，不是能力缺口。
 *
 * ⚠️ **官方允许跨兵系转换**（不要按常识拦）：
 *   例：蔡夫人（步）可转**长弓兵**（弓系）、何太后（弓）可转**禁卫**（步系）。
 *   这些是 `hero_type_availible` 原文，我一开始按「同兵系才对」的假设校验，
 *   误判了 19 处为"脏数据"，翻 `docs/兵种转换调研.md` 的代码解码表才确认是官方就长这样。
 *
 * 覆盖：158 个武将（其中五星 141/171 = 82%）——
 *   未覆盖的将**保持基础兵种**（不转），不硬凑。
 *   未覆盖原因：文档（官方 198 个「武将×阵营×兵种」组合）与库内 171 五星对不齐，
 *   主要是阵营标注差异（如官方表有「司马懿(汉)」，库内是魏/晋）与赛季版本重名。
 */
import troopsJson from './data/hero_troops.json';
import {
  SECONDARY_TROOPS,
  type SecondaryTroopType,
  type TroopFamily,
} from '../src/engine/secondaryTroop';
import type { TroopType } from '../src/engine/types';

interface TroopEntry {
  /** 武将名（排查用） */
  n: string;
  /** 基础兵种：步 / 弓 / 骑 */
  b: string;
  /** 可转方向（官方原文，可能跨兵系） */
  o: string[];
}

const DATA = troopsJson as Record<string, TroopEntry>;

/** 基础兵种 → 兵系 */
const FAMILY_OF_BASE: Record<TroopType, TroopFamily> = {
  cavalry: '骑兵系',
  archer: '弓兵系',
  infantry: '步兵系',
};

/** 该武将该英雄可转的二级兵种（空数组 = 无数据 / 不能转） */
export function secondaryOptionsOf(heroId: string): SecondaryTroopType[] {
  const e = DATA[heroId];
  if (!e) return [];
  const out: SecondaryTroopType[] = [];
  for (const name of e.o) {
    // 只收引擎认识的类型（防文档里出现引擎未实现的兵种）
    if (name in SECONDARY_TROOPS) out.push(name as SecondaryTroopType);
  }
  return out;
}

/** 数据里有没有这个武将（排查「为什么它没转兵种」时用） */
export function hasTroopData(heroId: string): boolean {
  return heroId in DATA;
}

/**
 * **转兵种后的兵系**（决定通用特性池）。
 *
 * 这是二级兵种的核心价值之一：转轻骑兵 → 吃骑兵系特性（疾行/出奇/难测…），
 * 转长弓兵 → 吃弓兵系特性（地利/齐射/直射…）。
 */
export function troopFamilyOf(
  baseTroop: TroopType,
  secondary?: SecondaryTroopType | null,
): TroopFamily {
  if (secondary && SECONDARY_TROOPS[secondary]) return SECONDARY_TROOPS[secondary].family;
  return FAMILY_OF_BASE[baseTroop] ?? '步兵系';
}

/** 数据统计（给日志/文档用） */
export function troopDataStats(): { heroes: number; byFamily: Record<string, number> } {
  const byFamily: Record<string, number> = {};
  for (const e of Object.values(DATA)) {
    byFamily[e.b] = (byFamily[e.b] ?? 0) + 1;
  }
  return { heroes: Object.keys(DATA).length, byFamily };
}
