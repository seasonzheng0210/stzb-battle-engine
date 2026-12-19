/**
 * 配将闸：连击（combo）状态冲突（2026-11-15）
 *
 * 起因：用户抓「最新一次 web 配将把先驱突击给了张辽那一队」——
 *   张辽主战法【其疾如风】是 `all · ally`（给全队连击），司马昭再带【先驱突击】（自身连击），
 *   同一目标上两个连击源 → 语料「同类状态不可叠加」。而 CONFLICT_GROUPS 里**没有连击组**，
 *   配将阶段从来不审 ⇒ 这本书白占一格。
 *
 * 分层口径（用户 2026-11-15 拍板「分层判」）：
 *   · 同一将身上两本自身连击 → hard（后施加者必然无效）
 *   · 群体连击在场 + 别人带自身连击 → info（语料有并用先例：马超常带先驱 25 次、张辽-马超同队 45 次）
 *   · 两个将各自带自身连击（无群体连击）→ 不报（各给自己，不冲突）
 *
 * ⚠️ 别把「辽马 + 先驱」判死：那是语料经典配法，判 hard 会误杀。
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { STATUS_CATALOG } from '../src/engine/action/statusCatalog';
import type { StatusType } from '../src/engine/types';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { auditTeam, skillConflictsWithMain, initHeroIndex } from '../scripts/lib/mechanicRules';

const heroesPath = path.resolve(process.cwd(), 'web/data/heroes.json');

beforeAll(() => {
  const raw = JSON.parse(readFileSync(heroesPath, 'utf8'));
  initHeroIndex(Array.isArray(raw) ? raw : Object.values(raw));
});

const combos = (items: { level: string; msg: string }[]) => items.filter((x) => /combo/.test(x.msg));

describe('连击状态冲突（配将闸）', () => {
  it('张辽主战法其疾如风 + 司马昭带先驱突击 → 只报 info（本次实测那队）', () => {
    const r = auditTeam({
      tag: '菜刀豹纹刀(2026-11-15 实测)',
      slots: [
        { pos: '大营', heroId: 'h90', skills: ['长兵方阵', '温酒斩将'] },
        { pos: '中军', heroId: 'h702', skills: ['先驱突击', '疾击其后'] },
        { pos: '前锋', heroId: 'h27', skills: ['一夫当关', '反计之策'] },
      ],
    });
    const c = combos(r);
    expect(c).toHaveLength(1);
    expect(c[0]!.level).toBe('info');
    expect(c[0]!.msg).toContain('其疾如风');
    expect(c[0]!.msg).toContain('先驱突击');
  });

  it('同一将身上两本自身连击 → hard', () => {
    const r = auditTeam({
      tag: '先驱+连战同将',
      slots: [
        { pos: '大营', heroId: 'h90', skills: ['先驱突击', '连战'] },
        { pos: '中军', heroId: 'h702', skills: ['疾击其后'] },
        { pos: '前锋', heroId: 'h27', skills: ['一夫当关'] },
      ],
    });
    const hard = combos(r).filter((x) => x.level === 'hard');
    expect(hard).toHaveLength(1);
    expect(hard[0]!.msg).toContain('自身连击');
  });

  it('两将各自带自身连击（无群体连击）→ 不报（各给自己，不冲突）', () => {
    const r = auditTeam({
      tag: '各带各的',
      slots: [
        { pos: '大营', heroId: 'h90', skills: ['连战', '疾击其后'] },
        { pos: '中军', heroId: 'h702', skills: ['先驱突击'] },
        { pos: '前锋', heroId: 'h13', skills: ['一夫当关'] },
      ],
    });
    expect(combos(r)).toHaveLength(0);
  });

  it('语料经典「辽马 + 先驱」→ hard 必须为 0（不许误杀）', () => {
    const r = auditTeam({
      tag: '辽马+先驱',
      slots: [
        { pos: '大营', heroId: 'h13', skills: ['先驱突击', '疾击其后'] },
        { pos: '中军', heroId: 'h27', skills: ['长兵方阵', '攻其不备'] },
        { pos: '前锋', heroId: 'h479', skills: ['一夫当关', '反计之策'] },
      ],
    });
    expect(combos(r).filter((x) => x.level === 'hard')).toHaveLength(0);
    // 但应当给出 info 提示（马超的连击与其疾如风重复）
    expect(combos(r).some((x) => x.level === 'info')).toBe(true);
  });
});

describe('连击：配将阶梯跳过（skillConflictsWithMain）', () => {
  it('张辽自带其疾如风 → 带自身连击被跳过（配将时沿阶梯往下掉）', () => {
    expect(skillConflictsWithMain('h27', '先驱突击')).toBe(true);
    expect(skillConflictsWithMain('h27', '连战')).toBe(true);
  });

  it('马超/太史慈/司马昭主战法不是连击 → 先驱突击放行（别误杀语料标配）', () => {
    expect(skillConflictsWithMain('h13', '先驱突击')).toBe(false); // 马超（常带先驱 25 次）
    expect(skillConflictsWithMain('h90', '先驱突击')).toBe(false);
    expect(skillConflictsWithMain('h702', '先驱突击')).toBe(false);
  });
});

/**
 * 系统对齐（2026-11-15 用户问「战法冲突这么基础的东西之前没做吗」后补）：
 * 把引擎判「同类不可叠加」的状态按**目标重叠**分级——
 *   自己身上的状态（连击/规避/反击/分兵/概率规避）：同将两本 hard、群体来源+自身来源 info
 *   打敌人的控制（混乱/暴走/怯战/犹豫）：同队两本 info（群体目标只部分重叠）
 *   同号属性增益：数值替换取较高 → info
 */
