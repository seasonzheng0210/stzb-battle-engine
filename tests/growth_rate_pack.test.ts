/**
 * 战法成长率锁定（2026-10-23 批次 A：71 个效果段 / 57 个战法；
 *                    批次 B：+27 段 / +8 战法，合计 98 段 / 65 战法）。
 *
 * 数据来源：官方客户端增量补丁包里的配置表
 *   `res/csharp/data/tcfg/tb_cfg_skill_detail.bin`
 *   （patch9.1.1504889.stzb9.ast.all；全文件 XOR 0x8E509FE8596791FB；MemoryPack DenseDict + StringTable）
 * 换算：`80 锚点基值 = f13 + 0.4 × f12`、`成长率 = f12 / 200`；
 *       `f12 ≥ 1000` 的属性点类效果以 1/100 定点存放，基值与成长率再 ÷100。
 *
 * 与 `strategy_growth.test.ts` 的分工：
 *   - 那边按「效果键」聚合，适合单效果段、成长率唯一的战法；
 *   - 这边按「基值 → 成长率」逐段锁定，能覆盖同一战法多段不同值、
 *     以及 20% / 0.2 两种书写口径、负值（降低）写法。
 *
 * ⚠️ 夹具 `tests/fixtures/growth_rate_pack.json` 是包内实测值，不是实现快照。
 *   若官方改版导致数值变化，应重新生成夹具（生成脚本见仓库外
 *   `stzb_schema/herodata/build_pack_fixture.py`），而不是放宽断言。
 */
import { describe, it, expect } from 'vitest';

import { SKILL_REGISTRY } from '../src/data/skills';
import packJson from './fixtures/growth_rate_pack.json';

interface Segment {
  /** 80 锚点基值（官方描述里的数值） */
  base: number;
  /** 成长率/属性点 */
  growth: number;
  /** 官方 skill_id */
  official: number;
  /** 第 N 个效果段 */
  segment: number;
  /** 效果段语义标签 */
  label: string;
  /** 包内 detail_id */
  detail: number;
}

const PACK = packJson as Record<string, Segment[]>;

/**
 * 收集对象图里所有带数值的效果值节点。
 * 引擎里恢复类战法用的是 `healRate / healGrowthRate`（百战无怯、胜负先征等 grant_first_aid 口径），
 * 其余用 `rate|amount / growthRate`，两者都要覆盖。
 */
function collectScaledNodes(node: unknown, out: Array<{ value: number; growth: number | undefined }> = []) {
  if (!node || typeof node !== 'object') return out;
  if (Array.isArray(node)) {
    for (const item of node) collectScaledNodes(item, out);
    return out;
  }
  const obj = node as Record<string, unknown>;
  const pairs: Array<[string, string]> = [
    ['rate', 'growthRate'],
    ['amount', 'growthRate'],
    ['healRate', 'healGrowthRate'],
    // 锦车持节：`roundStartChance.chance`（百分点）+ `growthRate` 受谋略缩放
    ['chance', 'growthRate'],
  ];
  for (const [valueKey, growthKey] of pairs) {
    const v = obj[valueKey];
    if (typeof v === 'number' && Number.isFinite(v)) {
      const g = obj[growthKey];
      out.push({ value: Math.abs(v), growth: typeof g === 'number' ? g : undefined });
    }
  }
  for (const v of Object.values(obj)) collectScaledNodes(v, out);
  return out;
}

/** 基值可能写成 20 或 0.2 两种口径 */
function baseCandidates(base: number): number[] {
  const list = [Math.abs(base)];
  if (Math.abs(base) >= 1) list.push(Math.abs(base) / 100);
  return list;
}

