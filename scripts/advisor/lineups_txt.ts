/**
 * ⚠️ 自动生成，别手改 —— `npx tsx scripts/gen_txt_lineups.mts`
 *
 * 来源：`_scan/teams_txt.json`，即**按攻略正文读出来的队伍**。
 * 这批攻略的配图里没有「部队阵容」弹窗（多是战报/立绘/表格），
 * 但正文用文字写了完整配置，所以可能带 points / troop / 陈寿，比配图那批更全。
 */
import type { OfficialLineup } from './lineups';

export const TXT_LINEUPS: OfficialLineup[] = [
  {
    id: 'txt_6aa3eca7_01',
    name: '同心周泰（刘备·马良·周泰）',
    source: '《周泰同心队--场均两万+的输出肉盾》',
    slots: [
      { name: '刘备', heroIds: ['h16'], skills: [['zhiji_zhibi'], ['lianzhong_dingqi']], points: '全谋', troop: '重步兵', traits: ['守备', '勇毅'], treasure: { name: '大橹', affix: '济世' } },
      { name: 'XP马良', heroIds: ['h792'], skills: [['chue_wujin'], ['wuxin_lianzhan']], points: '全谋', troop: '重步兵', traits: ['守备', '勇毅'], treasure: { name: '博浪', affix: '仁心' } },
      { name: '周泰', heroIds: ['h589'], skills: [['sanjun_qichu'], ['yuzhan_yuyong']], points: '全防', troop: '长枪兵', traits: ['守备', '勇毅'], treasure: { name: '沧海', affix: '戒备' } },
    ],
    notes: [
      '原文没写站位，按加点与兵种推定：周泰全防长枪兵扛前，刘备/马良全谋重步在后',
      '原文「马良：可以用三军之众、安抚军心、重整旗鼓等战法」为下替，未收',
      '原文「特性—精谋/持重等」，精谋属陈寿非兵种特性，未收',
      '按攻略正文录入（无阵容弹窗），2026-12',
      '原文：https://m.ds.163.com/article/6aa3eca7b6e01c625a8dd285',
    ],
  },
  {
    id: 'txt_6a5124fd_01',
    name: '汉袁绍黑科技（袁绍·马超·孙坚）',
    source: '《武将志丨汉袁绍》',
    slots: [
      { name: '袁绍', heroIds: ['h6'], skills: [['xingbing_zhiji'], ['shengdi_yiqiang']], points: '全攻', treasure: { name: '彤素', affix: '英勇' } },
      { name: '马超', heroIds: ['h13'], skills: [['xiansheng_duoren'], ['chengsheng_zhuiji']] },
      { name: '孙坚', heroIds: ['h805'], skills: [['baizhan_wuqie'], ['yifudangguan']] },
    ],
    notes: [
      '原文「大营汉袁绍 / 中军群马超 / 前锋汉孙坚」',
      '袁绍 3C 汉阵营，主战法四世三公；原文「特效利刃44点（要求剩下的带非主动战法），全攻击加点」',
      '原文自我定位是「实在没队伍玩，也只能玩黑科技的娱乐队」，非主力推荐',
      '宝物原文只说「作为辅助输出时英勇词条宝物即可」，故只写彤素·英勇',
      '按攻略正文录入（无阵容弹窗），2026-12',
      '原文：https://m.ds.163.com/article/6a5124fd4fc2346c4b26072c',
    ],
  },
  {
    id: 'txt_6a146116_03',
    name: '形兵典韦（鬼吕·曹纯·典韦）',
    source: '《典韦前锋各类队伍》',
    slots: [
      { name: '吕布', heroIds: ['h479'], skills: [['sishuiguan'], ['jishi']], points: '全攻' },
      { name: '曹纯', heroIds: ['h498'], skills: [['fanji_zhence'], ['gongqi_bubei']], points: '全攻' },
      { name: '典韦', heroIds: ['h769'], skills: [['xingbing_zhiji'], ['kongcheng']], points: '全防', treasure: { name: '沧海', affix: '戒备' } },
    ],
    notes: [
      '原文「大营：鬼吕/（全攻）｜汜水关+击势 / 中军：曹纯（全攻）｜反计之策+攻其不备 / 前锋：典韦（全防）｜形兵之极+空城」',
      '原文「鬼吕/」斜杠后为空，按群吕布（辕门射戟）录入',
      '宝物「沧海戒备（核心）」是这篇给典韦队伍的通用建议',
      '按攻略正文录入（无阵容弹窗），2026-12',
      '原文：https://m.ds.163.com/article/6a1461166793b91fb5eb679c',
    ],
  },
  {
    id: 'txt_69302726_01',
    name: '断手流程昱魏智（荀彧·程昱·郭嘉·艮止版）',
    source: '《不占用战磐的顶配程昱魏智：“断手流”适配版本的底层逻辑&战法配置》',
    slots: [
      { name: '荀彧', heroIds: ['h24'], skills: [['lingwu_kongxuan'], ['shimian_maifu']], points: '10速，剩余全谋', troop: '轻骑兵', traits: ['疾行', '出奇'], treasure: { name: '游飘', affix: '筹算' } },
      { name: '程昱', heroIds: ['h787'], skills: [['huoshaolianying'], ['shiji']], points: '全谋', troop: '死士', traits: ['地利', '齐射'], treasure: { name: '博浪', affix: '艮止' } },
      { name: '郭嘉', heroIds: ['h476'], skills: [['leishi_yingji'], ['dangyangqiao']], points: '全速', troop: '轻骑兵', traits: ['疾行', '出奇'], treasure: { name: '别鸣', affix: '艮止' } },
    ],
    notes: [
      '原文「双艮止断普攻，破解版本主流」——程昱、郭嘉都带艮止词条，队伍无普攻',
      '原文平替：荀彧 令无→深谋远虑、十面→风声鹤唳；程昱 火烧→河内世泽、始计→避其锋芒；郭嘉 垒石→单骑救主、当阳桥→浑水摸鱼/妖术',
      '原文「垒石迎击」按库内正名「垒实迎击」录入',
      '按攻略正文录入（无阵容弹窗），2026-12',
      '原文：https://ds.163.com/article/6930272670d89e10177d5ae5',
    ],
  },
  {
    id: 'txt_6961065e_01',
    name: '黄忠·蜀肉核（黄忠·刘备·关银屏）',
    source: '《老当益壮，万军取首！率土之滨xp黄忠深度解析与组队攻略》',
    slots: [
      { name: '关银屏', heroIds: ['h72'], skills: [['yiji_dangqian'], ['zheji_qianggong']], points: '全攻' },
      { name: '刘备', heroIds: ['h16'], skills: [['biqi_fengmang'], ['sanjun_zhizhong']], points: '全谋' },
      { name: 'XP黄忠', heroIds: ['h810'], skills: [['shanbing_bugua'], ['bubu_weiyin']], points: '全防' },
    ],
    notes: [
      '原文「前锋：黄忠（全防加点）擅兵不寡+步步为营 / 中军：刘备（全谋加点）避其锋芒+三军之众 / 大营：关银屏（全攻加点）一骑当千+折戟强攻」',
      '本篇主题是 XP 黄忠，前锋位按 XP黄忠（万军取首）录入',
      '按攻略正文录入（无阵容弹窗），2026-12',
      '原文：https://m.ds.163.com/article/6961065eb81b7d0f17cfe8d5',
    ],
  },
  {
    id: 'txt_6961065e_02',
    name: '黄忠核爆（貂蝉·刘备·XP黄忠）',
    source: '《老当益壮，万军取首！率土之滨xp黄忠深度解析与组队攻略》',
    slots: [
      { name: 'XP黄忠', heroIds: ['h810'], skills: [['chue_wujin'], ['shiwu_xudong']], points: '全攻' },
      { name: '刘备', heroIds: ['h16'], skills: [['yaoshu'], ['sanjun_zhizhong']], points: '全谋' },
      { name: '貂蝉', heroIds: ['h337'], skills: [['biqi_fengmang'], ['heneishize']], points: '全谋' },
    ],
    notes: [
      '原文「前锋：貂蝉（全谋加点）避其锋芒+河内世泽 / 中军：刘备（全谋加点）妖术+三军之众 / 大营：XP黄忠（全攻加点）除恶务尽+势无虚动」',
      '原文未写貂蝉阵营，双减体系按群貂蝉（白楼独舞）录入',
      '按攻略正文录入（无阵容弹窗），2026-12',
      '原文：https://m.ds.163.com/article/6961065eb81b7d0f17cfe8d5',
    ],
  },
  {
    id: 'txt_69ddec3a_02',
    name: '鬼吕撸铁（鬼吕·木鹿大王·曹操）',
    source: '《令无空悬加持，鬼吕有望再登物理队巅峰！2026终极配将攻略》',
    slots: [
      { name: '吕布', heroIds: ['h479'], skills: [['yiji_dangqian'], ['jishi']], points: '全攻', troop: '长弓兵', traits: ['地利', '齐射'] },
      { name: '木鹿大王', heroIds: ['h452'], skills: [['jueshui_edi'], ['hunshui_moyu']] },
      { name: '曹操', heroIds: ['h23'], skills: [['zhanbi_duanjin'], ['gongqi_bubei']], points: '10速后全谋', troop: '重骑兵', traits: ['难测', '侧击'] },
    ],
    notes: [
      '原文「大营鬼吕：一骑当千+击势/令无空悬 / 中军木鹿大王：绝水遏敌+浑水摸鱼 / 前锋曹操：战必断金+攻其不备」',
      '原文阵容四「吕木操黑科技」是同一套三将、战法略异，已合并进本队',
      '兵种特性取自原文「鬼吕：长弓兵种，特性地利+齐射 … 曹操：重骑兵，特性难测+侧击」',
      '按攻略正文录入（无阵容弹窗），2026-12',
      '原文：https://ds.163.com/article/69ddec3a9a576940c5891b53',
    ],
  },
  {
    id: 'txt_69ddec3a_03',
    name: '魏延鬼神刀（鬼吕·魏延·曹操）',
    source: '《令无空悬加持，鬼吕有望再登物理队巅峰！2026终极配将攻略》',
    slots: [
      { name: '吕布', heroIds: ['h479'], skills: [['lingwu_kongxuan'], ['sishuiguan']] },
      { name: '魏延', heroIds: ['h649'], skills: [['zhanbi_duanjin'], ['panzhen_shanshou']] },
      { name: '曹操', heroIds: ['h23'], skills: [['shenbing_tianjiang'], ['dashang_sanjun']] },
    ],
    notes: [
      '原文「大营鬼吕：令无空悬+汜水关 / 中军魏延：战必断金+磐阵善守 / 前锋曹操：神兵天降+大赏三军」',
      '原文「鬼吕、曹操至少3红以上，魏延满红最佳，低红玩家不建议尝试」',
      '按攻略正文录入（无阵容弹窗），2026-12',
      '原文：https://ds.163.com/article/69ddec3a9a576940c5891b53',
    ],
  },
  {
    id: 'txt_69ddec3a_05',
    name: '鬼吕·冯嫽·典韦（物理克星）',
    source: '《令无空悬加持，鬼吕有望再登物理队巅峰！2026终极配将攻略》',
    slots: [
      { name: '吕布', heroIds: ['h479'], skills: [['lingwu_kongxuan'], ['jishi']] },
      { name: '冯嫽', heroIds: ['h812'], skills: [['hezong_lianheng'], ['zhengshi_zhibian']] },
      { name: '典韦', heroIds: ['h769'], skills: [['baizhan_wuqie'], ['yifudangguan']] },
    ],
    notes: [
      '原文「大营鬼吕：令无空悬+击势 / 中军冯嫽：合纵连横+正始之变 / 前锋典韦：百战无怯+一夫当关」',
      '原文「稳吃豹纹刀、三马队等物理队；对抗法系较乏力」',
      '按攻略正文录入（无阵容弹窗），2026-12',
      '原文：https://ds.163.com/article/69ddec3a9a576940c5891b53',
    ],
  },
  {
    id: 'txt_6a9e7c9d_01',
    name: '袁术·司马炎·典韦（双承伤 T0）',
    source: '《袁术+典韦，双承伤体系的最优解》',
    slots: [
      { name: '司马炎', heroIds: ['h703'], skills: [['jiuzhan_shumou'], ['biqi_fengmang']], points: '全谋', troop: '长弓兵', traits: ['地利', '迂回'] },
      { name: '袁术', heroIds: ['h790'], skills: [['shengdi_yiqiang'], ['hezong_lianheng']], points: '全防', troop: '禁卫', traits: ['守备', '勇毅'] },
      { name: '典韦', heroIds: ['h769'], skills: [['baizhan_wuqie'], ['yuzhan_yuyong']], points: '全防', troop: '禁卫', traits: ['守备', '利刃'] },
    ],
    notes: [
      '原文「T0综合：袁术（中军）+司马炎（大营）+典韦（前锋）」',
      '原文「司马炎：【久战熟谋】/【三军之众】+【避其锋芒】」，取前者',
      '原文「兵种：典韦禁卫（守备+利刃），袁术禁卫（守备+勇毅），司马炎长弓（地利+迂回）」',
      '按攻略正文录入（无阵容弹窗），2026-12',
      '原文：https://m.ds.163.com/article/6a9e7c9d2c44754f374a45cf',
    ],
  },
  {
    id: 'txt_6a9e7c9d_04',
    name: '黄月英·卫瓘·典韦（平民双承伤）',
    source: '《袁术+典韦，双承伤体系的最优解》',
    slots: [
      { name: '黄月英', heroIds: ['h20'], skills: [['wuxin_lianzhan'], ['biqi_fengmang']], points: '全谋' },
      { name: '卫瓘', heroIds: ['h707'], skills: [['hezong_lianheng'], ['xuanquan_erdong']], points: '全谋' },
      { name: '典韦', heroIds: ['h769'], skills: [['baizhan_wuqie'], ['yuzhan_yuyong']], points: '全防' },
    ],
    notes: [
      '原文「平民T1：黄月英（大营）+卫瓘（中军）+典韦（前锋）」',
      '原文「典韦：【百战无怯】+【愈战愈勇】（或一夫当关）」，取前者',
      '原文「刚需战法：合纵连横、百战无怯，缺一个强度断崖式下跌」',
      '按攻略正文录入（无阵容弹窗），2026-12',
      '原文：https://m.ds.163.com/article/6a9e7c9d2c44754f374a45cf',
    ],
  },
  {
    id: 'txt_69731ed5_01',
    name: '懿统队（庞统·晋司马懿·司马炎）',
    source: '《现版本T0天花板！懿统队横扫战场无对手》',
    slots: [
      { name: '庞统', heroIds: ['h477'], skills: [], points: '全谋', troop: '弩兵', traits: ['地利', '齐射'], treasure: { name: '游飘', affix: '筹算' } },
      { name: '晋司马懿', heroIds: ['h807'], skills: [['wuxin_lianzhan'], ['jiuzhan_shumou']], points: '全谋', troop: '白衣死士', traits: ['文韬', '守备'], treasure: { name: '别鸣', affix: '艮止' } },
      { name: '司马炎', heroIds: ['h703'], skills: [], points: '全谋', troop: '禁卫', traits: ['勇毅', '守备'], treasure: { name: '博浪', affix: '仁心' } },
    ],
    notes: [
      '庞统、司马炎的战法原文未给，留空交 L2 兜底；晋司马懿【无心恋战】+【久战熟谋】',
      '司马懿宝物原文「仁风天资或别铭艮止」——仁风无天资档，取别鸣艮止；「文涛」为官方特性「文韬」笔误',
      '司马炎可下替刘备（原文「没有司马炎？刘备也能替！」）',
      '按攻略正文录入（无阵容弹窗），2026-12',
      '原文：https://m.ds.163.com/article/69731ed507a8752508e936e3',
    ],
  },
  {
    id: 'txt_69ad3946_01',
    name: '变种乔布斯（司马师·小乔·冯嫽）',
    source: '《S1必看！司马徽&冯嫽超强搭配思路》',
    slots: [
      { name: '司马师', heroIds: ['h701'], skills: [['sanshu_qimou'], ['fengsheng_heli']] },
      { name: '小乔', heroIds: ['h687'], skills: [['yanfen_jizhen'], ['luolei']] },
      { name: '冯嫽', heroIds: ['h812'], skills: [['kongcheng', 'zhanbi_duanjin'], ['mizhen']] },
    ],
    notes: [
      '站位按原文罗列顺序（从上到下 = 大营/中军/前锋），原文未显式写站位',
      '「大火」= 焰焚箕轸（2026-11-30 用户确认口径）',
      '原文提示：冯嫽与【无心恋战】、群貂蝉等敌方指挥降伤冲突',
      '「空城/战必断金」为二选一，落为平替',
      '按攻略正文录入（无阵容弹窗），2026-12',
      '原文：https://m.ds.163.com/article/69ad3946',
    ],
  },
  {
    id: 'txt_69ad3946_02',
    name: '冯嫽变种魏智（荀彧·贾诩·冯嫽）',
    source: '《S1必看！司马徽&冯嫽超强搭配思路》',
    slots: [
      { name: '荀彧', heroIds: ['h24'], skills: [['zhongmou_buxie'], ['chuge_siqi']] },
      { name: '贾诩', heroIds: ['h618'], skills: [['famou'], ['zhanbi_duanjin']] },
      { name: '冯嫽', heroIds: ['h812'], skills: [['mizhen'], ['luolei']] },
    ],
    notes: [
      '站位按原文罗列顺序（从上到下 = 大营/中军/前锋），原文未显式写站位',
      '「大火」= 焰焚箕轸（2026-11-30 用户确认口径）',
      '原文提示：冯嫽与【无心恋战】、群貂蝉等敌方指挥降伤冲突',
      '按攻略正文录入（无阵容弹窗），2026-12',
      '原文：https://m.ds.163.com/article/69ad3946',
    ],
  },
  {
    id: 'txt_69ad3946_03',
    name: '冯嫽周泰肉步（冯嫽·刘备·周泰）',
    source: '《S1必看！司马徽&冯嫽超强搭配思路》',
    slots: [
      { name: '冯嫽', heroIds: ['h812'], skills: [['biqi_fengmang'], ['yuanjun_mice']] },
      { name: '刘备', heroIds: ['h16'], skills: [['bubu_weiyin'], ['yaoshu']] },
      { name: '周泰', heroIds: ['h589'], skills: [['shanbing_bugua'], ['jianruo_gongmei']] },
    ],
    notes: [
      '站位按原文罗列顺序（从上到下 = 大营/中军/前锋），原文未显式写站位',
      '「大火」= 焰焚箕轸（2026-11-30 用户确认口径）',
      '原文提示：冯嫽与【无心恋战】、群貂蝉等敌方指挥降伤冲突',
      '按攻略正文录入（无阵容弹窗），2026-12',
      '原文：https://m.ds.163.com/article/69ad3946',
    ],
  },
  {
    id: 'txt_69ad3946_04',
    name: '司马徽乐进肉步（司马徽·刘备·乐进）',
    source: '《S1必看！司马徽&冯嫽超强搭配思路》',
    slots: [
      { name: '司马徽', heroIds: ['h811'], skills: [['chuge_siqi'], ['yuanjun_mice']] },
      { name: '刘备', heroIds: ['h16'], skills: [['bubu_weiyin'], ['yaoshu']] },
      { name: '乐进', heroIds: ['h685'], skills: [['baizhan_wuqie'], ['baizhan_jingbing']] },
    ],
    notes: [
      '站位按原文罗列顺序（从上到下 = 大营/中军/前锋），原文未显式写站位',
      '「大火」= 焰焚箕轸（2026-11-30 用户确认口径）',
      '原文提示：冯嫽与【无心恋战】、群貂蝉等敌方指挥降伤冲突',
      '乐进第一格「百战」按百战无怯落（第二格原文已明写百战精兵，两者是不同战法）',
      '按攻略正文录入（无阵容弹窗），2026-12',
      '原文：https://m.ds.163.com/article/69ad3946',
    ],
  },
  {
    id: 'txt_69ad3946_05',
    name: '司马徽网红队（赵云·张机·司马徽）',
    source: '《S1必看！司马徽&冯嫽超强搭配思路》',
    slots: [
      { name: '赵云', heroIds: ['h21'], skills: [['jishi'], ['jifeng_ershi']], fallbacks: [{ name: '甘宁', heroIds: ['h34'] }] },
      { name: '张机', heroIds: ['h526'], skills: [['yanfen_jizhen'], ['wuxin_lianzhan']] },
      { name: '司马徽', heroIds: ['h811'], skills: [['yuanjun_mice'], ['bingwu_changshi']] },
    ],
    notes: [
      '站位按原文罗列顺序（从上到下 = 大营/中军/前锋），原文未显式写站位',
      '「大火」= 焰焚箕轸（2026-11-30 用户确认口径）',
      '原文提示：冯嫽与【无心恋战】、群貂蝉等敌方指挥降伤冲突',
      '大营原文「赵云/甘宁」二选一，主候选赵云，甘宁进下替',
      '按攻略正文录入（无阵容弹窗），2026-12',
      '原文：https://m.ds.163.com/article/69ad3946',
    ],
  },
  {
    id: 'txt_69ad3946_06',
    name: '司马徽流氓队（赵云·司马徽·孙权）',
    source: '《S1必看！司马徽&冯嫽超强搭配思路》',
    slots: [
      { name: '赵云', heroIds: ['h21'], skills: [['yiji_dangqian'], ['jishi']] },
      { name: '司马徽', heroIds: ['h811'], skills: [['yuanjun_mice'], ['zhanbi_duanjin']] },
      { name: '孙权', heroIds: ['h30'], skills: [['shiji'], ['hunshui_moyu']] },
    ],
    notes: [
      '站位按原文罗列顺序（从上到下 = 大营/中军/前锋），原文未显式写站位',
      '「大火」= 焰焚箕轸（2026-11-30 用户确认口径）',
      '原文提示：冯嫽与【无心恋战】、群貂蝉等敌方指挥降伤冲突',
      '按攻略正文录入（无阵容弹窗），2026-12',
      '原文：https://m.ds.163.com/article/69ad3946',
    ],
  },
  {
    id: 'txt_69ad3946_07',
    name: '司马徽飞天王八（司马徽·刘备·典韦）',
    source: '《S1必看！司马徽&冯嫽超强搭配思路》',
    slots: [
      { name: '司马徽', heroIds: ['h811'], skills: [['sanjun_zhizhong'], ['biqi_fengmang']] },
      { name: '刘备', heroIds: ['h16'], skills: [['hezong_lianheng'], ['bairen']] },
      { name: '典韦', heroIds: ['h769'], skills: [['baizhan_wuqie'], ['yiyou_dailai']] },
    ],
    notes: [
      '站位按原文罗列顺序（从上到下 = 大营/中军/前锋），原文未显式写站位',
      '「大火」= 焰焚箕轸（2026-11-30 用户确认口径）',
      '原文提示：冯嫽与【无心恋战】、群貂蝉等敌方指挥降伤冲突',
      '按攻略正文录入（无阵容弹窗），2026-12',
      '原文：https://m.ds.163.com/article/69ad3946',
    ],
  },
];
