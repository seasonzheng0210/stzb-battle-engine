import { describe, it, expect } from 'vitest';
import {
  heroKey,
  buildKey,
  isSameBuild,
  isSameSkillSet,
  scoresTie,
  mergeField,
  classify,
  type CandidateTeam,
  type CandidateSlot,
} from '../scripts/lib/teamMerge';

const slot = (pos: string, heroName: string, skills: string[], extra: Partial<CandidateSlot> = {}): CandidateSlot => ({
  pos, heroName, skills, ...extra,
});

const team = (
  heroNames: [string, string, string],
  slots: CandidateSlot[],
  source = '《测试攻略》',
  score?: { winRate: number; halfWidth: number } | null,
): CandidateTeam => ({ heroNames, slots, source: { title: source }, score });

describe('heroKey / buildKey', () => {
  it('武将组合键与顺序无关（同三将不同站位视为同一支队）', () => {
    const k1 = heroKey(['甘宁', '何太后', '司马炎']);
    const k2 = heroKey(['司马炎', '甘宁', '何太后']);
    expect(k1).toBe(k2); // 排序后稳定，不依赖输入顺序
  });

  it('配法键与战法顺序有关（顺序敏感）', () => {
    const a = team(['甘宁', '何太后', '司马炎'], [slot('大营', '甘宁', ['及锋而试', '汜水关'])]);
    const b = team(['甘宁', '何太后', '司马炎'], [slot('大营', '甘宁', ['汜水关', '及锋而试'])]);
    expect(buildKey(a)).not.toBe(buildKey(b));
  });
});

describe('isSameBuild（战法链顺序敏感）', () => {
  const base = team(['甘宁', '何太后', '司马炎'], [
    slot('大营', '甘宁', ['及锋而试', '汜水关']),
    slot('中军', '何太后', ['正始之变', '三军之众']),
    slot('前锋', '司马炎', ['垒实迎击', '敛众定气']),
  ]);

  it('完全相同 → 同配法', () => {
    const copy = team(['甘宁', '何太后', '司马炎'], [
      slot('大营', '甘宁', ['及锋而试', '汜水关']),
      slot('中军', '何太后', ['正始之变', '三军之众']),
      slot('前锋', '司马炎', ['垒实迎击', '敛众定气']),
    ]);
    expect(isSameBuild(base, copy)).toBe(true);
  });

  it('同一格战法顺序颠倒 → 不同配法', () => {
    const flipped = team(['甘宁', '何太后', '司马炎'], [
      slot('大营', '甘宁', ['汜水关', '及锋而试']),
      slot('中军', '何太后', ['正始之变', '三军之众']),
      slot('前锋', '司马炎', ['垒实迎击', '敛众定气']),
    ]);
    expect(isSameBuild(base, flipped)).toBe(false);
  });

  it('战法不同 → 不同配法', () => {
    const diff = team(['甘宁', '何太后', '司马炎'], [
      slot('大营', '甘宁', ['及锋而试', '汜水关']),
      slot('中军', '何太后', ['浑水摸鱼', '正始之变']),
      slot('前锋', '司马炎', ['垒实迎击', '鼎足江东']),
    ]);
    expect(isSameBuild(base, diff)).toBe(false);
  });

  it('武将不同 → 不同配法', () => {
    const other = team(['孙策', '马谡', '夏侯惇'], base.slots);
    expect(isSameBuild(base, other)).toBe(false);
  });
});

describe('mergeField（只补缺失，不覆盖已有）', () => {
  it('dst 缺失则补 src 的值', () => {
    const dst = slot('大营', '甘宁', ['及锋而试'], { treasure: null });
    const src = slot('大营', '甘宁', ['及锋而试'], { treasure: { name: '彤素', affix: '至策' } });
    const moved = mergeField(dst, src);
    expect(dst.treasure).toEqual({ name: '彤素', affix: '至策' });
    expect(moved).toContain('大营甘宁.treasure');
  });

  it('dst 已有值则不覆盖（冲突留给人工）', () => {
    const dst = slot('中军', '何太后', ['正始之变'], { treasure: { name: '博浪', affix: '艮止' } });
    const src = slot('中军', '何太后', ['正始之变'], { treasure: { name: '别鸣', affix: '清毅' } });
    mergeField(dst, src);
    expect(dst.treasure).toEqual({ name: '博浪', affix: '艮止' });
  });

  it('src 为空值不污染 dst', () => {
    const dst = slot('前锋', '司马炎', ['垒实迎击'], { points: '全谋' });
    const src = slot('前锋', '司马炎', ['垒实迎击'], { points: '' });
    mergeField(dst, src);
    expect(dst.points).toBe('全谋');
  });
});

