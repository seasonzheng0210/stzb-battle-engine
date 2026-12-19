/**
 * 体系语料将池（2026-11-16）—— **⚠️ 已停用（2026-12-03）**，仅保留供 kb 工具/调试复用。
 *
 * 演进：外壳补将最初按「role + 统率升序」抓（菜刀中军补出 司马昭，18.5% 崩盘）
 *   → 2026-11-16 砍成语料证据档（defined 或 lift≥1.8）
 *   → 2026-12-02 generic 全池兜底删除（用户「只要攻略给过的队伍」）
 *   → 2026-12-03 **本模块的消费全部下线**（用户「from 落空就彻底不出队」）：
 *     斩龙刀实跑用 lift7.99 的【卫瓘】（任何斩龙刀攻略阵容里都没有，是**对手语境同现**）
 *     凑出「祝融/甄洛/卫瓘」假队 —— lift 高≠攻略成员，统计档照样编队。
 * 现状：plan_system.heroPool / plan_agent.poolOf 只认攻略 `from` 命中；候选不满 3 将 ⇒ 体系放弃。
 *
 * 数据源：`web/data/guides/cards.json` 的 `type='system'` 卡（26 张）
 *   · `topHeroes`: [{name, n, lift, defined}] —— 该体系语料里出现频次，**主依据**
 *   · `coreHeroes`: ['马超','张辽',...] —— 定义级核心将，给一个不低于 topHeroes 的权重
 * 都不看 `fields.teams`（阵容卡是另一层，避免把「对手队」的将混进来）。
 *
 * ⚠️ 体系 key 与语料卡名不是一一对应（`三曹攻其` ↔ `攻其`、`垒实体系` ↔ `垒实`、
 * `菜刀豹纹刀` ↔ `菜刀`），匹配靠 key/alias 去后缀后精确命中，**不做模糊包含**
 * （「攻其」包含于「三曹攻其」会误配）。
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

/** 语料 system 卡 */
export interface CorpusHeroRef {
  /** 语料出现频次 */
  n: number;
  /** 共现提升度（>1 表示比基准更常与体系同场） */
  lift: number;
  /** 语料认定为本体系统成员（`topHeroes[].defined === true`）—— 最高可信档 */
  defined: boolean;
}

interface SystemCard {
  top: Map<string, CorpusHeroRef>;
  core: string[];
}

let CACHE: Map<string, SystemCard> | null = null;

/**
 * 语料池分档（**不能用全部 topHeroes**，里面混着「被这个体系打的对手」）：
 *   · ① `defined === true` —— 语料明确写进体系成员（菜刀只有 马超/张辽/曹纯/文鸯/公孙瓒）
 *   · ② 非 defined 但 `lift ≥ LIFT_FLOOR` —— 显著高于基准的同现度，多半是客串成员
 *   · ③ 其余（如菜刀池里的 荀彧 107 次 / 陆抗 47 次，那是**对手**）→ 不进货真价实的语料池。
 *     ⚠️ 旧「最后兜底时用并标 generic」的全池兜底已删（2026-12-02 用户口径「只要攻略给过的
 *     队伍，其他编造出来的一律不要」）——语料没给的将现在**不补**。
 */
export const LIFT_FLOOR = 1.8;

function normKey(s: string): string {
  // 去掉体系后缀，「攻其体系」→「攻其」、「菜刀队」→「菜刀」
  return s.replace(/(变种|体系|队)$/u, '').trim();
}

function load(): Map<string, SystemCard> {
  if (CACHE) return CACHE;
  const out = new Map<string, SystemCard>();
  let raw: any;
  try {
    const p = path.resolve(process.cwd(), 'web/data/guides/cards.json');
    raw = JSON.parse(readFileSync(p, 'utf8'));
  } catch {
    CACHE = out;
    return out;
  }
  const walk = (o: any) => {
    if (!o || typeof o !== 'object') return;
    if (o.type === 'system' && typeof o.name === 'string') {
      const top = new Map<string, CorpusHeroRef>();
      for (const x of o.fields?.topHeroes ?? []) {
        if (!x?.name) continue;
        top.set(String(x.name), {
          n: Number(x.n ?? 1),
          lift: Number(x.lift ?? 0),
          defined: x.defined === true,
        });
      }
      const core: string[] = Array.isArray(o.fields?.coreHeroes) ? o.fields.coreHeroes.map(String) : [];
      // 核心将若不在 topHeroes 里，补进最高可信档
      const maxN = Math.max(1, ...[...top.values()].map((v) => v.n));
      for (const c of core) if (!top.has(c)) top.set(c, { n: maxN, lift: 99, defined: true });
      out.set(o.name, { top, core });
    }
    for (const k in o) walk(o[k]);
  };
  walk(raw);
  CACHE = out;
  return out;
}

/**
 * 某体系的语料将池：将名 → 频次/提升度/是否定义成员。
 * 匹配顺序：key/alias 去后缀后与语料卡名（也去后缀）精确相等；命中不到返回空 Map
 * （空 = 该体系没有语料卡 ⇒ 该位置**不补将**——2026-12-02 用户口径「只要攻略给过的队伍，
 *  其他编造出来的一律不要」，generic 全池兜底已删；配不出就换下一个体系，宁缺毋滥）。
 */
export function systemCorpusPool(systemKey: string, aliases: string[] = []): Map<string, CorpusHeroRef> {
  const cards = load();
  const cands = new Set<string>();
  for (const n of [systemKey, ...aliases]) {
    cands.add(n);
    cands.add(normKey(n));
  }
  for (const [cardName, card] of cards) {
    if (!cands.has(cardName) && !cands.has(normKey(cardName))) continue;
    return new Map(card.top);
  }
  return new Map<string, CorpusHeroRef>();
}

/** 兼容旧调用：只要「可信档」的将名（defined 或 lift ≥ LIFT_FLOOR），按频次降序 */
export function systemCorpusHeroes(systemKey: string, aliases: string[] = []): string[] {
  const pool = systemCorpusPool(systemKey, aliases);
  return [...pool.entries()]
    .filter(([, v]) => v.defined || v.lift >= LIFT_FLOOR)
    .sort((a, b) => {
      if (a[1].defined !== b[1].defined) return a[1].defined ? -1 : 1;
      return b[1].n - a[1].n;
    })
    .map(([n]) => n);
}

/** 调试用：列出体系 → 语料池大小 */
export function corpusPoolDebug(): Array<{ card: string; heroes: number; top: string[] }> {
  return [...load().entries()].map(([card, v]) => ({
    card,
    heroes: v.top.size,
    top: [...v.top.entries()]
      .filter(([, r]) => r.defined || r.lift >= LIFT_FLOOR)
      .sort((a, b) => b[1].n - a[1].n)
      .slice(0, 8)
      .map(([n, r]) => `${n}(${r.n}${r.defined ? '*' : ''})`),
  }));
}
