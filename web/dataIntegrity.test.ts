/**
 * Web 战法数据完整性测试：
 *  1. SKILL_REGISTRY 每个战法都应有官方品级（web/data/skill_grades.json）与描述（web/data/skill_desc.json）——
 *     防止新战法入库后忘记重跑 scripts/gen_skill_data.mjs（曾导致奋疾先登显示 B 级图标 + 描述无法加载，
 *     悬停 tooltip 正常因为 tooltip 用 heroes.json 的 skillDesc）
 *  2. 品级回归：奋疾先登（乐进·S 级）等主战法品级正确
 */
import { describe, it, expect } from 'vitest';
import { SKILL_REGISTRY } from '../src/data/skills';
import {
  SKILL_GRADES,
  SKILL_DESCS,
  skillGrade,
  skillDesc,
  ALL_HEROES,
  HEROES,
  GENERIC_SKILL_IDS,
  MAIN_SKILL_IDS,
  isMainSkill,
  SLOTTED_HEROES,
  HERO_META,
} from './heroes';
import { LEARNABLE_SKILL_IDS } from './teamConfig';
import skillDismantlingJson from './data/skill_dismantling.json';
import portraitsJson from './data/portraits.json';

/** heroId 映射（用于「heroId 与主战法同源」守卫） */
const PORTRAITS = portraitsJson as Record<string, { heroId?: number } | undefined>;

describe('Web 战法数据完整性（scripts/gen_skill_data.mjs 生成物）', () => {
  it('SKILL_REGISTRY 全部战法都有品级与描述（新增战法后须重跑生成脚本）', () => {
    const ids = Object.keys(SKILL_REGISTRY);
    expect(ids.length).toBeGreaterThan(0);
    const missingGrades = ids.filter((id) => !SKILL_GRADES[id]);
    const missingDescs = ids.filter((id) => !SKILL_DESCS[id]);
    expect(missingGrades, '缺品级的战法（skill_grades.json）').toEqual([]);
    expect(missingDescs, '缺描述的战法（skill_desc.json）').toEqual([]);
  });

  it('奋疾先登（乐进主战法）：S 级品级 + 描述可加载（回归：曾缺失导致 B 级图标/描述空白）', () => {
    expect(skillGrade('fenji_xiandeng')).toBe('S');
    const entry = SKILL_DESCS['fenji_xiandeng'];
    expect(entry).toBeTruthy();
    expect(entry.quality).toBe('S');
    expect(skillDesc('fenji_xiandeng')).toContain('攻击伤害提升8.0%'); // 满级描述
    expect(entry.desc1.length).toBeGreaterThan(0); // 1 级描述
    expect(entry.targetType).toBeTruthy();
  });

  it('品级回退兜底不掩盖缺失：skill_grades 覆盖全部注册战法时品级均来自官方数据', () => {
    // 若 SKILL_GRADES 有缺口，skillGrade() 会回退 'B'——上一条已保证无缺口，此处校验典型主战法
    expect(skillGrade('liehuo_fenzhou')).toBe('S'); // 黄盖·烈火焚舟
    expect(skillGrade('huangyi_liuli')).toBe('S'); // 刘备·皇裔流离
    expect(skillGrade('jinkui_yaolue')).toBe('S'); // 张机·金匮要略
  });
});

/**
 * 数据层不变量（2026-10-23 官方 CDN 全量入库，2026-10-24 收口后）：
 * heroes.json 由 170 五星扩到 **395 将**（五星 171 / 四星 156 / 三星 68）。
 *
 * 四星及以下为**纯数据入库**——八维、成长、画像、主战法名与描述都在；其中 65 个挂了专属
 * `mainSkillId`（只进 `SLOTTED_HEROES`，不进配将池），其余留空。
 *
 * 两条历史教训（均已闭环，写进回归守卫）：
 * - ⚠️ CDN `100840` 是**幽灵条目**，2026-10-23 删除：官方武将表（947 条）无此 id，
 *   身份字段取自 `100473` 许褚、战法 / 兵种 / 政策整块抄自孟获 `100815`。
 *   详见 `docs/许褚id解耦-2026-10-23.md` §七。
 * - ⚠️ `h785` 马腾的 `heroId` 曾指到 `100605`（未上线卡，自带铁马撼岳），与库内
 *   `mainSkillId = fuboyangsha`（伏波扬砂 = `100785`）不同源。判 id 对齐不能只看
 *   heroId 在不在官方表，还要比对 `skill_init` ↔ 库内战法名是否同源。
 */