describe('classify（四条分流）', () => {
  const existing: CandidateTeam[] = [
    team(['甘宁', '何太后', '司马炎'], [
      slot('大营', '甘宁', ['及锋而试', '汜水关'], { treasure: { name: '彤素', affix: '至策' } }),
      slot('中军', '何太后', ['正始之变', '三军之众']),
      slot('前锋', '司马炎', ['垒实迎击', '敛众定气']),
    ]),
  ];

  it('武将组合没见过 → new', () => {
    const c = team(['孙策', '马谡', '夏侯惇'], [
      slot('大营', '孙策', ['愈战愈勇']), slot('中军', '马谡', ['白刃']), slot('前锋', '夏侯惇', ['一夫当关']),
    ]);
    expect(classify(c, existing).kind).toBe('new');
  });

  it('武将同、战法链不同 → new-build', () => {
    const c = team(['甘宁', '何太后', '司马炎'], [
      slot('大营', '甘宁', ['及锋而试', '汜水关']),
      slot('中军', '何太后', ['浑水摸鱼', '正始之变']),
      slot('前锋', '司马炎', ['垒实迎击', '鼎足江东']),
    ]);
    expect(classify(c, existing).kind).toBe('new-build');
  });

  it('武将同、战法链同、有字段可补 → merge', () => {
    const c = team(['甘宁', '何太后', '司马炎'], [
      slot('大营', '甘宁', ['及锋而试', '汜水关']),
      slot('中军', '何太后', ['正始之变', '三军之众'], { points: '全谋' }), // 中军缺，这里有
      slot('前锋', '司马炎', ['垒实迎击', '敛众定气']),
    ]);
    expect(classify(c, existing).kind).toBe('merge');
  });

  it('武将同、战法链同、无新字段 → duplicate', () => {
    const c = team(['甘宁', '何太后', '司马炎'], [
      slot('大营', '甘宁', ['及锋而试', '汜水关']),
      slot('中军', '何太后', ['正始之变', '三军之众']),
      slot('前锋', '司马炎', ['垒实迎击', '敛众定气']),
    ]);
    expect(classify(c, existing).kind).toBe('duplicate');
  });
});

describe('isSameSkillSet（战法集合相同、顺序无关）', () => {
  it('战法集合相同、顺序不同 → true', () => {
    const a = team(['甘宁', '何太后', '司马炎'], [
      slot('中军', '何太后', ['正始之变', '浑水摸鱼']),
    ]);
    const b = team(['甘宁', '何太后', '司马炎'], [
      slot('中军', '何太后', ['浑水摸鱼', '正始之变']),
    ]);
    expect(isSameSkillSet(a, b)).toBe(true);
  });

  it('战法集合不同 → false', () => {
    const a = team(['甘宁', '何太后', '司马炎'], [
      slot('中军', '何太后', ['正始之变', '三军之众']),
    ]);
    const b = team(['甘宁', '何太后', '司马炎'], [
      slot('中军', '何太后', ['浑水摸鱼', '正始之变']),
    ]);
    expect(isSameSkillSet(a, b)).toBe(false);
  });

  it('武将不同 → false（即便战法集合相同）', () => {
    const a = team(['甘宁', '何太后', '司马炎'], [
      slot('大营', '甘宁', ['及锋而试', '汜水关']),
    ]);
    const b = team(['孙策', '马谡', '夏侯惇'], [
      slot('大营', '孙策', ['及锋而试', '汜水关']),
    ]);
    expect(isSameSkillSet(a, b)).toBe(false);
  });
});