import { ENGINE_STACK_STATUS } from '../scripts/lib/mechanicRules';

describe('引擎漂移防护：状态清单必须与状态目录同步', () => {
  // 2026-12-13 起，`sameType` 分支的那份手写清单已退役，唯一事实源是
  // `STATUS_CATALOG[type].conflict`（`STATE_FIRST_WINS_TYPES` 由它派生，core 只调 `isStateFirstWins`）。
  // 所以这里校验的不再是 core.ts 里的字面量，而是「本表里登记的状态，目录里都必须是状态档」。
  it('本表登记的每个状态在状态目录里都是 state_first_wins', () => {
    for (const st of Object.keys(ENGINE_STACK_STATUS)) {
      const reg = STATUS_CATALOG[st as StatusType];
      expect(reg, `状态目录里没有登记 ${st}`).toBeDefined();
      expect(reg.conflict, `${st} 在目录里不是 state_first_wins —— 引擎与本表脱节了`).toBe(
        'state_first_wins'
      );
    }
  });

  it('core.ts 仍在用派生判定（没有偷偷回退成手写清单）', () => {
    const core = readFileSync(path.resolve(process.cwd(), 'src/engine/action/core.ts'), 'utf8');
    expect(core.includes('isStateFirstWins(')).toBe(true);
  });
});

describe('状态类冲突（泛化后）', () => {
  it('打敌人的同类型控制：浑水摸鱼 + 落雷 都挂混乱 → info（部分重叠，不判违规）', () => {
    const r = auditTeam({
      tag: '双混乱',
      slots: [
        { pos: '大营', heroId: 'h702', skills: ['浑水摸鱼', '落雷'] },
        { pos: '中军', heroId: 'h24', skills: ['深谋远虑'] },
        { pos: '前锋', heroId: 'h27', skills: ['一夫当关'] },
      ],
    });
    const hit = r.filter((x) => /控制重复\[confusion\]/.test(x.msg));
    expect(hit).toHaveLength(1);
    expect(hit[0]!.level).toBe('info');
    expect(hit[0]!.msg).toContain('浑水摸鱼');
    expect(hit[0]!.msg).toContain('落雷');
  });

  it('同一将两本自身分兵：三军齐出 + 横扫 → hard', () => {
    const r = auditTeam({
      tag: '双分兵同将',
      slots: [
        { pos: '大营', heroId: 'h702', skills: ['三军齐出', '横扫'] },
        { pos: '中军', heroId: 'h24', skills: ['深谋远虑'] },
        { pos: '前锋', heroId: 'h27', skills: ['一夫当关'] },
      ],
    });
    const hard = r.filter((x) => x.level === 'hard' && /\[split\]/.test(x.msg));
    expect(hard).toHaveLength(1);
    expect(hard[0]!.msg).toContain('自身分兵');
  });

  it('群体分兵在场 + 别人带自身分兵：长兵方阵 + 三军齐出 → info', () => {
    const r = auditTeam({
      tag: '群体分兵+自身分兵',
      slots: [
        { pos: '大营', heroId: 'h702', skills: ['三军齐出'] },
        { pos: '中军', heroId: 'h24', skills: ['长兵方阵'] },
        { pos: '前锋', heroId: 'h27', skills: ['一夫当关'] },
      ],
    });
    const hit = r.filter((x) => /分兵重复\[split\]/.test(x.msg));
    expect(hit).toHaveLength(1);
    expect(hit[0]!.level).toBe('info');
  });

  it('同号属性增益同将：百战精兵(+32) + 强攻兵法(+28) → info', () => {
    const r = auditTeam({
      tag: '双攻击增益',
      slots: [
        { pos: '大营', heroId: 'h702', skills: ['百战精兵', '强攻兵法'] },
        { pos: '中军', heroId: 'h24', skills: ['深谋远虑'] },
        { pos: '前锋', heroId: 'h27', skills: ['一夫当关'] },
      ],
    });
    const hit = r.filter((x) => /属性重复\[attack_buff\]/.test(x.msg));
    expect(hit).toHaveLength(1);
    expect(hit[0]!.level).toBe('info');
    expect(hit[0]!.msg).toContain('攻击增益');
  });

  it('一增一减的属性不判冲突（百战精兵 +32 / 重伤 −15 各自共存）', () => {
    const r = auditTeam({
      tag: '一增一减',
      slots: [
        { pos: '大营', heroId: 'h702', skills: ['百战精兵', '重伤'] },
        { pos: '中军', heroId: 'h24', skills: ['深谋远虑'] },
        { pos: '前锋', heroId: 'h27', skills: ['一夫当关'] },
      ],
    });
    expect(r.filter((x) => /属性重复\[attack_buff\]/.test(x.msg))).toHaveLength(0);
  });
});