describe('武将数据层：官方 CDN 全量 395 将', () => {
  it('条数与星级分布正确、id 唯一', () => {
    expect(ALL_HEROES.length).toBe(395);
    const byRarity = ALL_HEROES.reduce<Record<string, number>>((m, h) => {
      m[h.rarity] = (m[h.rarity] ?? 0) + 1;
      return m;
    }, {});
    expect(byRarity).toEqual({ '5星': 171, '4星': 156, '3星': 68 });
    expect(new Set(ALL_HEROES.map((h) => h.id)).size).toBe(ALL_HEROES.length);
  });

  /**
   * ⚠️ 2026-12-06 修正：上面那条「100840 是幽灵条目」的结论**已作废**。
   *   官网武将库 `https://stzb.163.com/herolist/100840.html` 现在就是「许褚-魏-步」：
   *   cost 3.5 / 距离 2 / 初始 97·88·53·51 / 基础战法【裸衣鏖战】/ 可转重步兵·禁卫
   *   （2026-09-16 重做上线的全赛季五星许褚）。当年判"战法抄孟获 100815"是因为
   *   用了一份**尚未包含该卡的包快照**。现该卡由 `scripts/guides/official_hero_patch.json`
   *   带出处补进官方源，库内 id = h840（旧语义 id xuchu 已并入 aliases）。
   */
  it('许褚 = 官方 100840（h840 唯一一条，面板与官网一致）', () => {
    const h840 = ALL_HEROES.find((h) => h.id === 'h840');
    expect(h840).toBeDefined();
    expect(h840?.name).toBe('许褚');
    expect(h840?.faction).toBe('魏');
    expect(h840?.troopType).toBe('infantry');
    expect(h840?.cost).toBe(3.5);
    expect(h840?.mainSkillId).toBe('luoyi_aozhan');
    expect(h840?.officialHeroId).toBe(100840);
    // 面板与官网一致（防"许褚壳 + 孟获数据"回流）
    expect([h840?.baseAttack, h840?.baseDefense, h840?.baseStrategy, h840?.baseSpeed]).toEqual([97, 88, 53, 51]);
    expect([h840?.growthAttack, h840?.growthDefense, h840?.growthStrategy, h840?.growthSpeed]).toEqual([2.2, 1.95, 0.48, 0.46]);
    // 许褚只有这一条，且旧 id 进 aliases 供旧数据解析
    expect(ALL_HEROES.filter((h) => h.name === '许褚')).toHaveLength(1);
    expect(h840?.aliases).toContain('xuchu');
  });

  /**
   * 回归守卫：heroId 必须与库内主战法**同源**。
   *
   * 2026-10-24 修过一处：`h785` 马腾的 heroId 指到 `100605`（未上线卡，自带铁马撼岳
   * 200858），而库内 `mainSkillId = fuboyangsha` 是伏波扬砂（200255，属 `100785`）。
   * 两处都「能在官方表查到」，所以光查 heroId 存在性抓不出来，必须比对战法同源。
   */
  it('heroId 与库内主战法同源（马腾 / 吕布三卡 / 许褚）', () => {
    const cases: Array<[string, number, string]> = [
      ['h785', 100785, 'fuboyangsha'], // 马腾·伏波扬砂 = skill_init 200255
      ['h10', 100010, 'tianxia_wushuang'], // 吕布·天下无双 = skill_init 200010
      ['h3', 100003, 'jinwu_feijiang'], // 吕布·金吾飞将 = skill_init 200003
      ['h479', 100479, 'yuanmen_sheji'], // 吕布·辕门射戟 = skill_init 200012
    ];
    for (const [id, heroId, skillId] of cases) {
      const h = ALL_HEROES.find((x) => x.id === id);
      expect(h, id).toBeDefined();
      expect(h?.mainSkillId, `${id} 主战法`).toBe(skillId);
      expect(PORTRAITS[id]?.heroId, `${id} heroId`).toBe(heroId);
    }
  });

  /**
   * 回归守卫：id 派生撞车时必须退化为完整官方 id，不能静默跳过。
   *
   * `100042` 曹操按 `h{官方id − 100000}` 派生会得 `h804`，撞上五星曹操（heroId 100804）
   * 而被导入脚本跳过，四星一直缺 1 条。现固定用 `h100042`。
   */
  it('四星曹操 100042 已入库且用完整官方 id 避撞', () => {
    const cao = ALL_HEROES.find((h) => h.id === 'h100042');
    expect(cao).toBeDefined();
    expect(cao?.name).toBe('曹操');
    expect(cao?.rarity).toBe('4星');
    expect(cao?.cost).toBe(2.5);
    expect(cao?.faction).toBe('汉');
    expect(cao?.mainSkillId).toBe('xiandao_qixing');
    expect(PORTRAITS['h100042']?.heroId).toBe(100042);
    // 撞车对象仍在，且是五星
    expect(ALL_HEROES.find((h) => h.id === 'h804')?.rarity).toBe('5星');
    expect(PORTRAITS['h804']?.heroId).toBe(100804);
  });

  /**
   * 2026-10-23 低星主战法打通（Task #4，用户口径「只打通数据层，配将池仍只出五星」）。
   *
   * 判据是**数据推导**的：一个战法只要被两个以上**不同武将**（SP/XP 变体算同一人）持有，
   * 它就不可能是任何人的专属主战法，必须留在战法背包里。
   *
   * 该判据来自一次真实回归：首版用手工白名单列了 7 个通用战法，漏掉 15 个低星共享战法
   * （坚守突击 / 凿穿 / 追击 / 反计 / 佯攻 / 陷阱 / 夹攻 / 飞虹 / 拒盾 / 退避 / 迫近 /
   *   远射 / 疑兵 / 顽抗 / 重伤），它们被 `isMainSkill` 误判后从 `LEARNABLE_SKILL_IDS` 消失，
   * 放进可学槽还会被 `web/advisor/gate.ts` 误报 `main_skill_in_slot`。
   */
  it('跨不同武将共享的战法一律不算专属主战法（否则会从战法背包消失）', () => {
    // 复现「战法 → 不同武将名」映射（SP/XP 前缀归一，与 heroes.ts 的 heroNameKey 同口径）
    const nameKey = (n: string) => n.replace(/^(?:SP|XP)/, '');
    const holders = new Map<string, Set<string>>();
    for (const h of ALL_HEROES) {
      if (!h.mainSkillId) continue;
      const set = holders.get(h.mainSkillId) ?? new Set<string>();
      set.add(nameKey(h.name));
      holders.set(h.mainSkillId, set);
    }

    // 回归守卫 1：通用战法永远不进 MAIN_SKILL_IDS
    expect([...GENERIC_SKILL_IDS].filter((id) => MAIN_SKILL_IDS.has(id))).toEqual([]);

    // 回归守卫 2：MAIN_SKILL_IDS 里不存在「被多个不同武将持有」的战法
    const wronglyExclusive = [...MAIN_SKILL_IDS].filter((id) => (holders.get(id)?.size ?? 0) > 1);
    expect(wronglyExclusive.map((id) => `${id} <- ${[...(holders.get(id) ?? [])].join('/')}`)).toEqual([]);

    // 回归守卫 3：SP / XP 变体与原武将共享主战法，仍算专属（反例，防止判据过宽）
    expect(GENERIC_SKILL_IDS.has('huangtian_dangli')).toBe(false); // 张角 / SP张角
    expect(MAIN_SKILL_IDS.has('huangtian_dangli')).toBe(true);

    // 回归守卫 4：低星共享战法必须仍在可学习池里（这 15 个正是首版漏掉的）
    const lowStarShared = [
      'jianshou_tuji', // 坚守突击：牛金 / 邓茂 / 黄盖
      'zaochuan', //     凿穿：曹昂 / 周仓
      'zhuiji', //       追击：张曼成 / 侯成
      'fanji', //        反计：郭胜 / 韩悝 / 宋典
      'yanggong', //     佯攻：夏恽 / 毕岚 / 段珪
      'xianjing', //     陷阱：赵忠 / 张恭
      'jiagong', //      夹攻：司马恂 / 司马敏
      'feihong', //      飞虹：李肃 / 魏续
      'judun', //        拒盾：张横 / 李堪
      'tuibi', //        退避：马玩 / 成宜
      'pojin', //        迫近：侯选 / 梁兴
      'yuanshe', //      远射：刘豹 / 楼班
      'yibing', //       疑兵：张让 / 高望
      'wankang', //      顽抗：阿会喃 / 董荼那
      'zhongshang', //   重伤：田续 / 贺齐
    ];
    expect(lowStarShared.filter((id) => isMainSkill(id))).toEqual([]);

    // 回归守卫 5：低星挂上的主战法必须真的存在于 SKILL_REGISTRY（否则引擎查不到）
    const lowStarWithSkill = ALL_HEROES.filter((h) => h.rarity !== '5星' && h.mainSkillId);
    const missing = lowStarWithSkill.filter((h) => !SKILL_REGISTRY[h.mainSkillId]);
    expect(missing.map((h) => `${h.id}/${h.mainSkillId}`)).toEqual([]);
    // 2026-10-23 回填 64 个（223 低星里 76 个能对上已实现战法，12 个命中通用战法被排除）
    // 2026-10-24 补四星曹操 100042（献刀七星）→ 65
    // 2026-10-24 低星主战法可行性验证：北疆白马/乱离中宫/斫方善辞 → 68
    // 2026-10-24 **撤销 58 条通用战法误填** → 10
    //   2026-10-23 那次回填用的是「手工白名单 + 数据推导」判据，把 **54 个通用战法借用**
    //   （迫近/顽抗/远射/近攻/疑兵/陷阱/佯攻/反计/夹攻/重伤/援军秘策/包扎/奋起…）
    //   误填进 mainSkillId → 它们被 MAIN_SKILL_IDS 排除 → **通用战法从战法背包消失**。
    //   2026-10-24 换成 dismantling 判据后重跑回填，这批误填才被清掉。
    //   现在低星挂主战法的只剩**真专属**的那些。
    // 2026-10-24 低星简单层第 1 批 6 例 + 第 2 批 7 例 → 17
    expect(lowStarWithSkill.length).toBe(17);
  });

  it('配将池仍只出五星（低星只入 SLOTTED，不进池）', () => {
    expect(HEROES.every((h) => h.rarity === '5星')).toBe(true);
    // 2026-10-24 五星主战法补全首批（SP甄洛·幽兰洛神）→ 166 → 167
    // 2026-10-24 五星主战法补全第二批（孙坚·遗志）→ 167 → 168
    // 2026-10-24 五星主战法补全第三/四/五批（妺喜·酩酊不休 / SP卢植·中郎尽瘁 /
    //   西施·绮阁飘香）→ 168 → 171（缺口 E 的 5 个五星主战法全部补完）
    expect(HEROES.length).toBe(171); // 与 tests/offline_pool.test.ts 同一口径
    expect(SLOTTED_HEROES.length).toBe(188); // 171 五星 + 17 低星（主战法已实现且专属）
  });

  /**
   * 2026-10-24：`dismantling` 判据落地（docs/数据待查清单-2026-10-24.md §三）。
   *
   * 判据换成**网易战法库的 `dismantling` 字段**（`web/data/skill_dismantling.json`，
   * 由 `scripts/build_skill_dismantling.mjs` 生成）：
   *   dismantling 非空 → 通用可学习战法；为空 → 武将专属主战法。
   *
   * 旧的数据推导判据（「被 ≥2 个不同武将持有 → 不是专属」）漏掉 175 条通用战法，
   * 其中 145 条「库里没人挂」完全无从推导；这些被误判成专属主战法后
   * **从战法背包消失**（`LEARNABLE_SKILL_IDS` 过滤掉），且放不进可学槽
   * （`web/advisor/gate.ts` 会误报 `main_skill_in_slot`）。
   */
  describe('dismantling 判据（通用 vs 专属）', () => {
    it('dismantling 为空的战法（且被武将挂为主战法）不得进 LEARNABLE_SKILL_IDS', () => {
      // 注意范围：只有**被武将挂为 mainSkillId** 的 exclusive 才该被排除。
      // 没被任何武将挂的 exclusive（如「并进」「兵贵神速」「定军山」等未投放战法）
      // 本来就不在 MAIN_SKILL_IDS 里 → 留在 LEARNABLE 是正常的。
      const used = new Set(ALL_HEROES.map((h) => h.mainSkillId).filter(Boolean) as string[]);
      const shouldExclude = skillDismantlingJson.exclusive.filter((id) => used.has(id));
      const leak = shouldExclude.filter((id) => LEARNABLE_SKILL_IDS.includes(id));
      expect(leak).toEqual([]);
      // 被挂着的 exclusive 必须全部落在 MAIN_SKILL_IDS 里
      expect(shouldExclude.filter((id) => !MAIN_SKILL_IDS.has(id))).toEqual([]);
    });

    it('dismantling 非空的战法必须全部在 GENERIC_SKILL_IDS 里', () => {
      const missing = skillDismantlingJson.generic.filter((id) => !GENERIC_SKILL_IDS.has(id));
      expect(missing).toEqual([]);
    });

    it('三类集合两两不相交，且总覆盖全部 SKILL_REGISTRY', () => {
      const g = new Set(skillDismantlingJson.generic);
      const e = new Set(skillDismantlingJson.exclusive);
      const u = new Set(skillDismantlingJson.unmapped);
      expect([...g].filter((id) => e.has(id))).toEqual([]);
      expect([...g].filter((id) => u.has(id))).toEqual([]);
      expect([...e].filter((id) => u.has(id))).toEqual([]);
      const all = new Set([...g, ...e, ...u]);
      const regIds = Object.keys(SKILL_REGISTRY);
      expect(regIds.filter((id) => !all.has(id))).toEqual([]);
    });

    it('旧数据推导判据不能回退（SHARED 必须都在 GENERIC 里）', () => {
      const nameKey = (n: string) => n.replace(/^(?:SP|XP)/, '');
      const holders = new Map<string, Set<string>>();
      for (const h of ALL_HEROES) {
        if (!h.mainSkillId) continue;
        const set = holders.get(h.mainSkillId) ?? new Set<string>();
        set.add(nameKey(h.name));
        holders.set(h.mainSkillId, set);
      }
      const shared = [...holders].filter(([, s]) => s.size > 1).map(([id]) => id);
      expect(shared.filter((id) => !GENERIC_SKILL_IDS.has(id))).toEqual([]);
    });

    /**
     * 这 30 条是「旧判据漏掉、dismantling 判据捞回来」的通用战法 ——
     * 全部挂在 3 星（28 个）/ 4 星（2 个）武将身上。
     * 它们之前从战法背包消失，是这次修正的核心价值。
     */
    it('低星借用的 30 条通用战法必须留在可学习池里', () => {
      const rescued = [
        'jijiu', 'yuanhu', 'guibi', 'tujin', 'hengsao', 'jianshou', 'guzhen',
        'tiebi', 'qixi', 'qianggong', 'gongqi_yaohai', 'duquan', 'huoozi',
        'kaolao', 'qishe', 'jihe', 'xiuzheng', 'juedao', 'luanzhen', 'youji',
        'luanji', 'wentao_wulue', 'jifeng_tuji', 'suzhan_jianshou', 'baozha',
        'fenqi', 'yuanjun_mice', 'jingong', 'jieduan', 'zhanbi_duanjin',
      ].filter((id) => SKILL_REGISTRY[id]);
      expect(rescued.filter((id) => isMainSkill(id))).toEqual([]);
      expect(rescued.filter((id) => !LEARNABLE_SKILL_IDS.includes(id))).toEqual([]);
    });

    it('专属主战法判定不被放宽（反向守卫）', () => {
      // 天下无双 / 伏波扬砂 / 裸衣鏖战 / 蛮王御众 / 献刀七星 / 黄天当立 —— 均为专属
      for (const id of [
        'tianxia_wushuang', 'fuboyangsha', 'luoyichanzhan',
        'manwangyuzhong', 'xiandao_qixing', 'huangtian_dangli',
      ]) {
        if (!SKILL_REGISTRY[id]) continue;
        expect(GENERIC_SKILL_IDS.has(id)).toBe(false);
        expect(MAIN_SKILL_IDS.has(id)).toBe(true);
      }
    });
  });

  it('八维与成长字段齐全、攻击距离合法', () => {
    for (const h of ALL_HEROES) {
      for (const k of [
        'baseAttack',
        'baseDefense',
        'baseStrategy',
        'baseSpeed',
        'growthAttack',
        'growthDefense',
        'growthStrategy',
        'growthSpeed',
      ] as const) {
        expect(typeof h[k], `${h.id}/${h.name}.${k}`).toBe('number');
        expect(Number.isFinite(h[k]), `${h.id}/${h.name}.${k}`).toBe(true);
        expect(h[k], `${h.id}/${h.name}.${k}`).toBeGreaterThanOrEqual(0);
      }
      expect(h.attackRange, `${h.id}/${h.name}.attackRange`).toBeGreaterThanOrEqual(1);
      expect(h.cost, `${h.id}/${h.name}.cost`).toBeGreaterThan(0);
    }
  });

  it('每条都有主战法名与描述（可回溯官方表）', () => {
    const blank = ALL_HEROES.filter((h) => !h.mainSkillName || !h.skillDesc);
    expect(blank.map((h) => `${h.id}/${h.name}`)).toEqual([]);
  });

  it('性别表覆盖四星三星全部（配将性别判定用）', () => {
    const missing = ALL_HEROES.filter((h) => h.rarity !== '5星' && !HERO_META[h.id]).map((h) => h.id);
    expect(missing).toEqual([]);
    expect(HERO_META['h840']).toBe('男');
  });
});
