/**
 * 干净块抽取回归（2026-12-13）
 * ---------------------------------------------------------------------------
 * 钉住今天新定的三条规则（都是「不写测试就会回退」的那种）：
 *
 * ① **站位解析扩到四种写法** —— 只认行首标位会漏掉大批规范攻略：
 *      行首 `大营：关羽` / 括号 `XP关羽（大营）：` / 行尾 `关羽 一骑当千（大营）`
 *      / 名后缀 `张机大营带这个印`
 *    站位对引擎影响重大（斩首制只看大营、目标距离按站位算），缺站位 = 落不了盘。
 *
 * ② **组合名安全闸** —— `颜良文丑`（双将连写）、`荀彧＆荀攸`（显式分隔）
 *    必须拦在最前面：任何"前缀截断"分支都可能把双将误配成单将，
 *    落盘后就是一支玩家组不出来的假队。
 *
 * ③ **自带战法要留痕** —— `李儒【逆反毒杀】+【焰焚箕轸】` 里「逆反毒杀」是
 *    李儒自带战法（不在 skills 注册表），不进 priority，但**不能静默丢弃**，
 *    否则看起来像数据丢失 → 记进 `builtin`。
 */
import { describe, it, expect } from 'vitest';
import { parseTeamBlocks } from '../scripts/lib/guideBlocks';
import { cleanSkillList, blockToTeam, extractCleanTeams } from '../scripts/lib/cleanBlocks';
import { resolveHero } from '../scripts/lib/heroResolve';

describe('站位解析 ① 四种写法', () => {
  it('行首标位：大营：关羽', () => {
    const b = parseTeamBlocks(
      ['大营：关羽 一骑当千+击势', '中军：张机 始计+浑水摸鱼', '前锋：曹操 一夫当关+反计之策'].join('\n'),
    );
    expect(b).toHaveLength(1);
    expect(b[0].slots.map((s) => s.pos)).toEqual(['大营', '中军', '前锋']);
  });

  it('括号标位：XP关羽（大营）：【谋定后动】 ← 官方/大神常见体例', () => {
    const b = parseTeamBlocks(
      [
        'XP关羽（大营）：【樊渊泅囚】+【谋定后动】',
        '荀彧（中军）：【驱虎吞狼】+【始计】',
        '曹操（前锋）：【魏武之世】+【一夫当关】',
      ].join('\n'),
    );
    expect(b).toHaveLength(1);
    expect(b[0].slots.map((s) => s.pos)).toEqual(['大营', '中军', '前锋']);
    expect(b[0].slots.map((s) => s.hero)).toEqual(['XP关羽', '荀彧', '曹操']);
    expect(b[0].slots[0].skills).toContain('谋定后动');
  });

  it('行尾标位：关羽 一骑当千（大营）', () => {
    const b = parseTeamBlocks(
      ['关羽 一骑当千（大营）', '张机 始计（中军）', '曹操 一夫当关（前锋）'].join('\n'),
    );
    expect(b).toHaveLength(1);
    expect(b[0].slots.map((s) => s.pos)).toEqual(['大营', '中军', '前锋']);
  });

  it('名后缀标位：张机大营带这个印', () => {
    const b = parseTeamBlocks(
      ['张机大营带这个印：【桃园】+【重整旗鼓】', '祝融中军：【三军之众】', '曹操前锋：【反间】'].join('\n'),
    );
    expect(b).toHaveLength(1);
    expect(b[0].slots.map((s) => s.pos)).toEqual(['大营', '中军', '前锋']);
    expect(b[0].slots.map((s) => s.hero)).toEqual(['张机', '祝融', '曹操']);
  });

  it('噪声行不该被误判成配置行（礼包码 / 礼包内容）', () => {
    const b = parseTeamBlocks(
      ['礼包码：ST666', '1礼包内容：木×3000+铁×3000', '2领取说明：安卓用户领取后'].join('\n'),
    );
    // 这三行不是配置行，切不出 3 格块
    expect(b.filter((x) => x.slots.length === 3)).toHaveLength(0);
  });
});

describe('组合名安全闸 ②', () => {
  it('双将连写「颜良文丑」→ unresolved（不能误配成单将）', () => {
    const r = resolveHero('颜良文丑');
    expect(r.heroId).toBeNull();
    expect(r.reason).toContain('组合名');
  });

  it('显式分隔「荀彧＆荀攸」「颜良＆文丑」→ unresolved', () => {
    expect(resolveHero('荀彧＆荀攸').heroId).toBeNull();
    expect(resolveHero('颜良＆文丑').heroId).toBeNull();
  });

  it('斜杠组合「关银屏/黄月英」「吕蒙/张机」→ unresolved', () => {
    expect(resolveHero('关银屏/黄月英').heroId).toBeNull();
    expect(resolveHero('吕蒙/张机').heroId).toBeNull();
  });

  it('单将不受影响（孙权 / 群貂蝉 仍能归一）', () => {
    expect(resolveHero('孙权').heroId).toBeTruthy();
    expect(resolveHero('群貂蝉').heroId).toBeTruthy();
  });
});

describe('装饰词剥离', () => {
  it('「武将十常侍主战法」→ 剥前后缀后归一', () => {
    const r = resolveHero('武将十常侍主战法');
    expect(r.heroId).toBeTruthy();
    expect(r.heroName).toContain('十常侍');
  });

  it('「孙权~」「赵云，主战法」→ 剥标点/说明词后归一', () => {
    expect(resolveHero('孙权~').heroId).toBeTruthy();
    expect(resolveHero('赵云，主战法').heroId).toBeTruthy();
  });

  it('同名双卡仍保持 unresolved（不硬猜）', () => {
    // 袁绍语料里有群/汉两张卡，频次不足以碾压 → 正确地不猜
    expect(resolveHero('袁绍').heroId).toBeNull();
  });
});

