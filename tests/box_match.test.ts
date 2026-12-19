/**
 * 识图对齐的自动决策（2026-11-12）
 * ---------------------------------------------------------------------------
 * 起因：用户用 plan.html 识图，10 条被打回人工 —— 7 个武将全是「同名多版」，
 * 但其中 5 个（郭嘉/庞统/陈到/小乔/夏侯惇）库里只有一张五星，其余是四星；
 * 按铁律「四星武将不进池」这就不是歧义，该自动定。另 2 个战法是 OCR 错字
 * （奇木折冲→奇术折冲、携兵不寡→擅兵不寡），差一个字，该自动纠。
 *
 * 这批用例钉住的是**自动决策的边界**：
 *   ✓ 五星唯一 → 自动定
 *   ✗ 多张五星同名（吕布 h3/h479、刘备 h16/h803）→ 必须交给人（猜错比报错危险，
 *     缨宁号「哪来的关羽」就是这么来的）
 *   ✓ 编辑距离 1 且唯一 → 自动纠
 *   ✗ 攻城器械名（冲车）绝不能被「差一个字」纠成 冲锋 —— 这是实现时真踩过的 bug
 */
import { describe, it, expect } from 'vitest';
import { matchHero, matchRecognition, matchSkill, resolveByRecheck, recheckRarityVerdict } from '../web/advisor/box';
import { seasonOf, heroDisplayName } from '../src/data/heroSeasons';
import { SKILL_REGISTRY } from '../src/data/skills';
import { readFileSync } from 'node:fs';

const heroJson = JSON.parse(readFileSync(new URL('../web/data/heroes.json', import.meta.url), 'utf8'));
const ALL = (Array.isArray(heroJson) ? heroJson : heroJson.heroes) as Array<Record<string, unknown>>;

describe('同名多版：五星唯一自动定', () => {
  const onlyFiveStar = ['郭嘉', '庞统', '陈到', '小乔', '夏侯惇'];
  it.each(onlyFiveStar.map((n) => [n]))('%s → 自动定到那张五星', (name) => {
    const m = matchHero({ name }, ALL as never);
    expect(m.status).toBe('ok');
    if (m.status === 'ok') {
      expect(m.id).toBeTruthy();
      expect(m.note).toContain('五星唯一');
    }
  });

  it('郭嘉必须是五星那版 h476（不是四星 h78）', () => {
    const m = matchHero({ name: '郭嘉' }, ALL as never);
    expect(m.status === 'ok' && m.id).toBe('h476');
  });

  it('吕布：汉/群两张都五星 → 必须交给人，绝不猜', () => {
    const m = matchHero({ name: '吕布' }, ALL as never);
    expect(m.status).toBe('ambiguous');
    if (m.status === 'ambiguous') {
      const ids = m.candidates!.map((c) => c.id);
      expect(ids).toContain('h3');
      expect(ids).toContain('h479');
    }
  });

  it('同名 ≥2 张五星一律进待定（2026-12-04 踩雷：模型误报阵营/兵种会静默定错版）', () => {
    // 即便模型报了阵营「群」，也不能自动定 h479 —— 元数据会看错（蜀刘备被定成汉刘备的教训）
    const m = matchHero({ name: '吕布', faction: '群' } as never, ALL as never);
    expect(m.status).toBe('ambiguous');
    if (m.status === 'ambiguous') {
      const ids = m.candidates!.map((c) => c.id);
      expect(ids).toEqual(expect.arrayContaining(['h3', 'h479']));
      expect(m.note).toContain('请点选');
    }
    // 即便不给阵营，候选里也绝不能有 NPC 卡 h10 —— 玩家不可能拥有它
    const amb = matchHero({ name: '吕布' }, ALL as never);
    if (amb.status === 'ambiguous') {
      expect(amb.candidates!.map((c) => c.id)).not.toContain('h10');
    }
  });

  it('刘备：蜀 h16 / 汉 h803 两张都五星 → 必须交给人', () => {
    const m = matchHero({ name: '刘备' }, ALL as never);
    expect(m.status).toBe('ambiguous');
    if (m.status === 'ambiguous') {
      const ids = m.candidates!.map((c) => c.id);
      expect(ids).toContain('h16');
      expect(ids).toContain('h803');
    }
  });
});

