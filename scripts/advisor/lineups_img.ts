/**
 * ⚠️ 自动生成，别手改 —— `npx tsx scripts/gen_img_lineups.mts`
 *
 * 来源：`_scan/teams_img.json`，即**按攻略配图读出来的队伍**
 * （游戏内「部队阵容」弹窗：三将 + 三个战法 + 宝物/词条 + 两个特性）。
 * 弹窗里没有兵种，所以这些队伍只有 traits / treasure，没有 troop。
 */
import type { OfficialLineup } from './lineups';

export const IMG_LINEUPS: OfficialLineup[] = [
  {
    id: 'img_6a1d4b15_01',
    name: '太史慈·卫瓘·吕蒙法刀',
    source: '《2026上半年版本答案！50支强势队伍全收录》',
    slots: [
      { name: '太史慈', heroIds: ['h90'], skills: [['xiansheng_duoren'], ['chengsheng_zhuiji']], traits: ['疾行', '扰后'], treasure: { name: '元戎' } },
      { name: '卫瓘', heroIds: ['h707'], skills: [['jixian_yuanjin'], ['xingbing_zhiji']], traits: ['利刃', '守备'], treasure: { name: '大柯斧' } },
      { name: '吕蒙', heroIds: ['h35'], skills: [['shenbing_tianjiang'], ['dashang_sanjun']], traits: ['地利', '齐射'], treasure: { name: '大将', affix: '强韧' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a1d4b159008b014f1060fe8',
    ],
  },
  {
    id: 'img_6a1d4b15_04',
    name: '吕蒙·卫瓘·黄盖法刀',
    source: '《2026上半年版本答案！50支强势队伍全收录》',
    slots: [
      { name: '吕蒙', heroIds: ['h35'], skills: [['shenbing_tianjiang'], ['dashang_sanjun']], traits: ['地利', '齐射'], treasure: { name: '承影', affix: '天资' } },
      { name: '卫瓘', heroIds: ['h707'], skills: [['famou'], ['panzhen_shanshou']], traits: ['利刃', '勇毅'], treasure: { name: '徐氏匕首' } },
      { name: '黄盖', heroIds: ['h783'], skills: [['xianqu_tuji'], ['shiwu_xudong']], traits: ['齐射', '直射'], treasure: { name: '元戎', affix: '选锋' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a1d4b159008b014f1060fe8',
    ],
  },
  {
    id: 'img_6a1d4b15_05',
    name: '刘徽·吕蒙·黄盖法刀（百战版）',
    source: '《2026上半年版本答案！50支强势队伍全收录》',
    slots: [
      { name: '刘徽', heroIds: ['h814'], skills: [['baizhan_jingbing'], ['shenbing_tianjiang']], traits: ['地利', '迂回'], treasure: { name: '徐氏匕首', affix: '天资' } },
      { name: '吕蒙', heroIds: ['h35'], skills: [['daoxing_xianzu'], ['fanji_zhence']], traits: ['齐射', '地利'], treasure: { name: '承影', affix: '天资' } },
      { name: '黄盖', heroIds: ['h783'], skills: [['xianqu_tuji'], ['shiwu_xudong']], traits: ['齐射', '直射'], treasure: { name: '元戎', affix: '选锋' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a1d4b159008b014f1060fe8',
    ],
  },
  {
    id: 'img_6a1d4b15_07',
    name: '王异·卫瓘·张辽法刀',
    source: '《2026上半年版本答案！50支强势队伍全收录》',
    slots: [
      { name: '王异', heroIds: ['h28'], skills: [['zhongmou_buxie'], ['wenfa']], traits: ['齐射'], treasure: { name: '元戎' } },
      { name: '卫瓘', heroIds: ['h707'], skills: [['dashang_sanjun'], ['shenbing_tianjiang']], traits: ['勇毅'], treasure: { name: '桑木弓' } },
      { name: '张辽', heroIds: ['h27'], skills: [['fanji_zhence'], ['jixian_yuanjin']], traits: ['疾行', '出奇'], treasure: { name: '大将' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a1d4b159008b014f1060fe8',
    ],
  },
  {
    id: 'img_6a1d4b15_08',
    name: '荀彧·刘徽·吕蒙法刀',
    source: '《2026上半年版本答案！50支强势队伍全收录》',
    slots: [
      { name: '荀彧', heroIds: ['h794'], skills: [['zhongmou_buxie'], ['sanshu_qimou']], traits: ['扰后', '疾行'], treasure: { name: '游飘' } },
      { name: '刘徽', heroIds: ['h814'], skills: [['shenbing_tianjiang'], ['jishui_zhiji']], traits: ['迂回', '地利'], treasure: { name: '别鸣' } },
      { name: '吕蒙', heroIds: ['h35'], skills: [['fanji_zhence'], ['jijiao_zhishi']], traits: ['齐射', '地利'], treasure: { name: '承影' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a1d4b159008b014f1060fe8',
    ],
  },
  {
    id: 'img_6a1d4b15_11',
    name: '曹彰·荀彧·田丰魏骑',
    source: '《2026上半年版本答案！50支强势队伍全收录》',
    slots: [
      { name: '曹彰', heroIds: ['h683'], skills: [['sishuiguan'], ['lingwu_kongxuan']], traits: ['疾行', '扰后'], treasure: { name: '彤素', affix: '英勇' } },
      { name: '荀彧', heroIds: ['h794'], skills: [['dashang_sanjun'], ['shenbing_tianjiang']], traits: ['扰后', '疾行'], treasure: { name: '承影', affix: '天资' } },
      { name: '田丰', heroIds: ['h692'], skills: [['zhanbi_duanjin'], ['panzhen_shanshou']], traits: ['疾行', '出奇'], treasure: { name: '百炼钢刀' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a1d4b159008b014f1060fe8',
    ],
  },
  {
    id: 'img_6a1d4b15_12',
    name: '王异·吕蒙·曹操法刀（久战版）',
    source: '《2026上半年版本答案！50支强势队伍全收录》',
    slots: [
      { name: '王异', heroIds: ['h28'], skills: [['xianqu_tuji'], ['wenfa']], traits: ['齐射', '散射'], treasure: { name: '元戎', affix: '选锋' } },
      { name: '吕蒙', heroIds: ['h35'], skills: [['shenbing_tianjiang'], ['jiuzhan_shumou']], traits: ['地利', '散射'], treasure: { name: '乌号' } },
      { name: '曹操', heroIds: ['h23'], skills: [['yifudangguan'], ['fanji_zhence']], traits: ['出奇', '难测'], treasure: { name: '大将' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a1d4b159008b014f1060fe8',
    ],
  },
  {
    id: 'img_6a1d4b15_14',
    name: '曹彰·田丰·曹操魏骑',
    source: '《2026上半年版本答案！50支强势队伍全收录》',
    slots: [
      { name: '曹彰', heroIds: ['h683'], skills: [['sishuiguan'], ['lingwu_kongxuan']], points: '全攻', troop: '轻骑兵', traits: ['疾行', '扰后'], treasure: { name: '彤素', affix: '英勇' } },
      { name: '田丰', heroIds: ['h692'], skills: [['dashang_sanjun'], ['shenbing_tianjiang']], points: '全谋', troop: '轻骑兵', traits: ['疾行', '难测'], treasure: { name: '别鸣' } },
      { name: '曹操', heroIds: ['h23'], skills: [['yifudangguan'], ['fanji_zhence']], points: '全谋', troop: '重骑兵', traits: ['出奇', '难测'], treasure: { name: '大将' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '加点/兵种按《曹彰热门强力队伍推荐（内含队伍解读）》正文（田丰版）补录，2026-12',
      '原文：https://ds.163.com/article/6a1d4b159008b014f1060fe8',
    ],
  },
  {
    id: 'img_6a3fd3a0_02',
    name: '荀彧·司马懿·朱儁法刀',
    source: '《26年6月底：最强的七大法刀排行榜》',
    slots: [
      { name: '荀彧', heroIds: ['h794'], skills: [['zhongmou_buxie'], ['heneishize']], traits: ['疾行', '扰后'], treasure: { name: '承影' } },
      { name: '司马懿', heroIds: ['h807'], skills: [['shenbing_tianjiang'], ['jiuzhan_shumou']], traits: ['守备', '勇毅'], treasure: { name: '徐氏匕首' } },
      { name: '朱儁', heroIds: ['h553'], skills: [['panzhen_shanshou'], ['zhanbi_duanjin']], traits: ['地利', '散射'], treasure: { name: '大将' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a3fd3a0277cee393a5347e8',
    ],
  },
  {
    id: 'img_6a3fd3a0_04',
    name: '荀彧·司马懿·诸葛恪法刀',
    source: '《26年6月底：最强的七大法刀排行榜》',
    slots: [
      { name: '荀彧', heroIds: ['h794'], skills: [['zhongmou_buxie'], ['heneishize']], traits: ['疾行', '扰后'], treasure: { name: '承影' } },
      { name: '司马懿', heroIds: ['h807'], skills: [['shenbing_tianjiang'], ['jiuzhan_shumou']], traits: ['守备', '勇毅'], treasure: { name: '徐氏匕首' } },
      { name: '诸葛恪', heroIds: ['h522'], skills: [['zhanbi_duanjin'], ['xingbing_zhiji']], traits: ['地利', '散射'], treasure: { name: '承影' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a3fd3a0277cee393a5347e8',
    ],
  },
  {
    id: 'img_69469596_10',
    name: '马超·张辽·曹操菜刀',
    source: '《主城五队体系解析推荐！平民玩家该怎么出？》',
    slots: [
      { name: '马超', heroIds: ['h13'], skills: [['chengsheng_zhuiji'], ['jiji_qihou']], traits: ['疾行', '扰后'], treasure: { name: '钜黍', affix: '骁锐' } },
      { name: '张辽', heroIds: ['h27'], skills: [['gongqi_bubei'], ['hunshui_moyu']], traits: ['疾行', '难测'], treasure: { name: '博浪', affix: '灵动' } },
      { name: '曹操', heroIds: ['h23'], skills: [['danqijiuzhu'], ['sata_ruxing']], traits: ['疾行', '出奇'], treasure: { name: '大将', affix: '灵动' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/694695968cd97376bd860d8b',
    ],
  },
  {
    id: 'img_69469596_11',
    name: '凌统·张辽·曹操菜刀',
    source: '《主城五队体系解析推荐！平民玩家该怎么出？》',
    slots: [
      { name: '凌统', heroIds: ['h616'], skills: [['chengsheng_zhuiji'], ['jiji_qihou']], traits: ['齐射', '射马'], treasure: { name: '屈卢', affix: '骁锐' } },
      { name: '张辽', heroIds: ['h27'], skills: [['hunshui_moyu'], ['gongqi_bubei']], traits: ['疾行', '难测'], treasure: { name: '别鸣', affix: '灵动' } },
      { name: '曹操', heroIds: ['h23'], skills: [['danqijiuzhu'], ['changbing_fangzhen']], traits: ['疾行', '难测'], treasure: { name: '大将', affix: '灵动' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/694695968cd97376bd860d8b',
    ],
  },
  {
    id: 'img_69469596_07',
    name: '荀彧·程昱·郭嘉魏智（风声鹤唳版）',
    source: '《主城五队体系解析推荐！平民玩家该怎么出？》',
    slots: [
      { name: '荀彧', heroIds: ['h794'], skills: [['fengsheng_heli'], ['zhongmou_buxie']], traits: ['扰后', '挫锐'], treasure: { name: '游飘' } },
      { name: '程昱', heroIds: ['h787'], skills: [['panzhen_shanshou'], ['heneishize']], traits: ['地利', '迂回'], treasure: { name: '游飘' } },
      { name: '郭嘉', heroIds: ['h476'], skills: [['zhanbi_duanjin'], ['dangyangqiao']], traits: ['疾行', '出奇'], treasure: { name: '游飘' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/694695968cd97376bd860d8b',
    ],
  },
  {
    id: 'img_6914e8df_02',
    name: '黄盖·司马懿·曹操后手刀',
    source: '《xp司马懿后手刀》',
    slots: [
      { name: '黄盖', heroIds: ['h783'], skills: [['xianqu_tuji'], ['shiwu_xudong']], traits: ['勇毅', '文韬'], treasure: { name: '元戎', affix: '天资' } },
      { name: '司马懿', heroIds: ['h807'], skills: [['fanji_zhence'], ['jiuzhan_shumou']], traits: ['守备', '勇毅'], treasure: { name: '别鸣', affix: '灵动' } },
      { name: '曹操', heroIds: ['h23'], skills: [['yifudangguan'], ['kongcheng']], traits: ['难测', '出奇'], treasure: { name: '别鸣', affix: '灵动' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6914e8dfe36fb9669dd19e0b',
    ],
  },
  {
    id: 'img_69ba8daa_01',
    name: '荀彧·程昱·郭嘉魏智（狼烟版）',
    source: '《狼烟魏智分享》',
    slots: [
      { name: '荀彧', heroIds: ['h794'], skills: [['zhongmou_buxie'], ['sanshu_qimou']], points: '全谋', troop: '轻骑兵', traits: ['扰后', '疾行'], chenshou: '出师持重', treasure: { name: '白羽扇', affix: '筹算' } },
      { name: '程昱', heroIds: ['h787'], skills: [['panzhen_shanshou'], ['heneishize']], points: '全谋', troop: '死士', traits: ['迂回', '地利'], chenshou: '出师持重', treasure: { name: '承影', affix: '颖悟' } },
      { name: '郭嘉', heroIds: ['h476'], skills: [['zhanbi_duanjin'], ['langyan']], points: '全速', troop: '轻骑兵', traits: ['出奇', '疾行'], chenshou: '精进速', treasure: { name: '游飘', affix: '灵动' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '加点/兵种/陈寿按《狼烟程昱魏智，当阳桥完美下替！》正文补录，2026-12',
      '原文：https://ds.163.com/article/69ba8daa1516e64182d49397',
    ],
  },
  {
    id: 'img_693b0cee_00',
    name: '荀彧·程昱·郭嘉魏智（令无空悬版）',
    source: '《绝对增伤-久战熟谋-令无空悬程昱魏之智》',
    slots: [
      { name: '荀彧', heroIds: ['h794'], skills: [['lingwu_kongxuan'], ['huoshaolianying']], traits: ['扰后', '疾行'], treasure: { name: '游飘', affix: '筹算' } },
      { name: '程昱', heroIds: ['h787'], skills: [['jiuzhan_shumou'], ['zhanbi_duanjin']], traits: ['迂回', '地利'], treasure: { name: '博浪', affix: '坚忍' } },
      { name: '郭嘉', heroIds: ['h476'], skills: [['panzhen_shanshou'], ['dangyangqiao']], traits: ['出奇', '疾行'], treasure: { name: '别鸣', affix: '机敏' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/693b0cee2867b86da7817de0',
    ],
  },
  {
    id: 'img_6a132dda_05',
    name: '吕蒙·卫瓘·黄盖法刀（益刀）',
    source: '《法刀队的岁月变迁》',
    slots: [
      { name: '吕蒙', heroIds: ['h35'], skills: [['dashang_sanjun'], ['shenbing_tianjiang']], traits: ['地利', '散射'], treasure: { name: '承影' } },
      { name: '卫瓘', heroIds: ['h707'], skills: [['fanji_zhence'], ['jueshui_edi']], traits: ['守备', '勇毅'], treasure: { name: '别鸣' } },
      { name: '黄盖', heroIds: ['h783'], skills: [['xianqu_tuji'], ['shiwu_xudong']], traits: ['齐射', '直射'], treasure: { name: '元戎' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a132dda4581b403a85c30fa',
    ],
  },
  {
    id: 'img_6a132dda_06',
    name: '太史慈·卫瓘·吕蒙法刀（太刀）',
    source: '《法刀队的岁月变迁》',
    slots: [
      { name: 'SP太史慈', heroIds: ['h102003'], skills: [['xianqu_tuji'], ['xiaoxiong']], traits: ['齐射', '地利'], treasure: { name: '元戎' } },
      { name: '卫瓘', heroIds: ['h707'], skills: [['jixian_yuanjin'], ['fanji_zhence']], traits: ['守备', '勇毅'], treasure: { name: '仁风', affix: '灵动' } },
      { name: '吕蒙', heroIds: ['h35'], skills: [['shenbing_tianjiang'], ['dashang_sanjun']], traits: ['地利', '齐射'], treasure: { name: '游飘', affix: '天资' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a132dda4581b403a85c30fa',
    ],
  },
  {
    id: 'img_6a132dda_07',
    name: '祝融夫人·华雄·曹操（斩龙刀）',
    source: '《法刀队的岁月变迁》',
    slots: [
      { name: 'SP祝融夫人', heroIds: ['h102016'], skills: [['xianqu_tuji'], ['sanjun_qichu']], traits: ['勇毅', '利刃'], treasure: { name: '真刚', affix: '骁锐' } },
      { name: '华雄', heroIds: ['h647'], skills: [['henge'], ['fanji_zhence']], traits: ['扰后', '疾行'], treasure: { name: '真刚' } },
      { name: '曹操', heroIds: ['h23'], skills: [['shenbing_tianjiang'], ['dashang_sanjun']], traits: ['难测'], treasure: { name: '大将', affix: '灵动' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a132dda4581b403a85c30fa',
    ],
  },
  {
    id: 'img_6a132dda_09',
    name: '袁绍·吕蒙·田丰法刀',
    source: '《法刀队的岁月变迁》',
    slots: [
      { name: '袁绍', heroIds: ['h670'], skills: [['jishi'], ['sishuiguan']], traits: ['迂回', '地利'], treasure: { name: '真刚' } },
      { name: '吕蒙', heroIds: ['h35'], skills: [['panzhen_shanshou'], ['jixian_yuanjin']], traits: ['迂回', '地利'], treasure: { name: '仁风', affix: '机敏' } },
      { name: '田丰', heroIds: ['h692'], skills: [['shenbing_tianjiang'], ['dashang_sanjun']], traits: ['难测', '出奇'], treasure: { name: '乌号', affix: '天资' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a132dda4581b403a85c30fa',
    ],
  },
  {
    id: 'img_6a132dda_10',
    name: '王异·吕蒙·曹操法刀',
    source: '《法刀队的岁月变迁》',
    slots: [
      { name: '王异', heroIds: ['h28'], skills: [['xianqu_tuji'], ['wenfa']], traits: ['齐射', '地利'], treasure: { name: '元戎' } },
      { name: '吕蒙', heroIds: ['h35'], skills: [['fanji_zhence'], ['heneishize']], traits: ['齐射', '地利'], treasure: { name: '承影' } },
      { name: '曹操', heroIds: ['h23'], skills: [['shenbing_tianjiang'], ['dashang_sanjun']], traits: ['难测', '出奇'], treasure: { name: '大将', affix: '灵动' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a132dda4581b403a85c30fa',
    ],
  },
  {
    id: 'img_6a132dda_11',
    name: '甘宁·吕蒙·陆抗法刀',
    source: '《法刀队的岁月变迁》',
    slots: [
      { name: '甘宁', heroIds: ['h34'], skills: [['jifeng_ershi'], ['weizhen_xiaoyao']], traits: ['列阵', '勇毅'], treasure: { name: '锟铻', affix: '骁锐' } },
      { name: '吕蒙', heroIds: ['h35'], skills: [['daoxing_xianzu'], ['fanji_zhence']], traits: ['地利', '齐射'], treasure: { name: '游飘' } },
      { name: '陆抗', heroIds: ['h574'], skills: [['shenbing_tianjiang'], ['dashang_sanjun']], treasure: { name: '仁风', affix: '灵动' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a132dda4581b403a85c30fa',
    ],
  },
  {
    id: 'img_6a132dda_13',
    name: '荀彧·司马懿·朱儁法刀',
    source: '《法刀队的岁月变迁》',
    slots: [
      { name: '荀彧', heroIds: ['h794'], skills: [['zhongmou_buxie'], ['heneishize']], traits: ['挫锐', '扰后'], treasure: { name: '承影', affix: '天资' } },
      { name: '司马懿', heroIds: ['h807'], skills: [['dashang_sanjun'], ['shenbing_tianjiang']], traits: ['守备', '勇毅'], treasure: { name: '游飘', affix: '天资' } },
      { name: '朱儁', heroIds: ['h553'], skills: [['fanji_zhence'], ['zhanbi_duanjin']], traits: ['迂回', '地利'], treasure: { name: '千钧' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a132dda4581b403a85c30fa',
    ],
  },
  {
    id: 'img_6a132dda_14',
    name: '王异·司马懿·张辽法刀',
    source: '《法刀队的岁月变迁》',
    slots: [
      { name: '王异', heroIds: ['h28'], skills: [['zhongmou_buxie'], ['wenfa']], traits: ['齐射', '地利'], treasure: { name: '元戎' } },
      { name: '司马懿', heroIds: ['h807'], skills: [['shenbing_tianjiang'], ['jiuzhan_shumou']], traits: ['勇毅', '守备'], treasure: { name: '徐氏匕首', affix: '天资' } },
      { name: '张辽', heroIds: ['h27'], skills: [['jixian_yuanjin'], ['fanji_zhence']], traits: ['出奇', '难测'], treasure: { name: '大将', affix: '灵动' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a132dda4581b403a85c30fa',
    ],
  },
  {
    id: 'img_6a132dda_15',
    name: '皇甫嵩·司马懿·朱儁法刀',
    source: '《法刀队的岁月变迁》',
    slots: [
      { name: '皇甫嵩', heroIds: ['h630'], skills: [['xiansheng_duoren'], ['heneishize']], traits: ['利刃', '勇毅'], treasure: { name: '钜黍', affix: '天资' } },
      { name: '司马懿', heroIds: ['h807'], skills: [['dashang_sanjun'], ['shenbing_tianjiang']], traits: ['守备', '勇毅'], treasure: { name: '别鸣', affix: '灵动' } },
      { name: '朱儁', heroIds: ['h553'], skills: [['kongcheng'], ['fanji_zhence']], traits: ['迂回', '地利'], treasure: { name: '大将', affix: '灵动' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a132dda4581b403a85c30fa',
    ],
  },
  {
    id: 'img_6a132dda_16',
    name: '张宁·司马懿·朱儁法刀',
    source: '《法刀队的岁月变迁》',
    slots: [
      { name: '张宁', heroIds: ['h474'], skills: [['heneishize'], ['zhongmou_buxie']], traits: ['地利', '齐射'], treasure: { name: '螣蛇', affix: '天资' } },
      { name: '司马懿', heroIds: ['h807'], skills: [['jiuzhan_shumou'], ['shenbing_tianjiang']], traits: ['守备', '勇毅'], treasure: { name: '徐氏匕首', affix: '天资' } },
      { name: '朱儁', heroIds: ['h553'], skills: [['fanji_zhence'], ['kongcheng']], traits: ['地利', '散射'], treasure: { name: '大将' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a132dda4581b403a85c30fa',
    ],
  },
  {
    id: 'img_6a6f4180_08',
    name: '陆逊·程昱·周瑜火烧鱼',
    source: '《低配火烧鱼【第二篇】》',
    slots: [
      { name: 'XP陆逊', heroIds: ['h791'], skills: [['shenmou_yuanlv'], ['huoshaolianying']], traits: ['地利', '迂回'], treasure: { name: '游飘', affix: '天资' } },
      { name: '程昱', heroIds: ['h787'], skills: [['biqi_fengmang'], ['taoyuanjieyi']], traits: ['地利', '迂回'], treasure: { name: '承影', affix: '天资' } },
      { name: 'XP周瑜', heroIds: ['h784'], skills: [['bingwu_changshi'], ['danqijiuzhu']], traits: ['守备', '勇毅'], treasure: { name: '大将' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a6f418025d3fa6f7794c7f8',
    ],
  },
  {
    id: 'img_69241dd7_01',
    name: '吕布·胡芳·张机',
    source: '《2025率土逆天新武将全汇总》',
    slots: [
      { name: '吕布', heroIds: ['h479'], skills: [['yiji_dangqian'], ['yuzhan_yuyong']], traits: ['齐射', '地利'], treasure: { name: '彤素', affix: '英勇' } },
      { name: '胡芳', heroIds: ['h797'], skills: [['sanjun_zhizhong'], ['shiji']], traits: ['守备'], treasure: { name: '棕竹扇', affix: '灵动' } },
      { name: '张机', heroIds: ['h526'], skills: [['leishi_yingji'], ['zhengshi_zhibian']], traits: ['迂回', '地利'] },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69241dd7ac84ad52f7112a3b',
    ],
  },
  {
    id: 'img_69241dd7_03',
    name: '刘备·乐进·于禁',
    source: '《2025率土逆天新武将全汇总》',
    slots: [
      { name: '刘备', heroIds: ['h16'], skills: [['bairen'], ['bubu_weiyin']], traits: ['勇毅', '守备'], treasure: { name: '博浪' } },
      { name: '乐进', heroIds: ['h685'], skills: [['baizhan_wuqie'], ['jishi']], traits: ['守备', '利刃'], treasure: { name: '别鸣' } },
      { name: '于禁', heroIds: ['h796'], skills: [['yaoshu'], ['shengdi_yiqiang']], traits: ['守备', '利刃'], treasure: { name: '博浪' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69241dd7ac84ad52f7112a3b',
    ],
  },
  {
    id: 'img_69241dd7_05',
    name: '司马炎·裴秀·羊祜',
    source: '《2025率土逆天新武将全汇总》',
    slots: [
      { name: '司马炎', heroIds: ['h703'], skills: [['bingwu_changshi'], ['lianzhong_dingqi']], traits: ['守备', '勇毅'], treasure: { name: '仁风' } },
      { name: '裴秀', heroIds: ['h801'], skills: [['shengdi_yiqiang'], ['wuxin_lianzhan']], traits: ['守备', '勇毅'], treasure: { name: '博浪' } },
      { name: '羊祜', heroIds: ['h709'], skills: [['libing_mousheng'], ['youdi_shenru']], traits: ['勇毅', '文韬'], treasure: { name: '博浪' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69241dd7ac84ad52f7112a3b',
    ],
  },
  {
    id: 'img_69241dd7_07',
    name: '蒋琬·贾充·羊祜',
    source: '《2025率土逆天新武将全汇总》',
    slots: [
      { name: 'XP蒋琬', heroIds: ['h800'], skills: [['anfu_junxin'], ['taoyuanjieyi']], traits: ['守备', '勇毅'], treasure: { name: '别鸣' } },
      { name: '贾充', heroIds: ['h708'], skills: [['anfu_junxin'], ['heliu']], traits: ['文韬', '勇毅'], treasure: { name: '星汉' } },
      { name: '羊祜', heroIds: ['h709'], skills: [['libing_mousheng'], ['youdi_shenru']], traits: ['勇毅', '文韬'], treasure: { name: '大将' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69241dd7ac84ad52f7112a3b',
    ],
  },
  {
    id: 'img_69241dd7_09',
    name: '马岱·马谡·马腾',
    source: '《2025率土逆天新武将全汇总》',
    slots: [
      { name: '马岱', heroIds: ['h615'], skills: [['panzhen_shanshou'], ['chue_wujin']] },
      { name: '马谡', heroIds: ['h799'], skills: [['quanjun_tuji'], ['sata_ruxing']] },
      { name: '马腾', heroIds: ['h785'], skills: [['zhanbi_duanjin'], ['hunshui_moyu']] },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69241dd7ac84ad52f7112a3b',
    ],
  },
  {
    id: 'img_69241dd7_11',
    name: '大乔·左慈·孙权',
    source: '《2025率土逆天新武将全汇总》',
    slots: [
      { name: '大乔', heroIds: ['h619'], skills: [['shenmou_yuanlv'], ['fengsheng_heli']], traits: ['文韬', '列阵'] },
      { name: 'XP左慈', heroIds: ['h802'], skills: [['jiuzhan_shumou'], ['xingbing_zhiji']], treasure: { name: '别鸣' } },
      { name: '孙权', heroIds: ['h30'], skills: [['hunshui_moyu'], ['dingzujiangdong']], traits: ['地利', '迂回'], treasure: { name: '博浪' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69241dd7ac84ad52f7112a3b',
    ],
  },
  {
    id: 'img_69241dd7_13',
    name: '曹操·荀彧·张宁',
    source: '《2025率土逆天新武将全汇总》',
    slots: [
      { name: '曹操', heroIds: ['h23'], skills: [['xingbing_zhiji'], ['shenxian_bujv']], traits: ['疾行'] },
      { name: '荀彧', heroIds: ['h794'], skills: [['bingwu_changshi'], ['jueshui_edi']], traits: ['文韬'], treasure: { name: '游飘' } },
      { name: '张宁', heroIds: ['h474'], skills: [['shiji'], ['mouding_houdong']], traits: ['地利'] },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69241dd7ac84ad52f7112a3b',
    ],
  },
  {
    id: 'img_69241dd7_15',
    name: '刘备·马良·孙坚',
    source: '《2025率土逆天新武将全汇总》',
    slots: [
      { name: '刘备', heroIds: ['h16'], skills: [['lianzhong_dingqi'], ['xuanquan_erdong']] },
      { name: 'XP马良', heroIds: ['h792'], skills: [['wuxin_lianzhan'], ['yaoshu']] },
      { name: '孙坚', heroIds: ['h33'], skills: [['yifudangguan'], ['baizhan_wuqie']] },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69241dd7ac84ad52f7112a3b',
    ],
  },
  {
    id: 'img_69241dd7_17',
    name: '曹操·刘备·孙坚（三皇）',
    source: '《2025率土逆天新武将全汇总》',
    slots: [
      { name: '曹操', heroIds: ['h804'], skills: [['renzhonglvbu'], ['zhiji_zhibi']], traits: ['挫锐', '扰后'] },
      { name: '刘备', heroIds: ['h803'], skills: [['xingbing_zhiji'], ['bingwu_changshi']], traits: ['勇毅'], treasure: { name: '白羽扇' } },
      { name: '孙坚', heroIds: ['h805'], skills: [['baizhan_wuqie'], ['huima']], traits: ['直射', '地利'] },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69241dd7ac84ad52f7112a3b',
    ],
  },
  {
    id: 'img_69241dd7_19',
    name: '荀彧·司马懿·朱儁（2025版）',
    source: '《2025率土逆天新武将全汇总》',
    slots: [
      { name: '荀彧', heroIds: ['h794'], skills: [['zhongmou_buxie'], ['heneishize']], points: '全谋', troop: '轻骑兵', traits: ['挫锐', '疾行'], treasure: { name: '徐氏匕首' } },
      { name: '司马懿', heroIds: ['h807'], skills: [['dashang_sanjun'], ['shenbing_tianjiang']], points: '全谋', troop: '白衣死士', traits: ['勇毅', '守备'], treasure: { name: '承影' } },
      { name: '朱儁', heroIds: ['h553'], skills: [['kongcheng'], ['fanji_zhence']], points: '全谋', troop: '弩兵', traits: ['直射', '齐射'], treasure: { name: '大将', affix: '稳固' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '加点/兵种/朱儁宝物按《新版本XP司马懿法刀表现之执行诛杀！》正文补录，2026-12',
      '原文：https://ds.163.com/article/69241dd7ac84ad52f7112a3b',
    ],
  },
  {
    id: 'img_69241dd7_21',
    name: '姜维·姜维·卫瓘',
    source: '《2025率土逆天新武将全汇总》',
    slots: [
      { name: 'XP姜维', heroIds: ['h806'], skills: [['daoxing_xianzu'], ['jianruo_gongmei']], traits: ['扰后'] },
      { name: 'SP姜维', heroIds: ['h102012'], skills: [['biqi_fengmang'], ['libing_mousheng']], traits: ['守备', '勇毅'] },
      { name: '卫瓘', heroIds: ['h707'], skills: [['kongcheng'], ['zhiji_zhibi']], traits: ['利刃'] },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69241dd7ac84ad52f7112a3b',
    ],
  },
  {
    id: 'img_69241dd7_23',
    name: '孙权·张机·鲁肃',
    source: '《2025率土逆天新武将全汇总》',
    slots: [
      { name: 'XP孙权', heroIds: ['h808'], skills: [['shiji'], ['sanshu_qimou']], traits: ['迂回', '地利'], treasure: { name: '徐氏匕首' } },
      { name: '张机', heroIds: ['h526'], skills: [['leishi_yingji'], ['jueshui_edi']], traits: ['地利'], treasure: { name: '博浪' } },
      { name: '鲁肃', heroIds: ['h741'], skills: [['zhengshi_zhibian'], ['zhiji_zhibi']], traits: ['列阵', '勇毅'], treasure: { name: '博浪' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69241dd7ac84ad52f7112a3b',
    ],
  },
  {
    id: 'img_6a66f50a_02',
    name: '刘徽·黄月英·黄盖',
    source: '《26年7月低红白板最强主城五队》',
    slots: [
      { name: '刘徽', heroIds: ['h814'], skills: [['panzhen_shanshou'], ['shenbing_tianjiang']], traits: ['地利', '迂回'] },
      { name: '黄月英', heroIds: ['h20'], skills: [['zhanbi_duanjin'], ['qiqin_qizong']], traits: ['守备', '列阵'], treasure: { name: '游飘' } },
      { name: '黄盖', heroIds: ['h783'], skills: [['xianqu_tuji'], ['shiwu_xudong']], traits: ['直射', '齐射'] },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a66f50a7443aa4da4b19dea',
    ],
  },
  {
    id: 'img_6a66f50a_05',
    name: '曹彰·木鹿大王·徐晃',
    source: '《26年7月低红白板最强主城五队》',
    slots: [
      { name: '曹彰', heroIds: ['h683'], skills: [['lingwu_kongxuan'], ['yiji_dangqian']], traits: ['疾行', '扰后'] },
      { name: '木鹿大王', heroIds: ['h452'], skills: [['gongqi_bubei'], ['hunshui_moyu']], traits: ['疾行', '难测'], treasure: { name: '仁风' } },
      { name: '徐晃', heroIds: ['h645'], skills: [['yifudangguan'], ['fanji_zhence']], traits: ['难测', '出奇'], treasure: { name: '大将' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a66f50a7443aa4da4b19dea',
    ],
  },
  {
    id: 'img_6a66f50a_06',
    name: '吕布·貂蝉·张机',
    source: '《26年7月低红白板最强主城五队》',
    slots: [
      { name: '吕布', heroIds: ['h479'], skills: [['jishi'], ['wanjian_qifa']], traits: ['地利', '迂回'], treasure: { name: '徐氏匕首' } },
      { name: '貂蝉', heroIds: ['h337'], skills: [['zhengshi_zhibian'], ['sanjun_zhizhong']], traits: ['守备', '勇毅'], treasure: { name: '博浪' } },
      { name: '张机', heroIds: ['h526'], skills: [['zhiji_zhibi'], ['dingjunshan']], traits: ['地利', '迂回'], treasure: { name: '博浪' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a66f50a7443aa4da4b19dea',
    ],
  },
  {
    id: 'img_6a66f50a_10',
    name: '司马师·司马懿·司马炎',
    source: '《26年7月低红白板最强主城五队》',
    slots: [
      { name: '司马师', heroIds: ['h701'], skills: [['dingzujiangdong'], ['sanshu_qimou']], traits: ['扰后', '挫锐'], treasure: { name: '游飘' } },
      { name: '司马懿', heroIds: ['h807'], skills: [['jiuzhan_shumou'], ['wuxin_lianzhan']], traits: ['守备', '勇毅'], treasure: { name: '徐氏匕首' } },
      { name: '司马炎', heroIds: ['h703'], skills: [['leishi_yingji'], ['dangyangqiao']], traits: ['守备', '勇毅'] },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a66f50a7443aa4da4b19dea',
    ],
  },
  {
    id: 'img_6a66f50a_14',
    name: '陆逊·程昱·周瑜（低配火烧鱼）',
    source: '《26年7月低红白板最强主城五队》',
    slots: [
      { name: 'XP陆逊', heroIds: ['h791'], skills: [['shenmou_yuanlv'], ['huoshaolianying']], traits: ['地利', '迂回'], treasure: { name: '游飘' } },
      { name: '程昱', heroIds: ['h787'], skills: [['biqi_fengmang'], ['taoyuanjieyi']], traits: ['地利', '迂回'], treasure: { name: '承影' } },
      { name: 'XP周瑜', heroIds: ['h784'], skills: [['bingwu_changshi'], ['danqijiuzhu']], traits: ['守备', '勇毅'], treasure: { name: '大将' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a66f50a7443aa4da4b19dea',
    ],
  },
  {
    id: 'img_6aa3651f_00',
    name: '吕布·张机·袁术',
    source: '《三季度天花板主五阵容》',
    slots: [
      { name: '吕布', heroIds: ['h479'], skills: [['yuzhan_yuyong'], ['wanjian_qifa']], traits: ['地利', '齐射'], treasure: { name: '彤素' } },
      { name: '张机', heroIds: ['h526'], skills: [['zhengshi_zhibian'], ['lianzhong_dingqi']], traits: ['地利', '迂回'], treasure: { name: '博浪', affix: '灵动' } },
      { name: '袁术', heroIds: ['h790'], skills: [['shengdi_yiqiang'], ['birui_zhiqi']], traits: ['守备', '勇毅'], treasure: { name: '大将', affix: '稳固' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6aa3651ff192995fa95868e0',
    ],
  },
  {
    id: 'img_6aa3651f_09',
    name: '刘徽·吕蒙·黄盖',
    source: '《三季度天花板主五阵容》',
    slots: [
      { name: '刘徽', heroIds: ['h814'], skills: [['shenbing_tianjiang'], ['qiqin_qizong']], traits: ['地利', '散射'], treasure: { name: '徐氏匕首' } },
      { name: '吕蒙', heroIds: ['h35'], skills: [['jueshui_edi'], ['heneishize']], traits: ['地利', '散射'], treasure: { name: '游飘' } },
      { name: '黄盖', heroIds: ['h783'], skills: [['xianqu_tuji'], ['xiaoxiong']], traits: ['齐射', '直射'], treasure: { name: '元戎', affix: '选锋' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6aa3651ff192995fa95868e0',
    ],
  },
  {
    id: 'img_6aa3651f_20',
    name: '吕蒙·卫瓘·黄盖',
    source: '《三季度天花板主五阵容》',
    slots: [
      { name: '吕蒙', heroIds: ['h35'], skills: [['shenbing_tianjiang'], ['dashang_sanjun']], traits: ['地利', '齐射'], treasure: { name: '承影' } },
      { name: '卫瓘', heroIds: ['h707'], skills: [['fanji_zhence'], ['panzhen_shanshou']], traits: ['利刃', '守备'] },
      { name: '黄盖', heroIds: ['h783'], skills: [['xianqu_tuji'], ['shiwu_xudong']], traits: ['直射', '齐射'], treasure: { name: '元戎' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6aa3651ff192995fa95868e0',
    ],
  },
  {
    id: 'img_6aa3651f_21',
    name: '司马师·司马懿·司马炎',
    source: '《三季度天花板主五阵容》',
    slots: [
      { name: '司马师', heroIds: ['h701'], skills: [['dingzujiangdong'], ['sanshu_qimou']], traits: ['疾行', '扰后'], treasure: { name: '别鸣' } },
      { name: '司马懿', heroIds: ['h807'], skills: [['jiuzhan_shumou'], ['wuxin_lianzhan']], traits: ['守备', '勇毅'], treasure: { name: '别鸣' } },
      { name: '司马炎', heroIds: ['h703'], skills: [['leishi_yingji'], ['hunshui_moyu']], traits: ['守备', '勇毅'], treasure: { name: '博浪' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6aa3651ff192995fa95868e0',
    ],
  },
  {
    id: 'img_6aa3651f_33',
    name: '庞统·刘备·司马懿',
    source: '《三季度天花板主五阵容》',
    slots: [
      { name: '庞统', heroIds: ['h477'], skills: [['zhongmou_buxie'], ['sanshu_qimou']], traits: ['地利', '齐射'], treasure: { name: '游飘' } },
      { name: '刘备', heroIds: ['h16'], skills: [['lianzhong_dingqi'], ['leishi_yingji']], traits: ['勇毅', '守备'], treasure: { name: '博浪' } },
      { name: '司马懿', heroIds: ['h807'], skills: [['biqi_fengmang'], ['wuxin_lianzhan']], traits: ['守备', '勇毅'], treasure: { name: '博浪' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6aa3651ff192995fa95868e0',
    ],
  },
  {
    id: 'img_6aa3651f_34',
    name: '马超·张辽·曹操',
    source: '《三季度天花板主五阵容》',
    slots: [
      { name: '马超', heroIds: ['h13'], skills: [['xiansheng_duoren'], ['chengsheng_zhuiji']], traits: ['疾行', '扰后'], treasure: { name: '钜黍' } },
      { name: '张辽', heroIds: ['h27'], skills: [['gongqi_bubei'], ['chue_wujin']], traits: ['出奇', '疾行'], treasure: { name: '彤素' } },
      { name: '曹操', heroIds: ['h23'], skills: [['danqijiuzhu'], ['fanji_zhence']], traits: ['出奇', '难测'], treasure: { name: '大将' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6aa3651ff192995fa95868e0',
    ],
  },
  {
    id: 'img_6aa3651f_44',
    name: '曹操·张辽·文鸯',
    source: '《三季度天花板主五阵容》',
    slots: [
      { name: '曹操', heroIds: ['h23'], skills: [['gongqi_bubei'], ['changbing_fangzhen']], traits: ['疾行', '难测'], treasure: { name: '屈卢' } },
      { name: '张辽', heroIds: ['h27'], skills: [['weizhen_xiaoyao'], ['chengsheng_zhuiji']], traits: ['疾行', '扰后'], treasure: { name: '钜黍' } },
      { name: '文鸯', heroIds: ['h704'], skills: [['xiaoxiong'], ['jishi']], traits: ['疾行', '扰后'] },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6aa3651ff192995fa95868e0',
    ],
  },
  {
    id: 'img_6aa3651f_45',
    name: '曹彰·关羽·徐晃',
    source: '《三季度天花板主五阵容》',
    slots: [
      { name: '曹彰', heroIds: ['h683'], skills: [['yiji_dangqian'], ['lingwu_kongxuan']], traits: ['疾行', '扰后'], treasure: { name: '彤素' } },
      { name: '关羽', heroIds: ['h451'], skills: [['dingjunshan'], ['fengshi']], traits: ['疾行', '出奇'], treasure: { name: '掩日' } },
      { name: '徐晃', heroIds: ['h645'], skills: [['zhanbi_duanjin'], ['panzhen_shanshou']], traits: ['疾行', '出奇'], treasure: { name: '大将' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6aa3651ff192995fa95868e0',
    ],
  },
  {
    id: 'img_6aa3651f_57',
    name: '曹彰·张春华·孙权',
    source: '《三季度天花板主五阵容》',
    slots: [
      { name: '曹彰', heroIds: ['h683'], skills: [['yiji_dangqian'], ['lingwu_kongxuan']], points: '全攻', troop: '轻骑兵', traits: ['疾行', '扰后'], treasure: { name: '彤素' } },
      { name: '张春华', heroIds: ['h29'], skills: [['shiji'], ['dingjunshan']], points: '补40点速度谋略', troop: '长弓兵', traits: ['地利', '迂回'], treasure: { name: '博浪' } },
      { name: '孙权', heroIds: ['h30'], skills: [['zhanbi_duanjin'], ['jixian_yuanjin']], points: '速度超过张春华防御', troop: '长弓兵', traits: ['地利', '迂回'], treasure: { name: '大将' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '加点/兵种按《曹彰热门强力队伍推荐（内含队伍解读）》正文（流氓版）补录，2026-12',
      '原文：https://ds.163.com/article/6aa3651ff192995fa95868e0',
    ],
  },
  {
    id: 'img_69806a1c_00',
    name: '荀彧·司马懿·朱儁（磐阵版）',
    source: '《26年2月：司马懿配队大全》',
    slots: [
      { name: '荀彧', heroIds: ['h794'], skills: [['zhongmou_buxie'], ['heneishize']], traits: ['疾行', '扰后'], treasure: { name: '承影' } },
      { name: '司马懿', heroIds: ['h807'], skills: [['shenbing_tianjiang'], ['dashang_sanjun']], traits: ['守备', '勇毅'], treasure: { name: '承影' } },
      { name: '朱儁', heroIds: ['h553'], skills: [['zhanbi_duanjin'], ['panzhen_shanshou']], traits: ['地利', '齐射'], treasure: { name: '大将' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69806a1cda83e478e4c3986b',
    ],
  },
  {
    id: 'img_69806a1c_01',
    name: '荀彧·司马懿·曹操',
    source: '《26年2月：司马懿配队大全》',
    slots: [
      { name: '荀彧', heroIds: ['h24'], skills: [['zhongmou_buxie'], ['heneishize']], traits: ['扰后', '疾行'], treasure: { name: '承影' } },
      { name: '司马懿', heroIds: ['h807'], skills: [['shenbing_tianjiang'], ['dashang_sanjun']], traits: ['守备', '勇毅'], treasure: { name: '承影' } },
      { name: '曹操', heroIds: ['h23'], skills: [['yifudangguan'], ['fanji_zhence']], traits: ['难测', '出奇'], treasure: { name: '仁风' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69806a1cda83e478e4c3986b',
    ],
  },
  {
    id: 'img_69806a1c_02',
    name: '王异·司马懿·曹操',
    source: '《26年2月：司马懿配队大全》',
    slots: [
      { name: '王异', heroIds: ['h28'], skills: [['xianqu_tuji'], ['wenfa']], traits: ['齐射', '地利'], treasure: { name: '元戎' } },
      { name: '司马懿', heroIds: ['h807'], skills: [['shenbing_tianjiang'], ['dashang_sanjun']], traits: ['守备', '勇毅'], treasure: { name: '承影' } },
      { name: '曹操', heroIds: ['h23'], skills: [['yifudangguan'], ['fanji_zhence']], traits: ['难测', '出奇'], treasure: { name: '仁风' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69806a1cda83e478e4c3986b',
    ],
  },
  {
    id: 'img_69806a1c_04',
    name: '皇甫嵩·司马懿·朱儁',
    source: '《26年2月：司马懿配队大全》',
    slots: [
      { name: '皇甫嵩', heroIds: ['h630'], skills: [['xiansheng_duoren'], ['wangfeng_erjiang']], traits: ['文韬', '利刃'], treasure: { name: '钜黍' } },
      { name: '司马懿', heroIds: ['h807'], skills: [['shenbing_tianjiang'], ['dashang_sanjun']], traits: ['守备', '勇毅'], treasure: { name: '承影' } },
      { name: '朱儁', heroIds: ['h553'], skills: [['kongcheng'], ['fanji_zhence']], traits: ['地利', '齐射'], treasure: { name: '大将' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69806a1cda83e478e4c3986b',
    ],
  },
  {
    id: 'img_69806a1c_06',
    name: '荀彧·司马懿·诸葛恪',
    source: '《26年2月：司马懿配队大全》',
    slots: [
      { name: '荀彧', heroIds: ['h794'], skills: [['sanshu_qimou'], ['bugong']], traits: ['守备', '文韬'], treasure: { name: '游飘' } },
      { name: '司马懿', heroIds: ['h807'], skills: [['shenbing_tianjiang'], ['dashang_sanjun']], traits: ['文韬', '勇毅'], treasure: { name: '游飘' } },
      { name: '诸葛恪', heroIds: ['h522'], skills: [['kuidi'], ['fanji_zhence']], traits: ['守备', '勇毅'], treasure: { name: '大将' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69806a1cda83e478e4c3986b',
    ],
  },
  {
    id: 'img_69806a1c_07',
    name: '荀彧·司马懿·卫瓘',
    source: '《26年2月：司马懿配队大全》',
    slots: [
      { name: '荀彧', heroIds: ['h794'], skills: [['dashang_sanjun'], ['bugong']], traits: ['守备', '文韬'], treasure: { name: '游飘' } },
      { name: '司马懿', heroIds: ['h807'], skills: [['shenbing_tianjiang'], ['heneishize']], traits: ['文韬', '列阵'], treasure: { name: '承影' } },
      { name: '卫瓘', heroIds: ['h707'], skills: [['kongcheng'], ['fanji_zhence']], traits: ['勇毅', '守备'], treasure: { name: '大将' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69806a1cda83e478e4c3986b',
    ],
  },
  {
    id: 'img_69806a1c_11',
    name: '大乔·张机·司马懿（正始版）',
    source: '《26年2月：司马懿配队大全》',
    slots: [
      { name: '大乔', heroIds: ['h619'], skills: [['shenmou_yuanlv'], ['sanshu_qimou']], traits: ['文韬', '列阵'], treasure: { name: '游飘' } },
      { name: '张机', heroIds: ['h526'], skills: [['leishi_yingji'], ['lianzhong_dingqi']], traits: ['地利', '迂回'], treasure: { name: '博浪' } },
      { name: '司马懿', heroIds: ['h807'], skills: [['zhengshi_zhibian'], ['wuxin_lianzhan']], traits: ['勇毅', '守备'], treasure: { name: '承影' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69806a1cda83e478e4c3986b',
    ],
  },
  {
    id: 'img_69806a1c_13',
    name: '司马懿·贾充·羊祜',
    source: '《26年2月：司马懿配队大全》',
    slots: [
      { name: '司马懿', heroIds: ['h807'], skills: [['biqi_fengmang'], ['jiuzhan_shumou']], traits: ['守备', '勇毅'], treasure: { name: '博浪' } },
      { name: '贾充', heroIds: ['h708'], skills: [['gongqi_bubei'], ['taoyuanjieyi']], traits: ['文韬', '守备'], treasure: { name: '博浪' } },
      { name: '羊祜', heroIds: ['h709'], skills: [['youdi_shenru'], ['libing_mousheng']], traits: ['文韬', '守备'], treasure: { name: '沧海' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69806a1cda83e478e4c3986b',
    ],
  },
  {
    id: 'img_69b04b33_11',
    name: '曹纯·张辽·文鸯',
    source: '《攻其不备队伍梳理》',
    slots: [
      { name: '曹纯', heroIds: ['h498'], skills: [['changbing_fangzhen'], ['gongqi_bubei']], traits: ['出奇', '疾行'], treasure: { name: '钜黍' } },
      { name: '张辽', heroIds: ['h27'], skills: [['chengsheng_zhuiji'], ['weizhen_xiaoyao']], traits: ['出奇', '疾行'], treasure: { name: '大将' } },
      { name: '文鸯', heroIds: ['h704'], skills: [['xiaoxiong'], ['shiwu_xudong']], traits: ['出奇', '疾行'], treasure: { name: '元戎' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69b04b33a242087314d41a21',
    ],
  },
  {
    id: 'img_69b04b33_12',
    name: '马超·曹纯·张辽（疾击版）',
    source: '《攻其不备队伍梳理》',
    slots: [
      { name: '马超', heroIds: ['h13'], skills: [['chengsheng_zhuiji'], ['jiji_qihou']], traits: ['扰后', '疾行'], treasure: { name: '钜黍' } },
      { name: '曹纯', heroIds: ['h498'], skills: [['changbing_fangzhen'], ['danqijiuzhu']], traits: ['难测', '疾行'], treasure: { name: '彤素' } },
      { name: '张辽', heroIds: ['h27'], skills: [['weizhen_xiaoyao'], ['gongqi_bubei']], traits: ['难测', '疾行'], treasure: { name: '大将' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69b04b33a242087314d41a21',
    ],
  },
  {
    id: 'img_69b04b33_13',
    name: '马超·曹纯·张辽（枭雄版）',
    source: '《攻其不备队伍梳理》',
    slots: [
      { name: '马超', heroIds: ['h13'], skills: [['chengsheng_zhuiji'], ['xiaoxiong']], traits: ['疾行', '扰后'], treasure: { name: '钜黍' } },
      { name: '曹纯', heroIds: ['h498'], skills: [['yuangong_mice'], ['gongqi_bubei']], traits: ['出奇', '疾行'], treasure: { name: '真刚' } },
      { name: '张辽', heroIds: ['h27'], skills: [['changbing_fangzhen'], ['danqijiuzhu']], traits: ['出奇', '疾行'], treasure: { name: '大将' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69b04b33a242087314d41a21',
    ],
  },
  {
    id: 'img_69b04b33_18',
    name: '曹彰·木鹿大王·曹操',
    source: '《攻其不备队伍梳理》',
    slots: [
      { name: '曹彰', heroIds: ['h683'], skills: [['lingwu_kongxuan'], ['yiji_dangqian']], points: '全攻', troop: '轻骑兵', traits: ['扰后', '挫锐'], treasure: { name: '彤素' } },
      { name: '木鹿大王', heroIds: ['h452'], skills: [['gongqi_bubei'], ['hunshui_moyu']], points: '全速', traits: ['扰后', '疾行'], treasure: { name: '别鸣' } },
      { name: '曹操', heroIds: ['h23'], skills: [['danqijiuzhu'], ['fanji_zhence']], points: '全防', troop: '重骑兵', traits: ['难测', '出奇'], treasure: { name: '大将' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '加点/兵种按《曹彰热门强力队伍推荐（内含队伍解读）》正文（撸铁版）补录，2026-12',
      '原文：https://ds.163.com/article/69b04b33a242087314d41a21',
    ],
  },
  {
    id: 'img_69b04b33_20',
    name: '曹彰·曹操·夏侯惇',
    source: '《攻其不备队伍梳理》',
    slots: [
      { name: '曹彰', heroIds: ['h683'], skills: [['lingwu_kongxuan'], ['yiji_dangqian']], traits: ['挫锐', '扰后'], treasure: { name: '彤素' } },
      { name: '曹操', heroIds: ['h23'], skills: [['gongqi_bubei'], ['fanji_zhence']], traits: ['出奇', '难测'], treasure: { name: '别鸣' } },
      { name: '夏侯惇', heroIds: ['h449'], skills: [['yifudangguan'], ['baizhan_wuqie']], traits: ['出奇', '难测'], treasure: { name: '钜黍' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69b04b33a242087314d41a21',
    ],
  },
  {
    id: 'img_69b04b33_21',
    name: '祝融夫人·曹操·夏侯惇',
    source: '《攻其不备队伍梳理》',
    slots: [
      { name: '祝融夫人', heroIds: ['h494'], skills: [['xianqu_tuji'], ['sanjun_qichu']], traits: ['疾行', '扰后'], treasure: { name: '真刚' } },
      { name: '曹操', heroIds: ['h23'], skills: [['gongqi_bubei'], ['hunshui_moyu']], traits: ['出奇', '难测'], treasure: { name: '别鸣' } },
      { name: '夏侯惇', heroIds: ['h449'], skills: [['baizhan_wuqie'], ['yifudangguan']], traits: ['难测', '出奇'], treasure: { name: '钜黍' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69b04b33a242087314d41a21',
    ],
  },
  {
    id: 'img_690d7463_04',
    name: '黄月英·卫瓘·周泰',
    source: '《1000属性的周泰，将无所畏惧》',
    slots: [
      { name: '黄月英', heroIds: ['h20'], skills: [['huangyi_liuli'], ['biqi_fengmang']], traits: ['勇毅', '守备'], treasure: { name: '博浪' } },
      { name: '卫瓘', heroIds: ['h707'], skills: [['bubu_weiyin'], ['yaoshu']], traits: ['守备', '利刃'], treasure: { name: '聚头扇' } },
      { name: '周泰', heroIds: ['h589'], skills: [['xuefen_duanbing'], ['yuzhan_yuyong']], traits: ['守备', '利刃'], treasure: { name: '沧海' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/690d746307bd4a6fe2a630ff',
    ],
  },
  {
    id: 'img_69d852a0_04',
    name: '姜维·司马炎·姜维（双姜队）',
    source: '《国服第一姜维的“双姜”队》',
    slots: [
      { name: 'XP姜维', heroIds: ['h806'], skills: [['heneishize'], ['wangfeng_erjiang']], traits: ['扰后', '挫锐'], treasure: { name: '游飘', affix: '天资' } },
      { name: '司马炎', heroIds: ['h703'], skills: [['sanjun_zhizhong'], ['shiji']], traits: ['勇毅', '守备'], treasure: { name: '聚头扇', affix: '不屈' } },
      { name: 'SP姜维', heroIds: ['h102012'], skills: [['leishi_yingji'], ['hunshui_moyu']], traits: ['勇毅', '守备'] },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69d852a049c35f4f0e640720',
    ],
  },
  {
    id: 'img_6a4b713a_07',
    name: '庞统·刘备·司马懿',
    source: '《7月平衡调整后最强主城五队推荐》',
    slots: [
      { name: '庞统', heroIds: ['h477'], skills: [['taoyuanjieyi'], ['sanshu_qimou']], traits: ['迂回', '齐射'], treasure: { name: '游飘' } },
      { name: '刘备', heroIds: ['h16'], skills: [['leishi_yingji'], ['lianzhong_dingqi']], traits: ['守备', '勇毅'], treasure: { name: '博浪' } },
      { name: '司马懿', heroIds: ['h807'], skills: [['bj_550032'], ['wuxin_lianzhan']], traits: ['守备', '勇毅'], treasure: { name: '博浪' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a4b713a105eae5bb35b8421',
    ],
  },
  {
    id: 'img_6a4b713a_20',
    name: '曹彰·关羽·法正',
    source: '《7月平衡调整后最强主城五队推荐》',
    slots: [
      { name: '曹彰', heroIds: ['h683'], skills: [['yiji_dangqian'], ['jishi']], traits: ['疾行', '扰后'], treasure: { name: '彤素' } },
      { name: '关羽', heroIds: ['h451'], skills: [['dingjunshan'], ['panzhen_shanshou']], traits: ['疾行', '出奇'], treasure: { name: '掩日' } },
      { name: '法正', heroIds: ['h582'], skills: [['fengshi'], ['zhanbi_duanjin']], traits: ['出奇', '疾行'], treasure: { name: '大将' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a4b713a105eae5bb35b8421',
    ],
  },
  {
    id: 'img_69c13dc7_00',
    name: '王异·吕蒙·曹操',
    source: '《三月最强六队》',
    slots: [
      { name: '王异', heroIds: ['h28'], skills: [['xianqu_tuji'], ['xiaoxiong']], traits: ['地利', '齐射'], treasure: { name: '元戎' } },
      { name: '吕蒙', heroIds: ['h35'], skills: [['fanji_zhence'], ['daoxing_xianzu']], traits: ['地利', '齐射'], treasure: { name: '承影' } },
      { name: '曹操', heroIds: ['h23'], skills: [['shenbing_tianjiang'], ['dashang_sanjun']], traits: ['难测', '出奇'], treasure: { name: '大将' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69c13dc76e1494131b09469a',
    ],
  },
  {
    id: 'img_69c13dc7_04',
    name: '吕布·张机·孙权',
    source: '《三月最强六队》',
    slots: [
      { name: '吕布', heroIds: ['h479'], skills: [['yiji_dangqian'], ['jishi']], traits: ['齐射', '地利'], treasure: { name: '彤素' } },
      { name: '张机', heroIds: ['h526'], skills: [['sanjun_zhizhong'], ['zhengshi_zhibian']], traits: ['迂回', '地利'], treasure: { name: '仁风' } },
      { name: '孙权', heroIds: ['h30'], skills: [['leishi_yingji'], ['hunshui_moyu']], traits: ['迂回', '地利'] },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69c13dc76e1494131b09469a',
    ],
  },
  {
    id: 'img_69c13dc7_05',
    name: '马岱·马谡·马腾',
    source: '《三月最强六队》',
    slots: [
      { name: '马岱', heroIds: ['h615'], skills: [['panzhen_shanshou'], ['jishi']], traits: ['出奇', '疾行'], treasure: { name: '屈卢' } },
      { name: '马谡', heroIds: ['h799'], skills: [['quanjun_tuji'], ['hunshui_moyu']], traits: ['出奇', '疾行'], treasure: { name: '八楞镔铁锤' } },
      { name: '马腾', heroIds: ['h785'], skills: [['zhanbi_duanjin'], ['bingjin']], traits: ['出奇', '疾行'], treasure: { name: '大柯斧' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69c13dc76e1494131b09469a',
    ],
  },
  {
    id: 'img_6a9e0d1e_01',
    name: '孙权·木鹿·妲己规避',
    source: '《妲己规避暴走流》',
    slots: [
      { name: '孙权', heroIds: ['h30'], skills: [['sanjun_zhizhong'], ['xingbing_zhiji']], traits: ['地利', '迂回'], treasure: { name: '博浪' } },
      { name: '木鹿大王', heroIds: ['h452'], skills: [['heneishize'], ['hunshui_moyu']], traits: ['疾行', '扰后'], treasure: { name: '仁风' } },
      { name: '妲己', heroIds: ['h372'], skills: [['leishi_yingji'], ['bingwu_changshi']], traits: ['守备', '勇毅'], treasure: { name: '博浪' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a9e0d1ed2dde77a468ceca8',
    ],
  },
  {
    id: 'img_6932cff0_04',
    name: '孙权·刘备·诸葛亮弓诸',
    source: '《【白板xp孙权强力阵容】xp孙权刘备弓诸》',
    slots: [
      { name: 'XP孙权', heroIds: ['h808'], skills: [['sanshu_qimou'], ['shenmou_yuanlv']], traits: ['齐射', '地利'], treasure: { name: '乌金九环刀' } },
      { name: '刘备', heroIds: ['h16'], skills: [['yaoshu'], ['anfu_junxin']], traits: ['勇毅', '守备'], treasure: { name: '博浪' } },
      { name: '诸葛亮', heroIds: ['h496'], skills: [['biqi_fengmang'], ['wuxin_lianzhan']], traits: ['迂回', '地利'], treasure: { name: '博浪' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://m.ds.163.com/article/6932cff0e273a427933eba33',
    ],
  },
  {
    id: 'img_696e1a22_02',
    name: '董卓·庞德·张机白嫖',
    source: '《群董白嫖队》',
    slots: [
      { name: '董卓', heroIds: ['h480'], skills: [['huima'], ['leishi_yingji']], traits: ['出奇', '难测'], treasure: { name: '桑木弓' } },
      { name: '庞德', heroIds: ['h586'], skills: [['chue_wujin'], ['bingui_shensu']], traits: ['疾行'] },
      { name: '张机', heroIds: ['h526'], skills: [['zhiji_zhibi'], ['wuxin_lianzhan']], traits: ['地利'], treasure: { name: '子母刀' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://m.ds.163.com/article/696e1a22315d635827ea0e2b',
    ],
  },
  {
    id: 'img_696e1a22_11',
    name: '董卓·庞德·何太后白嫖',
    source: '《群董白嫖队》',
    slots: [
      { name: '董卓', heroIds: ['h480'], skills: [['huima'], ['leishi_yingji']] },
      { name: '庞德', heroIds: ['h586'], skills: [['qiongzui_mengda'], ['bingui_shensu']] },
      { name: '何太后', heroIds: ['h37'], skills: [['biqi_fengmang'], ['zhiji_zhibi']] },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://m.ds.163.com/article/696e1a22315d635827ea0e2b',
    ],
  },
  {
    id: 'img_69e61a7f_03',
    name: '曹彰·张春华·典韦形兵',
    source: '《率土之滨形兵队专讲，五大形兵阵容》',
    slots: [
      { name: '曹彰', heroIds: ['h683'], skills: [['lingwu_kongxuan'], ['yiji_dangqian']], traits: ['扰后', '挫锐'], treasure: { name: '彤素' } },
      { name: '张春华', heroIds: ['h29'], skills: [['xingbing_zhiji'], ['shiji']], traits: ['地利', '散射'], treasure: { name: '障日' } },
      { name: '典韦', heroIds: ['h769'], skills: [['kongcheng'], ['jixian_yuanjin']], traits: ['守备', '勇毅'], treasure: { name: '大将' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69e61a7f42d7e97707fd06cb',
    ],
  },
  {
    id: 'img_69e61a7f_06',
    name: '张春华·关银屏·严颜形兵',
    source: '《率土之滨形兵队专讲，五大形兵阵容》',
    slots: [
      { name: '张春华', heroIds: ['h29'], skills: [['xingbing_zhiji'], ['sanjun_zhizhong']], traits: ['地利', '迂回'], treasure: { name: '仁风' } },
      { name: '关银屏', heroIds: ['h72'], skills: [['yiji_dangqian'], ['jishi']], traits: ['列阵', '勇毅'], treasure: { name: '彤素' } },
      { name: '严颜', heroIds: ['h631'], skills: [['leishi_yingji'], ['hunshui_moyu']], traits: ['出奇', '疾行'], treasure: { name: '博浪' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69e61a7f42d7e97707fd06cb',
    ],
  },
  {
    id: 'img_69ef2bc1_02',
    name: '庞统·冯嫽·董卓',
    source: '《冯嫽队伍二则》',
    slots: [
      { name: '庞统', heroIds: ['h477'], skills: [['sanshu_qimou'], ['shenmou_yuanlv']], traits: ['地利', '齐射'], treasure: { name: '徐氏匕首' } },
      { name: '冯嫽', heroIds: ['h812'], skills: [['zhengshi_zhibian'], ['libing_mousheng']], traits: ['守备', '勇毅'], treasure: { name: '比翼' } },
      { name: '董卓', heroIds: ['h480'], skills: [['leishi_yingji'], ['yaoshu']], traits: ['守备', '勇毅'], treasure: { name: '博浪' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://m.ds.163.com/article/69ef2bc12f06e93da576dcb6',
    ],
  },
  {
    id: 'img_69ef2bc1_03',
    name: '庞统·冯嫽·严颜',
    source: '《冯嫽队伍二则》',
    slots: [
      { name: '庞统', heroIds: ['h477'], skills: [['sanshu_qimou'], ['shenmou_yuanlv']], traits: ['齐射', '地利'], treasure: { name: '徐氏匕首' } },
      { name: '冯嫽', heroIds: ['h812'], skills: [['zhengshi_zhibian'], ['libing_mousheng']], traits: ['疾行', '出奇'], treasure: { name: '比翼' } },
      { name: '严颜', heroIds: ['h631'], skills: [['hunshui_moyu'], ['leishi_yingji']], traits: ['难测', '出奇'], treasure: { name: '博浪' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://m.ds.163.com/article/69ef2bc12f06e93da576dcb6',
    ],
  },
  {
    id: 'img_6a786c33_03',
    name: '曹纯·张辽·文鸯豹纹刀',
    source: '《真神豹纹刀》',
    slots: [
      { name: '曹纯', heroIds: ['h498'], skills: [['gongqi_bubei'], ['changbing_fangzhen']], traits: ['出奇', '疾行'], treasure: { name: '屈卢' } },
      { name: '张辽', heroIds: ['h27'], skills: [['weizhen_xiaoyao'], ['chengsheng_zhuiji']], traits: ['出奇', '疾行'], treasure: { name: '钜黍' } },
      { name: '文鸯', heroIds: ['h704'], skills: [['shiwu_xudong'], ['xiaoxiong']], traits: ['出奇', '疾行'], treasure: { name: '元戎' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a786c33dae8e149a84e2855',
    ],
  },
  {
    id: 'img_6a786c33_04',
    name: '曹纯·张辽·文鸯豹纹刀（疾击版）',
    source: '《真神豹纹刀》',
    slots: [
      { name: '曹纯', heroIds: ['h498'], skills: [['jiji_qihou'], ['changbing_fangzhen']] },
      { name: '张辽', heroIds: ['h27'], skills: [['gongqi_bubei'], ['chengsheng_zhuiji']] },
      { name: '文鸯', heroIds: ['h704'], skills: [['shiwu_xudong'], ['xiaoxiong']] },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a786c33dae8e149a84e2855',
    ],
  },
  {
    id: 'img_695e0d09_01',
    name: '沙摩柯·周仓·献帝形兵',
    source: '《国服第一沙摩柯》',
    slots: [
      { name: '沙摩柯', heroIds: ['h524'], skills: [['shengbing_qiuzhan'], ['jishi']], traits: ['齐射', '地利'], treasure: { name: '乌号' } },
      { name: 'XP周仓', heroIds: ['h691'], skills: [['fanji_zhence'], ['xingbing_zhiji']], traits: ['勇毅', '利刃'], treasure: { name: '真刚' } },
      { name: 'XP献帝', heroIds: ['h795'], skills: [['zhanbi_duanjin'], ['danqijiuzhu']], traits: ['难测', '出奇'], treasure: { name: '大橹' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://m.ds.163.com/article/695e0d0967b5a37700621338',
    ],
  },
  {
    id: 'img_69bcaa1b_00',
    name: '荀彧·沮授·张宁',
    source: '《2026年3月最新攻略，当前主流高红、低红主城五队》',
    slots: [
      { name: '荀彧', heroIds: ['h794'], skills: [['dashang_sanjun'], ['bugong']], points: '全谋', troop: '重步兵', traits: ['守备', '文韬'], treasure: { name: '游飘', affix: '颖悟' } },
      { name: '沮授', heroIds: ['h771'], skills: [['fanji_zhence'], ['shenbing_tianjiang']], points: '全谋', troop: '重步兵', traits: ['守备', '勇毅'], treasure: { name: '钜黍', affix: '天资' } },
      { name: '张宁', heroIds: ['h474'], skills: [['zhongmou_buxie'], ['kuidi']], points: '全谋', troop: '弩兵', traits: ['齐射', '散射'], treasure: { name: '游飘', affix: '颖悟' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '加点/兵种/张宁宝物按《版本真神！T0级队伍推荐》正文补录，2026-12',
      '原文：https://ds.163.com/article/69bcaa1b2f7a452cb50339f6',
    ],
  },
  {
    id: 'img_69bcaa1b_01',
    name: '庞统·刘备·程普',
    source: '《2026年3月最新攻略，当前主流高红、低红主城五队》',
    slots: [
      { name: '庞统', heroIds: ['h477'], skills: [['sanshu_qimou'], ['shenmou_yuanlv']], traits: ['文韬', '列阵'], treasure: { name: '游飘' } },
      { name: '刘备', heroIds: ['h16'], skills: [['leishi_yingji'], ['lianzhong_dingqi']], traits: ['勇毅', '守备'], treasure: { name: '博浪' } },
      { name: 'XP程普', heroIds: ['h684'], skills: [['biqi_fengmang'], ['wuxin_lianzhan']], traits: ['勇毅', '守备'], treasure: { name: '博浪' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69bcaa1b2f7a452cb50339f6',
    ],
  },
  {
    id: 'img_69bcaa1b_02',
    name: '马岱·马谡·马腾',
    source: '《2026年3月最新攻略，当前主流高红、低红主城五队》',
    slots: [
      { name: '马岱', heroIds: ['h615'], skills: [['chue_wujin'], ['panzhen_shanshou']], traits: ['疾行', '出奇'], treasure: { name: '屈卢', affix: '坚毅' } },
      { name: '马谡', heroIds: ['h799'], skills: [['quanjun_tuji'], ['zhanbi_duanjin']], traits: ['疾行', '出奇'], treasure: { name: '狰角枪' } },
      { name: '马腾', heroIds: ['h785'], skills: [['sanjun_qichu'], ['hunshui_moyu']], traits: ['疾行', '出奇'] },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69bcaa1b2f7a452cb50339f6',
    ],
  },
  {
    id: 'img_69393faa_00',
    name: '姜维·徐晃·夏侯惇螃蟹队',
    source: '《XP姜维螃蟹队打法教学》',
    slots: [
      { name: 'XP姜维', heroIds: ['h806'], skills: [['jijiao_zhishi'], ['daoxing_xianzu']], traits: ['扰后'], treasure: { name: '承影' } },
      { name: '徐晃', heroIds: ['h645'], skills: [['hunshui_moyu'], ['fanjian']], traits: ['难测'] },
      { name: '夏侯惇', heroIds: ['h449'], skills: [['yifudangguan'], ['baizhan_wuqie']], traits: ['难测'], treasure: { name: '沧海' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://m.ds.163.com/article/69393faa2867b86da77b2f6e',
    ],
  },
  {
    id: 'img_69cb6a32_02',
    name: '吕蒙·卫瓘·黄盖法刀',
    source: '《26年八大白板战神》',
    slots: [
      { name: '吕蒙', heroIds: ['h35'], skills: [['shenbing_tianjiang'], ['jiuzhan_shumou']], traits: ['迂回', '地利'], treasure: { name: '游飘' } },
      { name: '卫瓘', heroIds: ['h707'], skills: [['fanji_zhence'], ['jueshui_edi']], traits: ['勇毅', '利刃'], treasure: { name: '徐氏匕首' } },
      { name: '黄盖', heroIds: ['h783'], skills: [['xianqu_tuji'], ['shiwu_xudong']], traits: ['直射', '齐射'], treasure: { name: '元戎' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69cb6a323767e0671c53f069',
    ],
  },
  {
    id: 'img_69cb6a32_04',
    name: '甘宁·司马炎·孙权',
    source: '《26年八大白板战神》',
    slots: [
      { name: '甘宁', heroIds: ['h34'], skills: [['jifeng_ershi'], ['yiji_dangqian']], traits: ['勇毅', '列阵'], treasure: { name: '彤素' } },
      { name: '司马炎', heroIds: ['h703'], skills: [['sanjun_zhizhong'], ['jixian_yuanjin']], traits: ['守备', '勇毅'], treasure: { name: '别鸣' } },
      { name: '孙权', heroIds: ['h30'], skills: [['shiji'], ['hunshui_moyu']], traits: ['地利', '迂回'], treasure: { name: '别鸣' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/69cb6a323767e0671c53f069',
    ],
  },
  {
    id: 'img_69dad4f0_02',
    name: '荀彧·司马懿·朱儁',
    source: '《2026率土神赏体系终极攻略》',
    slots: [
      { name: '荀彧', heroIds: ['h794'], skills: [['zhongmou_buxie'], ['heneishize']], traits: ['扰后', '挫锐'], treasure: { name: '游飘' } },
      { name: '司马懿', heroIds: ['h807'], skills: [['shenbing_tianjiang'], ['dashang_sanjun']], traits: ['勇毅', '守备'], treasure: { name: '游飘' } },
      { name: '朱儁', heroIds: ['h553'], skills: [['kongcheng'], ['fanji_zhence']], traits: ['齐射', '地利'], treasure: { name: '大橹' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://m.ds.163.com/article/69dad4f0f42a32284493e36e',
    ],
  },
  {
    id: 'img_6a26d716_05',
    name: '吕蒙·卫瓘·黄盖法刀',
    source: '《刘徽黄盖法刀全网最细攻略》',
    slots: [
      { name: '吕蒙', heroIds: ['h35'], skills: [['shenbing_tianjiang'], ['dashang_sanjun']] },
      { name: '卫瓘', heroIds: ['h707'], skills: [['fanji_zhence'], ['jueshui_edi']] },
      { name: '黄盖', heroIds: ['h783'], skills: [['xianqu_tuji'], ['shiwu_xudong']] },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a26d716ccb10e678755094e',
    ],
  },
  {
    id: 'img_6a26d716_28',
    name: '刘徽·吕蒙·黄盖法刀',
    source: '《刘徽黄盖法刀全网最细攻略》',
    slots: [
      { name: '刘徽', heroIds: ['h814'], skills: [['shenbing_tianjiang'], ['baizhan_jingbing']], traits: ['迂回', '地利'] },
      { name: '吕蒙', heroIds: ['h35'], skills: [['fanji_zhence'], ['daoxing_xianzu']], traits: ['齐射', '地利'], treasure: { name: '承影' } },
      { name: '黄盖', heroIds: ['h783'], skills: [['xianqu_tuji'], ['shiwu_xudong']], traits: ['齐射', '直射'], treasure: { name: '元戎', affix: '选锋' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a26d716ccb10e678755094e',
    ],
  },
  {
    id: 'img_6a26d716_29',
    name: '刘徽·吕蒙·黄盖法刀（磐阵版）',
    source: '《刘徽黄盖法刀全网最细攻略》',
    slots: [
      { name: '刘徽', heroIds: ['h814'], skills: [['shenbing_tianjiang'], ['panzhen_shanshou']], traits: ['迂回', '地利'] },
      { name: '吕蒙', heroIds: ['h35'], skills: [['fanji_zhence'], ['daoxing_xianzu']], traits: ['齐射', '地利'], treasure: { name: '承影' } },
      { name: '黄盖', heroIds: ['h783'], skills: [['xianqu_tuji'], ['xiaoxiong']], traits: ['齐射', '直射'] },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a26d716ccb10e678755094e',
    ],
  },
  {
    id: 'img_6919df07_00',
    name: '荀彧·司马懿·朱儁',
    source: '《新武将司马懿的平民最强组队思路》',
    slots: [
      { name: '荀彧', heroIds: ['h794'], skills: [['zhongmou_buxie'], ['sanshu_qimou']], traits: ['扰后', '挫锐'], treasure: { name: '游飘' } },
      { name: '司马懿', heroIds: ['h807'], skills: [['shenbing_tianjiang'], ['dashang_sanjun']], traits: ['文韬', '勇毅'], treasure: { name: '游飘' } },
      { name: '朱儁', heroIds: ['h553'], skills: [['kongcheng'], ['fanji_zhence']], traits: ['地利', '迂回'], treasure: { name: '大将' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://m.ds.163.com/article/6919df07ee8fb065e8382614',
    ],
  },
  {
    id: 'img_6919df07_06',
    name: '杜预·司马懿·吕蒙',
    source: '《新武将司马懿的平民最强组队思路》',
    slots: [
      { name: '杜预', heroIds: ['h705'], skills: [['xianqu_tuji'], ['huoji']], traits: ['齐射', '地利'], treasure: { name: '真刚' } },
      { name: '司马懿', heroIds: ['h472'], skills: [['shenbing_tianjiang'], ['dashang_sanjun']], traits: ['文韬', '勇毅'], treasure: { name: '博浪' } },
      { name: '吕蒙', heroIds: ['h35'], skills: [['jixian_yuanjin'], ['fanji_zhence']], traits: ['地利', '迂回'], treasure: { name: '承影', affix: '灵动' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://m.ds.163.com/article/6919df07ee8fb065e8382614',
    ],
  },
  {
    id: 'img_690c0e28_05',
    name: '姜维·卫瓘·董卓',
    source: '《XP姜维“物法双修”队》',
    slots: [
      { name: 'XP姜维', heroIds: ['h806'], skills: [['daoxing_xianzu'], ['jianruo_gongmei']], traits: ['扰后', '疾行'], treasure: { name: '白羽扇' } },
      { name: '卫瓘', heroIds: ['h707'], skills: [['xuanquan_erdong'], ['hunshui_moyu']], traits: ['勇毅', '利刃'], treasure: { name: '白羽扇' } },
      { name: '董卓', heroIds: ['h480'], skills: [['leishi_yingji'], ['jianzu_budai']], traits: ['利刃', '守备'], treasure: { name: '大将' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://m.ds.163.com/article/690c0e2863939e65bca5a6b8',
    ],
  },
  {
    id: 'img_6929a418_03',
    name: '吕布·张机·孙权',
    source: '《令无空悬战法拯救战法发动率低》',
    slots: [
      { name: '吕布', heroIds: ['h479'], skills: [['yiji_dangqian'], ['lingwu_kongxuan']], traits: ['齐射', '地利'], treasure: { name: '彤素' } },
      { name: '张机', heroIds: ['h526'], skills: [['shiji'], ['sanjun_zhizhong']], traits: ['迂回', '地利'], treasure: { name: '博浪' } },
      { name: '孙权', heroIds: ['h30'], skills: [['leishi_yingji'], ['hunshui_moyu']], traits: ['迂回', '地利'], treasure: { name: '别鸣' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://m.ds.163.com/article/6929a418e917a85335b8e08d',
    ],
  },
  {
    id: 'img_692bd2ac_02',
    name: '沙摩柯·马谡·魏延爆头',
    source: '《多人在用，宇宙杯沙摩柯爆头黑科技》',
    slots: [
      { name: '沙摩柯', heroIds: ['h524'], skills: [['shengbing_qiuzhan'], ['jishi']], traits: ['利刃', '列阵'], treasure: { name: '乌号', affix: '熟虑' } },
      { name: '马谡', heroIds: ['h799'], skills: [['shenbing_tianjiang'], ['dashang_sanjun']], traits: ['难测', '出奇'], treasure: { name: '承影', affix: '天资' } },
      { name: '魏延', heroIds: ['h649'], skills: [['kongcheng'], ['fanji_zhence']], traits: ['守备', '利刃'], treasure: { name: '大将', affix: '稳固' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://m.ds.163.com/article/692bd2ac0c92c15242dc773b',
    ],
  },
  {
    id: 'img_695f0c49_02',
    name: '曹彰·诸葛亮·孙权计险流氓',
    source: '《曹彰计险流氓队参见》',
    slots: [
      { name: '曹彰', heroIds: ['h683'], skills: [['yiji_dangqian'], ['jishi']], traits: ['挫锐', '扰后'], treasure: { name: '彤素' } },
      { name: '诸葛亮', heroIds: ['h496'], skills: [['dingzujiangdong'], ['shiji']], traits: ['迂回', '地利'], treasure: { name: '博浪' } },
      { name: '孙权', heroIds: ['h30'], skills: [['zhanbi_duanjin'], ['jixian_yuanjin']], traits: ['迂回', '地利'], treasure: { name: '别鸣' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://m.ds.163.com/article/695f0c49c4111d20eaaec584',
    ],
  },
  {
    id: 'img_6968122f_03',
    name: '董卓·貂蝉·庞德',
    source: '《“董卓”调整后的队伍搭配思路》',
    slots: [
      { name: '董卓', heroIds: ['h480'], skills: [['shanbing_bugua'], ['huima']], traits: ['难测', '出奇'], treasure: { name: '大柯斧', affix: '破敌' } },
      { name: '貂蝉', heroIds: ['h337'], skills: [['biqi_fengmang'], ['zhiji_zhibi']], traits: ['勇毅', '守备'], treasure: { name: '别鸣', affix: '艮止' } },
      { name: '庞德', heroIds: ['h586'], skills: [['qiongzui_mengda'], ['fanjian']], traits: ['难测', '出奇'], treasure: { name: '别鸣', affix: '灵动' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://m.ds.163.com/article/6968122f2ceb4709c1ffc2e0',
    ],
  },
  {
    id: 'img_69d30da9_01',
    name: '张姬·诸葛亮·魏延蜀弓',
    source: '《张姬蜀弓法刀》',
    slots: [
      { name: '张姬', heroIds: ['h358'], skills: [['jishi'], ['xiansheng_duoren']], traits: ['地利', '齐射'], treasure: { name: '彤素', affix: '英勇' } },
      { name: '诸葛亮', heroIds: ['h496'], skills: [['shenbing_tianjiang'], ['dashang_sanjun']], traits: ['散射', '地利'], treasure: { name: '仁风', affix: '仁心' } },
      { name: '魏延', heroIds: ['h649'], skills: [['kongcheng'], ['qizheng_zhishi']], traits: ['迂回', '地利'] },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://m.ds.163.com/article/69d30da9b556d404071e73ed',
    ],
  },
  {
    id: 'img_69f9f1ca_07',
    name: '庞统·刘备·赵云蜀步',
    source: '《赵云加强，老蜀步强势回归》',
    slots: [
      { name: '庞统', heroIds: ['h477'], skills: [['birui_zhiqi'], ['youdi_shenru']], traits: ['文韬', '守备'], treasure: { name: '游飘' } },
      { name: '刘备', heroIds: ['h16'], skills: [['biqi_fengmang'], ['lianzhong_dingqi']], traits: ['勇毅', '守备'], treasure: { name: '博浪', affix: '仁心' } },
      { name: '赵云', heroIds: ['h21'], skills: [['leishi_yingji'], ['jianzu_budai']], traits: ['利刃', '列阵'] },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://m.ds.163.com/article/69f9f1caadd4467985de8efa',
    ],
  },
  {
    id: 'img_69fe871b_00',
    name: '荀彧·木鹿大王·曹操撸铁',
    source: '《荀彧大营的撸铁》',
    slots: [
      { name: '荀彧', heroIds: ['h794'], skills: [['zhongmou_buxie'], ['sanshu_qimou']], traits: ['扰后', '疾行'], treasure: { name: '游飘', affix: '筹算' } },
      { name: '木鹿大王', heroIds: ['h452'], skills: [['gongqi_bubei'], ['hunshui_moyu']], traits: ['出奇', '疾行'], treasure: { name: '徐氏匕首', affix: '亢厉' } },
      { name: '曹操', heroIds: ['h23'], skills: [['fanji_zhence'], ['leishi_yingji']], traits: ['出奇', '难测'] },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://m.ds.163.com/article/69fe871b2a15aa129ccc29c2',
    ],
  },
  {
    id: 'img_6a1e7576_04',
    name: '曹彰·张春华·孙权计险流氓',
    source: '《计险流氓【曹彰春华孙权】》',
    slots: [
      { name: '曹彰', heroIds: ['h683'], skills: [['jishi'], ['yiji_dangqian']], traits: ['疾行', '扰后'], treasure: { name: '彤素' } },
      { name: '张春华', heroIds: ['h29'], skills: [['shiji'], ['jixian_yuanjin']], traits: ['迂回', '地利'], treasure: { name: '仁风', affix: '机敏' } },
      { name: '孙权', heroIds: ['h30'], skills: [['kongcheng'], ['yifudangguan']], traits: ['地利', '迂回'], treasure: { name: '大将' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a1e7576752cd654a82c1f5b',
    ],
  },
  {
    id: 'img_6a3fb388_00',
    name: '刘徽·吕蒙·黄盖白板法刀',
    source: '《白板的黄盖法刀》',
    slots: [
      { name: '刘徽', heroIds: ['h814'], skills: [['shenbing_tianjiang'], ['famou']], traits: ['地利', '迂回'], treasure: { name: '徐氏匕首' } },
      { name: '吕蒙', heroIds: ['h35'], skills: [['heneishize'], ['panzhen_shanshou']], traits: ['地利', '齐射'], treasure: { name: '承影' } },
      { name: '黄盖', heroIds: ['h783'], skills: [['xianqu_tuji'], ['shiwu_xudong']], traits: ['齐射', '直射'], treasure: { name: '元戎', affix: '选锋' } },
    ],
    notes: [
      '战法/宝物/特性按攻略配图（游戏内「部队阵容」弹窗）录入，2026-11',
      '原文：https://ds.163.com/article/6a3fb388f544525bbbc6dfdd',
    ],
  },
];