describe('scoresTie（评分一致判定：差值 ≤ 半宽之和）', () => {
  it('差值在容差内 → tie', () => {
    expect(scoresTie({ winRate: 0.785, halfWidth: 0.004 }, { winRate: 0.790, halfWidth: 0.004 })).toBe(true);
  });
  it('差值超出容差 → 非 tie', () => {
    expect(scoresTie({ winRate: 0.70, halfWidth: 0.004 }, { winRate: 0.80, halfWidth: 0.004 })).toBe(false);
  });
});

describe('classify 规则④（战法集合同、顺序不同 → 看评分）', () => {
  const heroNames: [string, string, string] = ['甘宁', '何太后', '司马炎'];

  it('评分一致 → tie-drop（同套去重）', () => {
    const existing: CandidateTeam[] = [
      team(heroNames, [
        slot('中军', '何太后', ['正始之变', '浑水摸鱼']),
      ], '《A》', { winRate: 0.785, halfWidth: 0.004 }),
    ];
    const c = team(heroNames, [
      slot('中军', '何太后', ['浑水摸鱼', '正始之变']),
    ], '《B》', { winRate: 0.787, halfWidth: 0.004 });
    const r = classify(c, existing);
    expect(r.kind).toBe('tie-drop');
  });

  it('评分不同、候选更高 → keep-higher（淘汰低分，留候选）', () => {
    const existing: CandidateTeam[] = [
      team(heroNames, [
        slot('中军', '何太后', ['正始之变', '浑水摸鱼']),
      ], '《A》', { winRate: 0.70, halfWidth: 0.004 }),
    ];
    const c = team(heroNames, [
      slot('中军', '何太后', ['浑水摸鱼', '正始之变']),
    ], '《B》', { winRate: 0.82, halfWidth: 0.004 });
    const r = classify(c, existing);
    expect(r.kind).toBe('keep-higher');
    if (r.kind === 'keep-higher') {
      expect(r.into).toBe(c);          // 留候选（高分）
      expect(r.drop).toBe(existing[0]); // 淘汰现有（低分）
    }
  });

  it('评分不同、现有更高 → keep-higher（淘汰候选）', () => {
    const existing: CandidateTeam[] = [
      team(heroNames, [
        slot('中军', '何太后', ['正始之变', '浑水摸鱼']),
      ], '《A》', { winRate: 0.82, halfWidth: 0.004 }),
    ];
    const c = team(heroNames, [
      slot('中军', '何太后', ['浑水摸鱼', '正始之变']),
    ], '《B》', { winRate: 0.70, halfWidth: 0.004 });
    const r = classify(c, existing);
    expect(r.kind).toBe('keep-higher');
    if (r.kind === 'keep-higher') {
      expect(r.into).toBe(existing[0]); // 留现有（高分）
      expect(r.drop).toBe(c);           // 淘汰候选（低分）
    }
  });

  it('任一方无评分 → pending-score（暂共存，不淘汰）', () => {
    const existing: CandidateTeam[] = [
      team(heroNames, [
        slot('中军', '何太后', ['正始之变', '浑水摸鱼']),
      ], '《A》', { winRate: 0.785, halfWidth: 0.004 }),
    ];
    const c = team(heroNames, [
      slot('中军', '何太后', ['浑水摸鱼', '正始之变']),
    ], '《B》', null); // 新配法无评分
    const r = classify(c, existing);
    expect(r.kind).toBe('pending-score');
  });

  it('战法集合也不同 → 仍是 new-build（不受规则④影响）', () => {
    const existing: CandidateTeam[] = [
      team(heroNames, [
        slot('中军', '何太后', ['正始之变', '三军之众']),
      ], '《A》', { winRate: 0.785, halfWidth: 0.004 }),
    ];
    const c = team(heroNames, [
      slot('中军', '何太后', ['浑水摸鱼', '正始之变']), // 战法集合不同（三军之众 vs 浑水摸鱼）
    ], '《B》', { winRate: 0.80, halfWidth: 0.004 });
    expect(classify(c, existing).kind).toBe('new-build');
  });
});