/**
 * 主战法「整场无法发动主动战法」→ 配将期禁主动（2026-11-16）
 *
 * 用户抓「血溅黄砂我记得效果是没法发动主动战法吧」：引擎注释写了这句代价，但 output 只建了增伤，
 * 后果是①配将器给马超塞主动战法（发不出去，白占一格）②引擎算马超时主动战法照常发动、分数虚高。
 * 已两头补：skills.ts 加 hesitation(999) + tags，heroSkillFits 拦主动战法。
 * 语料旁证：马超常带 6 本全是追击/被动/指挥，0 主动。
 */
import { heroSkillFits, mainLocksActive } from '../scripts/lib/mechanicRules';

describe('主战法禁主动 → 配将期拦主动战法', () => {
  it('马超（血溅黄砂）/ 孙策（霸王渡江）被标记为禁主动', () => {
    expect(mainLocksActive('h13')).toBe(true); // 马超
    expect(mainLocksActive('h450')).toBe(true); // 孙策
    expect(mainLocksActive('h90')).toBe(false);
    expect(mainLocksActive('h702')).toBe(false);
  });

  it('马超的主动战法全部被跳过，追击/被动/指挥放行', () => {
    expect(heroSkillFits('落雷', 'h13')).toBe(false);
    expect(heroSkillFits('浑水摸鱼', 'h13')).toBe(false);
    expect(heroSkillFits('疾击其后', 'h13')).toBe(true);
    expect(heroSkillFits('先驱突击', 'h13')).toBe(true);
    expect(heroSkillFits('怯心夺志', 'h13')).toBe(true);
    expect(heroSkillFits('回马', 'h13')).toBe(true);
  });

  it('对照：不禁主动的武将（太史慈）仍可带主动战法', () => {
    expect(heroSkillFits('落雷', 'h90')).toBe(true);
    expect(heroSkillFits('浑水摸鱼', 'h90')).toBe(true);
  });
});

/**
 * 主战法「整场禁普攻 / 禁治疗」（2026-11-16 用户选「1 2」）
 *   · 禁普攻（刘禅【赐剑长驱】）→ 追击战法一次都触发不了（追击靠普攻打出来）→ 配将期拦
 *   · 禁治疗（灵帝【帝临回光】第 3 回合起围困）→ 不是完全无效（前 2 回合仍有），只给 info
 */
import { mainLocksAttack, mainSelfRecoverLock } from '../scripts/lib/mechanicRules';

describe('主战法禁普攻 → 拦追击战法', () => {
  it('刘禅（赐剑长驱）被标记为禁普攻；马超只禁主动不禁普攻', () => {
    expect(mainLocksAttack('h689')).toBe(true); // 刘禅
    expect(mainLocksAttack('h13')).toBe(false); // 马超：血溅黄砂只禁主动
    expect(mainLocksAttack('h90')).toBe(false);
  });

  it('刘禅的追击战法被跳过，指挥/被动放行', () => {
    expect(heroSkillFits('疾击其后', 'h689')).toBe(false);
    expect(heroSkillFits('怯心夺志', 'h689')).toBe(false);
    expect(heroSkillFits('先驱突击', 'h689')).toBe(true); // 指挥
    expect(heroSkillFits('步步为营', 'h689')).toBe(true);
  });

  it('对照：不禁普攻的将照常带追击', () => {
    expect(heroSkillFits('疾击其后', 'h90')).toBe(true);
  });
});

describe('主战法禁治疗 → 只提示不判死', () => {
  it('灵帝【帝临回光】从第 3 回合起无法恢复兵力', () => {
    expect(mainSelfRecoverLock('h101')).toBe(3);
    expect(mainSelfRecoverLock('h13')).toBeNull();
  });

  it('带治疗战法时报 info（指明前 2 回合仍有效），不判违规', () => {
    const r = auditTeam({
      tag: '灵帝带治疗',
      slots: [
        { pos: '大营', heroId: 'h101', skills: ['重整旗鼓', '深谋远虑'] },
        { pos: '中军', heroId: 'h24', skills: ['众谋不懈'] },
        { pos: '前锋', heroId: 'h27', skills: ['一夫当关'] },
      ],
    });
    const hit = r.filter((x) => /recover-lock/.test(x.msg));
    expect(hit).toHaveLength(1);
    expect(hit[0]!.level).toBe('info');
    expect(hit[0]!.msg).toContain('前 2 回合有效');
  });
});
