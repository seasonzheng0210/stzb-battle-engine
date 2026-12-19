/**
 * 数据完整性校验器（P2-6）
 * ---------------------------------------------------------------------------
 * 来源：`docs/Stronghold复刻版拆解与引擎优化建议.md` §P2-6 ——
 * 把 `AGENTS.md:59` 那些**靠人记**的录入口径变成「提交即拦截」。
 *
 *   AGENTS.md:59 原文要点：受属性缩放（受谋略/受攻击/受速度…）的段**成长率留空**时，
 *   必须登记 `src/data/listing.ts` 的 `OFFLINE_MAIN_SKILLS` → 武将暂下架，等补齐再移出。
 *
 * 本测试守四条：
 *   ① 武将挂的主战法 id 必须在战法表里（改战法 id / 删战法时立刻暴露）
 *   ② 战法表自身的 id 与 key 一致（手写 `id: 'x'` 写错是最常见的低级错）
 *   ③ 缩放段缺 `growthRate` → 必须已登记下架（或在本文件的已知待办白名单里）
 *   ④ 白名单条目仍命中（待办补齐后提醒删条目，防止白名单烂掉）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SKILL_REGISTRY } from '../src/data/skills';
import { OFFLINE_MAIN_SKILLS } from '../src/data/listing';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

interface HeroRow {
  id: string;
  name: string;
  mainSkillId?: string;
  mainSkillName?: string;
}
const HEROES = JSON.parse(readFileSync(resolve(ROOT, 'web/data/heroes.json'), 'utf8')) as HeroRow[];

const SCALED_RE = /Scaled$/;

/** 收集「有缩放标记但没有 growthRate」的段（递归嵌套 output） */
function missingGrowth(): { id: string; kind: string; keys: string[] }[] {
  const out: { id: string; kind: string; keys: string[] }[] = [];
  const walk = (id: string, nodes: unknown[]): void => {
    for (const n of nodes) {
      if (!n || typeof n !== 'object') continue;
      const rec = n as Record<string, unknown>;
      const keys = Object.keys(rec).filter((k) => SCALED_RE.test(k) && rec[k] === true);
      if (keys.length && rec.growthRate === undefined) {
        out.push({ id, kind: String(rec.kind), keys });
      }
      for (const [k, v] of Object.entries(rec)) {
        if ((k === 'output' || k === 'outputs') && Array.isArray(v)) walk(id, v);
      }
    }
  };
  for (const [id, s] of Object.entries(SKILL_REGISTRY)) {
    const any = s as unknown as { output?: unknown[] };
    if (Array.isArray(any.output)) walk(id, any.output);
  }
  return out;
}

/**
 * 已知待办：包内 `tb_cfg_skill_detail` 找不到对应行，成长率暂时无法考据。
 * ⚠️ 补齐一个就从这里删一个 —— 第 4 条断言会盯着，防止白名单烂掉。
 */
const KNOWN_MISSING_GROWTH: Record<string, string> = {
  qianji_moubian: '千机谋变：strategy_damage 段受谋略但包内表无行，成长率待考据（2026-10-24 体检项 F）',
};

describe('数据完整性（武将挂槽 ↔ 战法表）', () => {
  it('武将挂的主战法 id 必须在战法表里', () => {
    const broken: string[] = [];
    let linked = 0;
    for (const h of HEROES) {
      const sid = h.mainSkillId;
      if (!sid) continue;                       // 主战法未实现 → 允许留空
      linked += 1;
      if (!SKILL_REGISTRY[sid as keyof typeof SKILL_REGISTRY]) {
        broken.push(`${h.id} ${h.name} → ${sid}（${h.mainSkillName ?? '?'}）`);
      }
    }
    // 2026-10-25 实测：395 条武将里 188 条挂了主战法（= SLOTTED_HEROES，含 17 个低星；
    // 其余是主战法尚未实现的武将，允许留空）。这条下限防的是"数据源整个挂掉"，
    // 不是要卡死数字 —— 真补齐了新战法，数字往上走不会红。
    expect(linked, '挂上主战法的武将太少 —— 数据来源是不是挂了？').toBeGreaterThan(180);
    expect(
      broken.length,
      `这些武将挂了战法表里不存在的 id（改了战法 id 或删了战法？）：\n  ${broken.slice(0, 10).join('\n  ')}`,
    ).toBe(0);
  });

  it('战法表每条的 id 与 key 一致，且 name/type 齐全', () => {
    const bad: string[] = [];
    for (const [key, s] of Object.entries(SKILL_REGISTRY)) {
      const any = s as unknown as { id?: string; name?: string; type?: string };
      if (any.id !== key) bad.push(`${key}：id 字段写着 "${any.id}"`);
      if (!any.name) bad.push(`${key}：缺 name`);
      if (!any.type) bad.push(`${key}：缺 type`);
    }
    expect(bad.length, `战法表字段问题：\n  ${bad.slice(0, 10).join('\n  ')}`).toBe(0);
  });

  it('受属性缩放却缺成长率的段，必须已登记下架或在已知待办里', () => {
    const missing = missingGrowth();
    const ids = [...new Set(missing.map((m) => m.id))];
    const unaccounted = ids.filter(
      (id) => !OFFLINE_MAIN_SKILLS[id] && !KNOWN_MISSING_GROWTH[id],
    );
    const detail = missing
      .filter((m) => unaccounted.includes(m.id))
      .map((m) => `${m.id}  ${m.kind}[${m.keys.join(',')}]`)
      .join('\n  ');
    expect(
      unaccounted.length,
      `这些战法的缩放段没有 growthRate，既不在 OFFLINE_MAIN_SKILLS 也不在已知待办白名单：\n  ${detail}\n` +
        `按 AGENTS.md:59 —— 要么补齐成长率，要么登记下架，要么写进本文件的 KNOWN_MISSING_GROWTH 并注明原因。`,
    ).toBe(0);
  });

  it('已知待办白名单里的条目仍真实存在（补齐后提醒删条目）', () => {
    const ids = new Set(missingGrowth().map((m) => m.id));
    const stale = Object.keys(KNOWN_MISSING_GROWTH).filter((id) => !ids.has(id));
    expect(
      stale.length,
      `这些待办已经补齐了，请把它们从 KNOWN_MISSING_GROWTH 删掉：\n  ${stale.join('\n  ')}`,
    ).toBe(0);
  });
});