describe('OCR 错字：编辑距离 1 自动纠', () => {
  it('奇木折冲 → 奇术折冲', () => {
    const m = matchSkill({ name: '奇木折冲' }, SKILL_REGISTRY);
    expect(m.status === 'ok' && m.id).toBe('qishu_zhechong');
    expect(m.status === 'ok' && m.note).toContain('OCR');
  });

  it('火炽 + 品级 B → 火积（三候选用品级消歧，两字名也参与）', () => {
    const withGrade = matchSkill({ name: '火炽', grade: 'B' }, SKILL_REGISTRY);
    expect(withGrade.status === 'ok' && withGrade.id).toBe('huoji');
    expect(withGrade.status === 'ok' && withGrade.note).toContain('品级');
    // 没品级就分不出来（火辎C/火积B/火箭C 品级两个是C）→ 必须交给人，绝不瞎选
    const noGrade = matchSkill({ name: '火炽' }, SKILL_REGISTRY);
    expect(noGrade.status).toBe('ambiguous');
  });

  it('火铳 → 火辎（混淆表：三个「火X」都差一个字，只能靠用户确认的对照）', () => {
    const m = matchSkill({ name: '火铳' }, SKILL_REGISTRY);
    expect(m.status === 'ok' && m.id).toBe('huoozi');
    expect(m.status === 'ok' && m.note).toContain('火辎');
  });

  it('携兵不寡 → 擅兵不寡', () => {
    const m = matchSkill({ name: '携兵不寡' }, SKILL_REGISTRY);
    expect(m.status === 'ok' && m.id).toBe('shanbing_bugua');
  });

  it('冲车是攻城器械：状态 ignored，绝不被纠成「冲锋」', () => {
    const m = matchSkill({ name: '冲车' }, SKILL_REGISTRY);
    expect(m.status).toBe('ignored');
    expect(m.note).toContain('攻城器械');
    // 关键：不是「库里没有」这种含糊话，也不是纠错成功
    expect(m.note).not.toContain('冲锋');
  });

  it('投石轰击 / 云梯 同为 D 级攻城器械 → ignored', () => {
    for (const name of ['投石轰击', '云梯']) {
      const m = matchSkill({ name }, SKILL_REGISTRY);
      expect(m.status).toBe('ignored');
      expect(m.note).toContain('攻城器械');
    }
  });
});


describe('ignored 状态不进待人工（matchRecognition 层）', () => {
  it('侍卫 / 冲车 / 投石轰击 / 云梯 全部跳过，只在 notes 里留一笔', () => {
    const m = matchRecognition(
      {
        heroes: [{ name: '侍卫' }, { name: '郭嘉', faction: '魏' }],
        skills: [{ name: '冲车' }, { name: '投石轰击' }, { name: '云梯' }, { name: '焰焚箕轸' }],
      } as never,
      {},
    );
    expect(m.heroIds).toEqual(['h476']);
    expect(m.pendingHeroes.map((h: { raw: { name: string } }) => h.raw.name)).toEqual([]); // 侍卫不再待人工
    expect(m.pendingSkills.map((k: { raw: { name: string } }) => k.raw.name)).toEqual([]); // 三件攻城器械不再待人工
    expect(m.skillIds).toContain('yanfen_jizhen'); // 正常战法照常进池
    const joined = m.notes.join('\n');
    expect(joined).toContain('侍卫');
    expect(joined).toContain('冲车');
    expect(joined).toContain('投石轰击');
    expect(joined).toContain('云梯');
  });
});