describe('战法成长率锁定（包内 tb_cfg_skill_detail）', () => {
  it('夹具规模未被误删', () => {
    expect(Object.keys(PACK).length).toBe(65);
    expect(Object.values(PACK).reduce((n, v) => n + v.length, 0)).toBe(98);
  });

  it('夹具里的引擎 id 都存在于 SKILL_REGISTRY', () => {
    const missing = Object.keys(PACK).filter((id) => !SKILL_REGISTRY[id]);
    expect(missing).toEqual([]);
  });

  it('每个效果段的「基值 → 成长率」都与实现一致', () => {
    const problems: string[] = [];
    for (const [id, segs] of Object.entries(PACK)) {
      const skill = SKILL_REGISTRY[id];
      if (!skill) continue;
      const nodes = collectScaledNodes(skill);
      for (const seg of segs) {
        const cands = baseCandidates(seg.base);
        const hit = nodes.filter((n) => cands.some((c) => Math.abs(n.value - c) < 0.05));
        if (hit.length === 0) {
          problems.push(`${id} seg${seg.segment}：找不到基值 ${seg.base}（${seg.label}）`);
          continue;
        }
        const ok = hit.some((n) =>
          seg.growth === 0 ? n.growth === undefined || n.growth === 0 : Math.abs((n.growth ?? NaN) - seg.growth) < 1e-9,
        );
        if (!ok) {
          const got = hit.map((n) => n.growth ?? '(无)').join(' / ');
          problems.push(`${id} seg${seg.segment}：基值 ${seg.base} 的成长率应为 ${seg.growth}，实际 ${got}`);
        }
      }
    }
    expect(problems).toEqual([]);
  });
});

/**
 * 护栏：凡是标了「受某属性缩放」的段，必须同时给出成长系数。
 *
 * 背景：2026-10-23 二次审计发现 17 处 `*Scaled: true` 却没配 `growthRate` 的段，
 * 引擎会静默按「只吃 80 锚点基值、不随属性成长」处理，与官方描述「受某属性影响」矛盾。
 * 本用例防止后续新增战法时再漏配。
 *
 * 白名单里的 3 个战法在客户端包内表 `tb_cfg_skill_detail` 中没有对应行，
 * 官方 6535 条战法表按名字与描述特征双向反查也无同名条目（源为项目早期自录
 * `skill_extra.json`），成长系数无从取得，只能保留缩放标记占位。
 * 一旦能从新版本包里取到数据，应删掉对应白名单项并补夹具。
 */
const NO_PACK_SOURCE = new Set(['qianji_moubian', 'shiqiang_cuifeng', 'lianwei_qiongji']);

/** 收集「标了缩放但没给成长系数」的对象路径 */
function findScaledWithoutGrowth(node: unknown, path: string, out: string[] = []): string[] {
  if (!node || typeof node !== 'object') return out;
  if (Array.isArray(node)) {
    node.forEach((item, i) => findScaledWithoutGrowth(item, `${path}[${i}]`, out));
    return out;
  }
  const obj = node as Record<string, unknown>;
  const scaledKeys = Object.keys(obj).filter((k) => k.endsWith('Scaled') && obj[k] === true);
  if (scaledKeys.length > 0) {
    // 成长系数字段有三种写法：growthRate / rateGrowthRate / boostGrowthRate / healGrowthRate
    const hasGrowth = Object.keys(obj).some(
      (k) => k.toLowerCase().endsWith('growthrate') && typeof obj[k] === 'number',
    );
    if (!hasGrowth) out.push(`${path} (${scaledKeys.join(',')})`);
  }
  for (const [k, v] of Object.entries(obj)) findScaledWithoutGrowth(v, `${path}.${k}`, out);
  return out;
}

describe('缩放段成长系数完备性', () => {
  it('除无包内表来源的 3 个战法外，不存在「标了缩放却没给成长系数」的段', () => {
    const problems: string[] = [];
    for (const [id, skill] of Object.entries(SKILL_REGISTRY)) {
      if (NO_PACK_SOURCE.has(id)) continue;
      for (const p of findScaledWithoutGrowth(skill, id)) problems.push(p);
    }
    expect(problems).toEqual([]);
  });

  it('白名单里的战法确实仍然缺系数（数据回补后须同步删白名单）', () => {
    const stale: string[] = [];
    for (const id of NO_PACK_SOURCE) {
      const skill = SKILL_REGISTRY[id];
      if (!skill) {
        stale.push(`${id}：战法已不存在`);
        continue;
      }
      if (findScaledWithoutGrowth(skill, id).length === 0) {
        stale.push(`${id}：已补齐成长系数，请从白名单移除`);
      }
    }
    expect(stale).toEqual([]);
  });
});