describe('战法清洗 ③ 自带战法留痕', () => {
  it('注册表外的自带战法进 builtin，不进 priority', () => {
    const r = cleanSkillList(['逆反毒杀', '焰焚箕轸', '水淹七军']);
    expect(r.priority).toEqual(['焰焚箕轸', '水淹七军']);
    expect(r.builtin).toContain('逆反毒杀');
  });

  it('「X(自带)」丢弃但记进 builtin', () => {
    const r = cleanSkillList(['缚父临危(自带)', '兵无常势', '奇正之势']);
    expect(r.priority).toEqual(['兵无常势', '奇正之势']);
    expect(r.builtin).toContain('缚父临危');
  });

  it('「X(替代)」→ alternatives，from 是被替代战法（不是它自己）', () => {
    const r = cleanSkillList(['击势', '一骑当千', '人中吕布(替代)', '万箭齐发(替代)']);
    expect(r.priority).toEqual(['击势', '一骑当千']);
    expect(r.alternatives[0].from).toBe('一骑当千');
    expect(r.alternatives[0].to).toContain('人中吕布');
    // from ≠ to —— 曾经写反过
    expect(r.alternatives[0].to).not.toContain(r.alternatives[0].from);
  });

  it('「X(另一格建议)」丢弃（属于另一格）', () => {
    const r = cleanSkillList(['神兵天降', '大赏三军', '浑水摸鱼(另一格建议)']);
    expect(r.priority).toEqual(['神兵天降', '大赏三军']);
  });
});

describe('硬闸', () => {
  const meta = { title: 'T', url: 'u', site: 's', articleId: 'a' };

  it('站位缺失 → 拒绝', () => {
    const b = parseTeamBlocks(['荀彧：始计+浑水', '张机：桃园', '曹操：一夫当关'].join('\n'));
    expect(b).toHaveLength(1);
    expect(blockToTeam(b[0], meta)).toBeNull();
  });

  it('三将互不相同 → 拒绝（同一将占两格）', () => {
    const b = parseTeamBlocks(
      ['大营：荀彧 始计+浑水摸鱼', '中军：荀彧 桃园结义+重整旗鼓', '前锋：曹操 一夫当关+反计之策'].join('\n'),
    );
    expect(b).toHaveLength(1);
    expect(blockToTeam(b[0], meta)).toBeNull();
  });

  it('队内战法不重复 → 拒绝（同一本被两格同时要求）', () => {
    const b = parseTeamBlocks(
      ['大营：荀彧 始计+浑水摸鱼', '中军：张机 始计+桃园结义', '前锋：曹操 一夫当关+反计之策'].join('\n'),
    );
    expect(b).toHaveLength(1);
    expect(blockToTeam(b[0], meta)).toBeNull();
  });

  it('三格齐全 + 站位齐全 → 通过', () => {
    const b = parseTeamBlocks(
      ['大营：甄洛 浑水摸鱼+深谋远虑', '中军：张机 桃园结义+重整旗鼓', '前锋：曹操 一夫当关+反计之策'].join('\n'),
    );
    expect(b).toHaveLength(1);
    const t = blockToTeam(b[0], meta);
    expect(t).not.toBeNull();
    expect(t!.slots.map((s) => s.pos)).toEqual(['大营', '中军', '前锋']);
    expect(t!.heroIds).toHaveLength(3);
  });

  it('同名双卡未消歧 → 拒绝（荀彧 h794汉 / h24魏，语料频次接近不猜）', () => {
    const b = parseTeamBlocks(
      ['大营：荀彧 始计+浑水摸鱼', '中军：张机 桃园结义+重整旗鼓', '前锋：曹操 一夫当关+反计之策'].join('\n'),
    );
    expect(b).toHaveLength(1);
    expect(blockToTeam(b[0], meta)).toBeNull();
  });
});

describe('extractCleanTeams 批量口径', () => {
  it('只收 status=ok 的文章，产出干净队并给出拒绝原因', () => {
    const arts = {
      a1: {
        status: 'ok',
        title: 'T1',
        url: 'u1',
        // ⚠️ extractCleanTeams 要求原文 ≥100 字（真实文章都远超，这里补足长度）
        text: [
          '本篇攻略介绍这套阵容的完整配置与战法思路。',
          '大营：甄洛 浑水摸鱼+深谋远虑',
          '中军：张机 桃园结义+重整旗鼓',
          '前锋：曹操 一夫当关+反计之策',
          '这套阵容在当前版本强度很高，推荐大家按照上面的配置进行组建。',
        ].join('\n'),
      },
      a2: { status: 'error', title: 'bad', url: 'u2', text: '' },
      a3: {
        status: 'ok',
        title: 'T3',
        url: 'u3',
        text: [
          '本篇攻略介绍这套阵容的完整配置与战法思路。',
          '甄洛：浑水摸鱼+深谋远虑',
          '张机：桃园结义+重整旗鼓',
          '曹操：一夫当关+反计之策',
          '这套阵容在当前版本强度很高，推荐大家按照上面的配置进行组建，注意加点与宝物搭配。',
          '另外这套阵容开荒也能用，后期转输出再换战法即可。',
        ].join('\n'), // 缺站位
      },
    };
    const r = extractCleanTeams(arts as any, 'test');
    expect(r.stats.articles).toBe(2);
    expect(r.stats.teams).toBe(1);
    expect(r.stats.rejected['站位缺失']).toBe(1);
  });
});