describe('resolveByRecheck 逐图信号裁决（2026-12-05 吕布落人工排查）', () => {
  const lvbu = [
    { id: 'h3', name: '吕布', rarity: '5星', faction: '汉', troopType: 'cavalry' },
    { id: 'h479', name: '吕布', rarity: '5星', faction: '群', troopType: 'archer' },
  ] as never;

  it('平票（1票汉骑/1票群弓）但有一张读出主战法「辕门射戟」→ 铁证定 h479', () => {
    const r = resolveByRecheck(lvbu, {
      mainSkill: null, faction: null, troopType: null,
      got: [
        { pick: 1, mainSkill: null, faction: '汉', troopType: '骑' },
        { pick: 2, mainSkill: '辕门射戟', faction: '群', troopType: '弓' },
      ],
    });
    expect(r?.id).toBe('h479');
    expect(r?.how).toContain('辕门射戟');
  });

  it('两条主战法信号打架（辕门射戟 vs 金吾飞将）→ 平分 → 留人工', () => {
    const r = resolveByRecheck(lvbu, {
      mainSkill: null, faction: null, troopType: null,
      got: [
        { pick: 1, mainSkill: '金吾飞将', faction: '汉', troopType: '骑' },
        { pick: 2, mainSkill: '辕门射戟', faction: '群', troopType: '弓' },
      ],
    });
    expect(r).toBeNull();
  });

  it('主战法+阵营兵种合计（3分）压过两票阵营兵种（2分）→ 定群弓', () => {
    const r = resolveByRecheck(lvbu, {
      mainSkill: null, faction: null, troopType: null,
      got: [
        { pick: 1, mainSkill: null, faction: '汉', troopType: '骑' },
        { pick: 2, mainSkill: '辕门射戟', faction: '群', troopType: '弓' },
        { pick: 1, mainSkill: null, faction: '汉', troopType: '骑' },
      ],
    });
    expect(r?.id).toBe('h479');
    expect(r?.how).toContain('辕门射戟');
  });

  it('0 票（全图没找到）→ 无信号 → null（调用方写明原因留人工）', () => {
    const r = resolveByRecheck(lvbu, { mainSkill: null, faction: null, troopType: null, got: [] });
    expect(r).toBeNull();
  });
});

describe('skillNameMatch 主战法模糊裁决（2026-12-05 袁绍/刘备仍落人工）', () => {
  const yuanshao = [
    { id: 'h670', name: '袁绍', rarity: '5星', faction: '群', troopType: 'archer' },
    { id: 'h6', name: '袁绍', rarity: '5星', faction: '汉', troopType: 'infantry' },
  ] as never;

  it('模型读错一个字（威震河朔→威慑河朔）→ 编辑距离1唯一最近 → 定 h670', () => {
    const r = resolveByRecheck(yuanshao, {
      mainSkill: null, faction: null, troopType: null,
      got: [
        { pick: 1, mainSkill: '威慑河朔', faction: null, troopType: null },
        { pick: 2, mainSkill: null, faction: '汉', troopType: '步' },
      ],
    });
    expect(r?.id).toBe('h670');
  });

  it('读不出主战法时，整页元数据票 + 逐图票多数决：整页汉步 + 逐图汉步 vs 逐图群弓 → 定 h6', () => {
    const r = resolveByRecheck(yuanshao, {
      mainSkill: null, faction: null, troopType: null,
      got: [
        { pick: 1, mainSkill: null, faction: '群', troopType: '弓' },
        { pick: null, mainSkill: null, faction: '汉', troopType: '步' },
        { pick: null, mainSkill: null, faction: '汉', troopType: '步' },
      ],
    });
    expect(r?.id).toBe('h6');
  });

  it('两个候选都编辑距离≤1（不存在这种重名主战法时不会发生）→ 不认 → 留人工', () => {
    const r = resolveByRecheck(yuanshao, {
      mainSkill: '四世三公', faction: null, troopType: null,
      got: [],
    });
    expect(r?.id).toBe('h6');
  });
});

describe('recheckRarityVerdict 星级裁决（2026-12-05 四星关羽漏网）', () => {
  it('逐图一致读出 4星 → 返回 4星（四星及以下不进池，定版前拦截）', () => {
    expect(recheckRarityVerdict([
      { rarity: '4星' },
      { rarity: '4' },
    ])).toBe('4星');
  });

  it('有 5星 读数 → null（继续定版流程，4星 票算模型看错别处）', () => {
    expect(recheckRarityVerdict([
      { rarity: '4星' },
      { rarity: '5星' },
    ])).toBeNull();
  });

  it('读不出星级（含视图注入的 null 元数据票）→ null', () => {
    expect(recheckRarityVerdict([
      { rarity: null },
      { rarity: null },
    ])).toBeNull();
    expect(recheckRarityVerdict(undefined)).toBeNull();
  });

  it('四星/三星 混读一致非 5星 → 拦（都是「及以下」，返回归一后的第一票）', () => {
    expect(recheckRarityVerdict([
      { rarity: '四星' },
      { rarity: '3星' },
    ])).toBe('4星');
  });
});

