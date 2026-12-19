/**
 * ⚠️ 自动生成，别手改 —— 改 `scripts/gen_lineups_auto.mts` 后重跑 `npm run teams:auto`
 *
 * 来源：《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》——该篇是**灵帝全赛季阵容册**，
 * 原文按「大营/中军/前锋」逐格列出，共 28 支通过库内校验（武将/可学战法/≤10C）。
 * 生成时间略，由脚本按原文重新扫描得出。
 */
import type { OfficialLineup } from './lineups';

export const AUTO_LINEUPS: OfficialLineup[] = [
  {
    id: 'auto_lingdi_01',
    name: '灵帝·李儒·何太后（灵帝阵容1）',
    source: '《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》（网易官网）',
    slots: [
      { name: '灵帝', heroIds: ['h101'], skills: [['lianzhan'], ['wenjiu_zhanjiang']] },
      { name: '李儒', heroIds: ['h604'], skills: [['yanfen_jizhen'], ['shuiyan_qijun']] },
      { name: '何太后', heroIds: ['h37'], skills: [['qingnang_miyao'], ['zhanbi_duanjin']] },
    ],
    notes: ['原文逐格：大营灵帝【连战】【温酒斩将】 / 中军李儒【焰焚箕轸】【水淹七军】 / 前锋何太后【青囊秘要】【战必断金】'],
  },
  {
    id: 'auto_lingdi_02',
    name: '灵帝·张春华·何太后（灵帝阵容2）',
    source: '《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》（网易官网）',
    slots: [
      { name: '灵帝', heroIds: ['h101'], skills: [['lianzhan'], ['wenjiu_zhanjiang']] },
      { name: '张春华', heroIds: ['h29'], skills: [['mizhen'], ['luolei']] },
      { name: '何太后', heroIds: ['h37'], skills: [['qingnang_miyao'], ['guibi']] },
    ],
    notes: ['原文逐格：大营灵帝【连战】【温酒斩将】 / 中军张春华【迷阵】【落雷】 / 前锋何太后【青囊秘要】【规避】'],
  },
  {
    id: 'auto_lingdi_03',
    name: '灵帝·孙权·吕蒙（灵帝阵容3）',
    source: '《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》（网易官网）',
    slots: [
      { name: '灵帝', heroIds: ['h101'], skills: [['lianzhan'], ['wenjiu_zhanjiang']] },
      { name: '孙权', heroIds: ['h30'], skills: [['shenbing_tianjiang'], ['dashang_sanjun']] },
      { name: '吕蒙', heroIds: ['h35'], skills: [['fanji_zhence'], ['jijiao_zhishi']] },
    ],
    notes: ['原文逐格：大营灵帝【连战】【温酒斩将】 / 中军孙权【神兵天降】【大赏三军】 / 前锋吕蒙【反计之策】【掎角之势】'],
  },
  {
    id: 'auto_lingdi_04',
    name: '灵帝·刘备·赵云（灵帝阵容4）',
    source: '《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》（网易官网）',
    slots: [
      { name: '灵帝', heroIds: ['h101'], skills: [['huoji'], ['wenjiu_zhanjiang']] },
      { name: '刘备', heroIds: ['h803'], skills: [['dashang_sanjun'], ['yaoshu']] },
      { name: '赵云', heroIds: ['h21'], skills: [['jianzu_budai'], ['bairen']] },
    ],
    notes: ['原文逐格：大营灵帝【火积】【温酒斩将】 / 中军刘备【大赏三军】【妖术】 / 前锋赵云【健卒不殆】【白刃】'],
  },
  {
    id: 'auto_lingdi_05',
    name: '灵帝·曹彰·曹仁（灵帝阵容5）',
    source: '《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》（网易官网）',
    slots: [
      { name: '灵帝', heroIds: ['h101'], skills: [['lianzhan'], ['huoji']] },
      { name: '曹彰', heroIds: ['h683'], skills: [['lianzhan'], ['wenjiu_zhanjiang']] },
      { name: '曹仁', heroIds: ['h585'], skills: [['qingnang_miyao'], ['fanji_zhence']] },
    ],
    notes: [
      '原文逐格：大营灵帝【连战】【火积】 / 中军曹彰【连战】【温酒斩将】 / 前锋曹仁【青囊秘要】【反计之策】',
      '⚠️ 2026-12-01 补抓核对：官网原文就是两格都写【连战】（S1 阵容分享第 5 队逐字），非抄错；'
      + '双拆解游戏内合法，用户拍板进 dedupe 豁免表（build_recipes DUP_SKILLS_OK）放行',
    ],
  },
  {
    id: 'auto_lingdi_06',
    name: '灵帝·李儒·甄洛（灵帝阵容6）',
    source: '《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》（网易官网）',
    slots: [
      { name: '灵帝', heroIds: ['h101'], skills: [['lianzhan'], ['wenjiu_zhanjiang']] },
      { name: '李儒', heroIds: ['h604'], skills: [['luolei'], ['yanfen_jizhen']] },
      { name: '甄洛', heroIds: ['h15'], skills: [['qingnang_miyao'], ['zhanbi_duanjin']] },
    ],
    notes: ['原文逐格：大营灵帝【连战】【温酒斩将】 / 中军李儒【落雷】【焰焚箕轸】 / 前锋甄洛【青囊秘要】【战必断金】'],
  },
  {
    id: 'auto_lingdi_07',
    name: '灵帝·刘备·周泰（灵帝阵容7）',
    source: '《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》（网易官网）',
    slots: [
      { name: '灵帝', heroIds: ['h101'], skills: [['lianzhan'], ['huoji']] },
      { name: '刘备', heroIds: ['h803'], skills: [['anfu_junxin'], ['biqi_fengmang']] },
      { name: '周泰', heroIds: ['h589'], skills: [['huima'], ['jijiao_zhishi']] },
    ],
    notes: ['原文逐格：大营灵帝【连战】【火积】 / 中军刘备【安抚军心】【避其锋芒】 / 前锋周泰【回马】【掎角之势】'],
  },
  {
    id: 'auto_lingdi_08',
    name: '灵帝·李儒·吕布（灵帝阵容8）',
    source: '《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》（网易官网）',
    slots: [
      { name: '灵帝', heroIds: ['h101'], skills: [['yangjing_xurui'], ['daoxing_xianzu']] },
      { name: '李儒', heroIds: ['h604'], skills: [['zhanbi_duanjin'], ['hunshui_moyu']] },
      { name: '吕布', heroIds: ['h10'], skills: [['shanbing_bugua'], ['huima']] },
    ],
    notes: ['原文逐格：大营灵帝【养精蓄锐】【道行险阻】 / 中军李儒【战必断金】【浑水摸鱼】 / 前锋吕布【擅兵不寡】【回马】'],
  },
  {
    id: 'auto_lingdi_09',
    name: '灵帝·张春华·董卓（灵帝阵容9）',
    source: '《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》（网易官网）',
    slots: [
      { name: '灵帝', heroIds: ['h101'], skills: [['qianggong_bingfa'], ['renzhonglvbu']] },
      { name: '张春华', heroIds: ['h29'], skills: [['jifeng_xunlei'], ['qiongzui_mengda']] },
      { name: '董卓', heroIds: ['h9'], skills: [['shanbing_bugua'], ['baizhan_jingbing']] },
    ],
    notes: ['原文逐格：大营灵帝【强攻兵法】【人中吕布】 / 中军张春华【疾风迅雷】【穷追猛打】 / 前锋董卓【擅兵不寡】【百战精兵】'],
  },
  {
    id: 'auto_lingdi_10',
    name: '灵帝·吕蒙·陆逊（灵帝阵容10）',
    source: '《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》（网易官网）',
    slots: [
      { name: '灵帝', heroIds: ['h101'], skills: [['qianggong_bingfa'], ['huoji']] },
      { name: '吕蒙', heroIds: ['h35'], skills: [['fanji_zhence'], ['jijiao_zhishi']] },
      { name: '陆逊', heroIds: ['h478'], skills: [['hunshui_moyu'], ['shiji']] },
    ],
    notes: ['原文逐格：大营灵帝【强攻兵法】【火积】 / 中军吕蒙【反计之策】【掎角之势】 / 前锋陆逊【浑水摸鱼】【始计】'],
  },
  {
    id: 'auto_lingdi_11',
    name: '灵帝·庞统·赵云（灵帝阵容11）',
    source: '《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》（网易官网）',
    slots: [
      { name: '灵帝', heroIds: ['h101'], skills: [['qianggong_bingfa'], ['huoji']] },
      { name: '庞统', heroIds: ['h477'], skills: [['yuanjun_mice'], ['anfu_junxin']] },
      { name: '赵云', heroIds: ['h21'], skills: [['bubu_weiyin'], ['fangyuan']] },
    ],
    notes: ['原文逐格：大营灵帝【强攻兵法】【火积】 / 中军庞统【援军秘策】【安抚军心】 / 前锋赵云【步步为营】【方圆】'],
  },
  {
    id: 'auto_lingdi_12',
    name: '灵帝·甄洛·贾诩（灵帝阵容12）',
    source: '《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》（网易官网）',
    slots: [
      { name: '灵帝', heroIds: ['h101'], skills: [['daoxing_xianzu'], ['chuge_siqi']] },
      { name: '甄洛', heroIds: ['h15'], skills: [['biqi_fengmang'], ['fanji_zhence']] },
      { name: '贾诩', heroIds: ['h618'], skills: [['shiji'], ['weiya_kunjun']] },
    ],
    notes: ['原文逐格：大营灵帝【道行险阻】【楚歌四起】 / 中军甄洛【避其锋芒】【反计之策】 / 前锋贾诩【始计】【危崖困军】'],
  },
  {
    id: 'auto_lingdi_13',
    name: '灵帝·庞统·姜维（灵帝阵容13）',
    source: '《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》（网易官网）',
    slots: [
      { name: '灵帝', heroIds: ['h101'], skills: [['zhongmou_buxie'], ['daoxing_xianzu']] },
      { name: '庞统', heroIds: ['h477'], skills: [['yaoshu'], ['chongzheng_qigu']] },
      { name: '姜维', heroIds: ['h74'], skills: [['shanbing_bugua'], ['zhanbi_duanjin']] },
    ],
    notes: ['原文逐格：大营灵帝【众谋不懈】【道行险阻】 / 中军庞统【妖术】【重整旗鼓】 / 前锋姜维【擅兵不寡】【战必断金】'],
  },
  {
    id: 'auto_lingdi_14',
    name: '灵帝·刘备·郝昭（灵帝阵容14）',
    source: '《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》（网易官网）',
    slots: [
      { name: '灵帝', heroIds: ['h101'], skills: [['lianzhan'], ['wenjiu_zhanjiang']] },
      { name: '刘备', heroIds: ['h803'], skills: [['bairen'], ['taoyuanjieyi']] },
      { name: '郝昭', heroIds: ['h475'], skills: [['quanjun_tuji'], ['yaoshu']] },
    ],
    notes: ['原文逐格：大营灵帝【连战】【温酒斩将】 / 中军刘备【白刃】【桃园结义】 / 前锋郝昭【全军突击】【妖术】'],
  },
  {
    id: 'auto_lingdi_15',
    name: '灵帝·吕蒙·诸葛亮（灵帝阵容15）',
    source: '《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》（网易官网）',
    slots: [
      { name: '灵帝', heroIds: ['h101'], skills: [['lianzhan'], ['wenjiu_zhanjiang']] },
      { name: '吕蒙', heroIds: ['h35'], skills: [['heneishize'], ['jueshui_edi']] },
      { name: '诸葛亮', heroIds: ['h496'], skills: [['shenbing_tianjiang'], ['dashang_sanjun']] },
    ],
    notes: ['原文逐格：大营灵帝【连战】【温酒斩将】 / 中军吕蒙【河内世泽】【绝水遏敌】 / 前锋诸葛亮【神兵天降】【大赏三军】'],
  },
  {
    id: 'auto_lingdi_16',
    name: '灵帝·吕蒙·诸葛亮（灵帝阵容16）',
    source: '《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》（网易官网）',
    slots: [
      { name: '灵帝', heroIds: ['h101'], skills: [['daoxing_xianzu'], ['jianruo_gongmei']] },
      { name: '吕蒙', heroIds: ['h35'], skills: [['jijiao_zhishi'], ['jueshui_edi']] },
      { name: '诸葛亮', heroIds: ['h496'], skills: [['shenbing_tianjiang'], ['dashang_sanjun']] },
    ],
    notes: ['原文逐格：大营灵帝【道行险阻】【兼弱攻昧】 / 中军吕蒙【掎角之势】【绝水遏敌】 / 前锋诸葛亮【神兵天降】【大赏三军】'],
  },
  {
    id: 'auto_lingdi_17',
    name: '灵帝·貂蝉·何太后（灵帝阵容17）',
    source: '《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》（网易官网）',
    slots: [
      { name: '灵帝', heroIds: ['h101'], skills: [['lianzhan'], ['wenjiu_zhanjiang']] },
      { name: '貂蝉', heroIds: ['h337'], skills: [['luolei'], ['yanfen_jizhen']] },
      { name: '何太后', heroIds: ['h37'], skills: [['fanji_zhence'], ['qingnang_miyao']] },
    ],
    notes: ['原文逐格：大营灵帝【连战】【温酒斩将】 / 中军貂蝉【落雷】【焰焚箕轸】 / 前锋何太后【反计之策】【青囊秘要】'],
  },
  {
    id: 'auto_lingdi_18',
    name: '灵帝·周瑜·吕蒙（灵帝阵容18）',
    source: '《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》（网易官网）',
    slots: [
      { name: '灵帝', heroIds: ['h101'], skills: [['jianruo_gongmei'], ['renzhonglvbu']] },
      { name: '周瑜', heroIds: ['h31'], skills: [['dashang_sanjun'], ['yaoshu']] },
      { name: '吕蒙', heroIds: ['h35'], skills: [['daoxing_xianzu'], ['fanji_zhence']] },
    ],
    notes: ['原文逐格：大营灵帝【兼弱攻昧】【人中吕布】 / 中军周瑜【大赏三军】【妖术】 / 前锋吕蒙【道行险阻】【反计之策】'],
  },
  {
    id: 'auto_lingdi_19',
    name: '灵帝·貂蝉·颜良＆文丑（灵帝阵容19）',
    source: '《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》（网易官网）',
    slots: [
      { name: '灵帝', heroIds: ['h101'], skills: [['qianggong_bingfa'], ['jianruo_gongmei']] },
      { name: '貂蝉', heroIds: ['h337'], skills: [['biqi_fengmang'], ['dingzujiangdong']] },
      { name: '颜良＆文丑', heroIds: ['h495'], skills: [['huima'], ['shanbing_bugua']] },
    ],
    notes: ['原文逐格：大营灵帝【强攻兵法】【兼弱攻昧】 / 中军貂蝉【避其锋芒】【鼎足江东】 / 前锋颜良＆文丑【回马】【擅兵不寡】'],
  },
  {
    id: 'auto_lingdi_20',
    name: '灵帝·甄洛·骊姬（灵帝阵容20）',
    source: '《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》（网易官网）',
    slots: [
      { name: '灵帝', heroIds: ['h101'], skills: [['qianggong_bingfa'], ['famou']] },
      { name: '甄洛', heroIds: ['h15'], skills: [['panzhen_shanshou'], ['qiongzui_mengda']] },
      { name: '骊姬', heroIds: ['h377'], skills: [['qingnang_miyao'], ['huima']] },
    ],
    notes: ['原文逐格：大营灵帝【强攻兵法】【伐谋】 / 中军甄洛【磐阵善守】【穷追猛打】 / 前锋骊姬【青囊秘要】【回马】'],
  },
  {
    id: 'auto_lingdi_21',
    name: '灵帝·吕蒙·张机（灵帝阵容21）',
    source: '《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》（网易官网）',
    slots: [
      { name: '灵帝', heroIds: ['h101'], skills: [['huoji'], ['yanfen_jizhen']] },
      { name: '吕蒙', heroIds: ['h35'], skills: [['fanji_zhence'], ['jueshui_edi']] },
      { name: '张机', heroIds: ['h526'], skills: [['shenbing_tianjiang'], ['dashang_sanjun']] },
    ],
    notes: ['原文逐格：大营灵帝【火积】【焰焚箕轸】 / 中军吕蒙【反计之策】【绝水遏敌】 / 前锋张机【神兵天降】【大赏三军】'],
  },
  {
    id: 'auto_lingdi_22',
    name: '灵帝·朱儁·张机（灵帝阵容22）',
    source: '《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》（网易官网）',
    slots: [
      { name: '灵帝', heroIds: ['h101'], skills: [['daoxing_xianzu'], ['jianruo_gongmei']] },
      { name: '朱儁', heroIds: ['h553'], skills: [['dashang_sanjun'], ['sanjun_zhizhong']] },
      { name: '张机', heroIds: ['h526'], skills: [['libing_mousheng'], ['jianzu_budai']] },
    ],
    notes: ['原文逐格：大营灵帝【道行险阻】【兼弱攻昧】 / 中军朱儁【大赏三军】【三军之众】 / 前锋张机【利兵谋胜】【健卒不殆】'],
  },
  {
    id: 'auto_lingdi_23',
    name: '灵帝·诸葛亮·张机（灵帝阵容23）',
    source: '《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》（网易官网）',
    slots: [
      { name: '灵帝', heroIds: ['h101'], skills: [['fengsheng_heli'], ['jijiao_zhishi']] },
      { name: '诸葛亮', heroIds: ['h496'], skills: [['libing_mousheng'], ['heneishize']] },
      { name: '张机', heroIds: ['h526'], skills: [['jianzu_budai'], ['jueshui_edi']] },
    ],
    notes: ['原文逐格：大营灵帝【风声鹤唳】【掎角之势】 / 中军诸葛亮【利兵谋胜】【河内世泽】 / 前锋张机【健卒不殆】【绝水遏敌】'],
  },
  {
    id: 'auto_lingdi_24',
    name: '灵帝·周瑜·吕蒙（灵帝阵容24）',
    source: '《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》（网易官网）',
    slots: [
      { name: '灵帝', heroIds: ['h101'], skills: [['wenjiu_zhanjiang'], ['lianzhan']] },
      { name: '周瑜', heroIds: ['h31'], skills: [['dashang_sanjun'], ['hunshui_moyu']] },
      { name: '吕蒙', heroIds: ['h35'], skills: [['jijiao_zhishi'], ['fanji_zhence']] },
    ],
    notes: ['原文逐格：大营灵帝【温酒斩将】【连战】 / 中军周瑜【大赏三军】【浑水摸鱼】 / 前锋吕蒙【掎角之势】【反计之策】'],
  },
  {
    id: 'auto_lingdi_25',
    name: '灵帝·张机·朱儁（灵帝阵容25）',
    source: '《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》（网易官网）',
    slots: [
      { name: '灵帝', heroIds: ['h101'], skills: [['daoxing_xianzu'], ['jianruo_gongmei']] },
      { name: '张机', heroIds: ['h526'], skills: [['dashang_sanjun'], ['shenbing_tianjiang']] },
      { name: '朱儁', heroIds: ['h553'], skills: [['fanji_zhence'], ['jijiao_zhishi']] },
    ],
    notes: ['原文逐格：大营灵帝【道行险阻】【兼弱攻昧】 / 中军张机【大赏三军】【神兵天降】 / 前锋朱儁【反计之策】【掎角之势】'],
  },
  {
    id: 'auto_lingdi_26',
    name: '灵帝·贾诩·郭嘉（灵帝阵容26）',
    source: '《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》（网易官网）',
    slots: [
      { name: '灵帝', heroIds: ['h101'], skills: [['fengsheng_heli'], ['shimian_maifu']] },
      { name: '贾诩', heroIds: ['h618'], skills: [['yanfen_jizhen'], ['chongzheng_qigu']] },
      { name: '郭嘉', heroIds: ['h476'], skills: [['shiji'], ['libing_mousheng']] },
    ],
    notes: ['原文逐格：大营灵帝【风声鹤唳】【十面埋伏】 / 中军贾诩【焰焚箕轸】【重整旗鼓】 / 前锋郭嘉【始计】【利兵谋胜】'],
  },
  {
    id: 'auto_lingdi_27',
    name: '灵帝·张机·孙策（灵帝阵容27）',
    source: '《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》（网易官网）',
    slots: [
      { name: '灵帝', heroIds: ['h101'], skills: [['jijiao_zhishi'], ['qianggong_bingfa']] },
      { name: '张机', heroIds: ['h526'], skills: [['hunshui_moyu'], ['fanji_zhence']] },
      { name: '孙策', heroIds: ['h450'], skills: [['bubu_weiyin'], ['yuzhan_yuyong']] },
    ],
    notes: ['原文逐格：大营灵帝【掎角之势】【强攻兵法】 / 中军张机【浑水摸鱼】【反计之策】 / 前锋孙策【步步为营】【愈战愈勇】'],
  },
  {
    id: 'auto_lingdi_28',
    name: '灵帝·甄洛·张宁（灵帝阵容28）',
    source: '《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》（网易官网）',
    slots: [
      { name: '灵帝', heroIds: ['h101'], skills: [['huoji'], ['lianzhan']] },
      { name: '甄洛', heroIds: ['h15'], skills: [['zhanbi_duanjin'], ['yaoshu']] },
      { name: '张宁', heroIds: ['h474'], skills: [['heliu'], ['weiya_kunjun']] },
    ],
    notes: ['原文逐格：大营灵帝【火积】【连战】 / 中军甄洛【战必断金】【妖术】 / 前锋张宁【合流】【危崖困军】'],
  },
];
