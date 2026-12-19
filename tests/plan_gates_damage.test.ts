/**
 * 配将闸：增减伤分类键冲突（2026-11-15 补齐，2026-11-26 补 skillType 维度）
 *
 * 引擎判冲突要四维同时相同（`core.ts:1040-1055`）：
 *   ① 同类（damage_boost / damage_reduce）
 *   ② 同战法类型 `sourceSkillType`（core.ts:1045：指挥/主动/被动/追击）
 *   ③ 同分类键 `damageClassKey`（大类=全域/攻击/谋略，小类=普通/主动/追击/指挥/战法/无）
 *   ④ 同方向（caused 造成 / taken 受到）+ 同号
 * 再加**作用侧有交集**（我方 vs 敌方）。
 *
 * ⚠️ 最关键的反向约束：**神兵天降（敌方·taken）+ 大赏三军（我方·caused）是法刀双核**，
 * 靠 side/dir 不同桶天然不冲突 —— 判死就是误杀整个法刀体系。
 * 同理：磐阵善守(指挥) 与 河内世泽(主动) 靠 skillType 不同桶天然不冲突 ——
 * 引擎 core.ts:1329「不同类型各自计数共存」，主动减伤吞不掉指挥减伤。
 *
 * 同类同键同号是「数值替换取较高」（引擎 1267 行），低的那本白带但不是完全无效 → info；
 * 已被语料 hard 组（enemy-damage-down / boost-aura / reduce-aura…）判过的战法对跳过，不重复报。
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { auditTeam, initHeroIndex, DAMAGE_MOD } from '../scripts/lib/mechanicRules';

const heroesPath = path.resolve(process.cwd(), 'web/data/heroes.json');

beforeAll(() => {
  const raw = JSON.parse(readFileSync(heroesPath, 'utf8'));
  initHeroIndex(Array.isArray(raw) ? raw : Object.values(raw));
});

const team = (a: string[], heroA = 'h702') => ({
  tag: 't',
  slots: [
    { pos: '大营', heroId: heroA, skills: a },
    { pos: '中军', heroId: 'h24', skills: ['深谋远虑'] },
    { pos: '前锋', heroId: 'h27', skills: ['一夫当关'] },
  ],
});
const modHits = (r: { level: string; msg: string }[]) => r.filter((x) => /重复\[(boost|reduce)\]/.test(x.msg));

describe('增减伤分类键冲突', () => {
  it('提取覆盖两种写法：grant_damage_boost（大赏/神兵）与 inflict_status（避其）', () => {
    expect(DAMAGE_MOD.size).toBeGreaterThan(100);
    expect(DAMAGE_MOD.get('大赏三军')?.[0]).toMatchObject({ skillType: 'command', dir: 'caused', side: 'ally', key: '全域|无' });
    expect(DAMAGE_MOD.get('神兵天降')?.[0]).toMatchObject({ skillType: 'command', dir: 'taken', side: 'enemy', key: '全域|无' });
    expect(DAMAGE_MOD.get('避其锋芒')?.[0]).toMatchObject({ skillType: 'command', kind: 'reduce', side: 'ally', key: '全域|无' });
    expect(DAMAGE_MOD.get('河内世泽')?.[0]).toMatchObject({ skillType: 'active', kind: 'reduce', key: '攻击|无' });
  });

  it('★ 法刀双核 神兵天降 + 大赏三军 → 不报（side/dir 不同桶，误杀会毁整个法刀）', () => {
    expect(modHits(auditTeam(team(['神兵天降', '大赏三军'])))).toHaveLength(0);
  });

  it('敌方同键减益（同为指挥：青丘媚祸 −24% + 汉韵旷野 −30%）→ info', () => {
    const r = modHits(auditTeam(team(['青丘媚祸', '汉韵旷野'])));
    expect(r).toHaveLength(1);
    expect(r[0]!.level).toBe('info');
    expect(r[0]!.msg).toContain('全域|无');
    expect(r[0]!.msg).toContain('敌方');
    expect(r[0]!.msg).toContain('指挥战法');
  });

  it('我方同键减伤（同为指挥：谋议宏图 30% + 抚民励德 20%）→ info', () => {
    const r = modHits(auditTeam(team(['谋议宏图', '抚民励德'])));
    expect(r).toHaveLength(1);
    expect(r[0]!.level).toBe('info');
    expect(r[0]!.msg).toContain('减伤重复');
    expect(r[0]!.msg).toContain('指挥战法');
  });

  it('★ 跨战法类型共存（主动 vs 指挥）不报：谋议宏图 30% + 谨言 16%', () => {
    expect(modHits(auditTeam(team(['谋议宏图', '谨言'])))).toHaveLength(0);
  });

  it('★ 跨战法类型共存（主动 vs 指挥）不报：密谋定蜀 −30% + 青丘媚祸 −24%', () => {
    expect(modHits(auditTeam(team(['密谋定蜀', '青丘媚祸'])))).toHaveLength(0);
  });

  it('★ 用户实例：磐阵善守(指挥) + 河内世泽(主动) → 不报（主动减伤与指挥减伤不冲突）', () => {
    const r = modHits(
      auditTeam({
        tag: '魏智',
        slots: [
          { pos: '大营', heroId: 'h702', skills: ['河内世泽'] },
          { pos: '中军', heroId: 'h24', skills: ['深谋远虑'] },
          { pos: '前锋', heroId: 'h476', skills: ['磐阵善守'] },
        ],
      }),
    );
    expect(r).toHaveLength(0);
  });

  it('主战法也参与（马超血溅黄砂 +120% 与 击势 +50% 同为 攻击|无）→ info', () => {
    // ⚠️ 这里必须配**被动**战法：马超【血溅黄砂】自带「整场无法发动主动战法」，
    //   主动战法（全军突击等）在配将期就被 `heroSkillFits` 跳过、引擎里也发不出去（2026-11-16 补）。
    const r = modHits(
      auditTeam({
        tag: '主战法参与',
        slots: [
          { pos: '大营', heroId: 'h13', skills: ['击势'] },
          { pos: '中军', heroId: 'h24', skills: ['深谋远虑'] },
          { pos: '前锋', heroId: 'h27', skills: ['一夫当关'] },
        ],
      }),
    );
    expect(r).toHaveLength(1);
    expect(r[0]!.msg).toContain('血溅黄砂(主战法)');
    expect(r[0]!.msg).toContain('击势');
  });

  it('已被语料 hard 组判过的战法对不重复报 info（白楼独舞 + 无心恋战 → 只有 hard）', () => {
    const r = auditTeam(team(['白楼独舞', '无心恋战']));
    expect(r.some((x) => x.level === 'hard' && /enemy-damage-down/.test(x.msg))).toBe(true);
    expect(modHits(r)).toHaveLength(0);
  });
});