describe('赛季版本标注（2026-12-05 用户定：普通/XP/S2/SP/S3）', () => {
  it('name 前缀识别 XP / SP（库内自带前缀）', () => {
    expect(seasonOf('h784', 'XP周瑜')).toBe('XP');
    expect(seasonOf('h102001', 'SP赵云')).toBe('SP');
    expect(seasonOf('h102014', 'SP张角')).toBe('SP');
  });

  it('S2 限定五星（主战法铁证核过原文）', () => {
    expect(seasonOf('h479', '吕布')).toBe('S2'); // 辕门射戟
    expect(seasonOf('h480', '董卓')).toBe('S2'); // 酒池肉林
    expect(seasonOf('h476', '郭嘉')).toBe('S2'); // 奇佐鬼谋
  });

  it('S3 限定五星 + 活动兑换十常侍', () => {
    expect(seasonOf('h496', '诸葛亮')).toBe('S3'); // 弓诸葛·明其虚实
    expect(seasonOf('h495', '颜良＆文丑')).toBe('S3');
    expect(seasonOf('h2', '十常侍')).toBe('S3');
  });

  it('SP 无前缀补标（h102xxx 段四星，主战法对上 S3 赛季奖励名单）', () => {
    expect(seasonOf('h102010', '袁术')).toBe('SP');
    expect(seasonOf('h102007', '典韦')).toBe('SP');
  });

  it('普通版本不加前缀；非普通版本统一「赛季·」格式（剥掉库内自带 XP/SP 前缀重拼）', () => {
    expect(heroDisplayName('h3', '吕布')).toBe('吕布');
    expect(heroDisplayName('h16', '刘备')).toBe('刘备');
    expect(heroDisplayName('h479', '吕布')).toBe('S2·吕布');
    expect(heroDisplayName('h784', 'XP周瑜')).toBe('XP·周瑜');
    expect(heroDisplayName('h102001', 'SP赵云')).toBe('SP·赵云');
    expect(heroDisplayName('h102010', '袁术')).toBe('SP·袁术');
  });

  it('查证过不是赛季版的易混条目按普通', () => {
    expect(seasonOf('h804', '曹操')).toBe('普通'); // 官网100804 十周年普通新将
    expect(seasonOf('h337', '貂蝉')).toBe('普通'); // 官网100337 普通卡池
  });
});

describe('cost 信号裁决（2026-12-05 SP张角 vs 普通张角：主战法/阵营/兵种全同，只有 C 值不同）', () => {
  const zhangjue = [
    { id: 'h8', name: '张角', rarity: '5星', faction: '群', troopType: 'cavalry', cost: 2.5 },
    { id: 'h102014', name: 'SP张角', rarity: '5星', faction: '群', troopType: 'cavalry', cost: 3 },
  ] as never;

  it('主战法同名（黄天当立）分不出 → 逐图 cost 读 3 → 唯一命中 SP张角', () => {
    const r = resolveByRecheck(zhangjue, {
      mainSkill: '黄天当立', faction: '群', troopType: '骑',
      got: [{ pick: null, mainSkill: '黄天当立', faction: '群', troopType: '骑', cost: '3' }],
    });
    expect(r?.id).toBe('h102014');
    expect(r?.how).toContain('3C');
  });

  it('cost 读 2.5 → 定普通张角 h8', () => {
    const r = resolveByRecheck(zhangjue, {
      mainSkill: null, faction: null, troopType: null,
      got: [{ pick: 1, mainSkill: '黄天当立', faction: '群', troopType: '骑', cost: '2.5C' }],
    });
    expect(r?.id).toBe('h8');
  });

  it('cost 读数没对上任何候选（模型读错）→ 不计分 → 留人工', () => {
    const r = resolveByRecheck(zhangjue, {
      mainSkill: null, faction: null, troopType: null,
      got: [{ pick: null, mainSkill: null, faction: '群', troopType: '骑', cost: '7' }],
    });
    expect(r).toBeNull();
  });

  it('多图投票：一张 cost 读错、其余读对 → 多数定 SP张角', () => {
    const r = resolveByRecheck(zhangjue, {
      mainSkill: null, faction: null, troopType: null,
      got: [
        { pick: 1, mainSkill: '黄天当立', faction: '群', troopType: '骑', cost: '2.5' },
        { pick: 2, mainSkill: '黄天当立', faction: '群', troopType: '骑', cost: '3' },
        { pick: 2, mainSkill: '黄天当立', faction: '群', troopType: '骑', cost: '3' },
      ],
    });
    expect(r?.id).toBe('h102014');
  });
});
