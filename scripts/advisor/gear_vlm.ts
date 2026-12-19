/**
 * ⚠️ 由 npm run teams:gear:vlm（scripts/fill_gear_vlm.mts build）生成，别手改。
 * OCR 识图层：攻略配置截图里抽出来的「加点/兵种/特性/宝物/陈寿」，key = `${lineupId}#${槽位}`。
 * 优先级最低（手写 > gear_auto 文本 > gear_blocks 分块 > 本层），只补前面都空着的格。
 * 每个条目都过词表白名单 + 同文章同将冲突检测 + 多队共文队友锚定；认不准的不进来。
 */
import type { GearAuto } from './gear_auto';

export const GEAR_VLM: Record<string, GearAuto> = {
 "yuanshu_liubei_dianwei#1": {
  "traits": [
   "守备",
   "勇毅"
  ],
  "treasure": {
   "name": "博浪"
  }
 },
 "wangyi_fadao#0": {
  "traits": [
   "地利",
   "齐射"
  ],
  "treasure": {
   "name": "元戎"
  }
 },
 "wangyi_fadao#1": {
  "traits": [
   "地利",
   "齐射"
  ]
 },
 "wangyi_fadao#2": {
  "traits": [
   "难测",
   "出奇"
  ],
  "treasure": {
   "name": "大将"
  }
 },
 "pangzhangyu#1": {
  "traits": [
   "迂回",
   "地利"
  ],
  "treasure": {
   "name": "游飘"
  }
 },
 "pangzhangyu#2": {
  "traits": [
   "迂回",
   "地利"
  ],
  "treasure": {
   "name": "仁风"
  }
 },
 "baowendao#0": {
  "traits": [
   "疾行",
   "出奇"
  ],
  "treasure": {
   "name": "屈卢"
  }
 },
 "baowendao#1": {
  "traits": [
   "出奇",
   "疾行"
  ]
 },
 "baowendao#2": {
  "traits": [
   "疾行",
   "出奇"
  ]
 },
 "chengyu_weizhi#0": {
  "traits": [
   "扰后",
   "疾行"
  ],
  "treasure": {
   "name": "游飘"
  }
 },
 "chengyu_weizhi#1": {
  "traits": [
   "迂回",
   "地利"
  ],
  "treasure": {
   "name": "游飘"
  }
 },
 "chengyu_weizhi#2": {
  "traits": [
   "疾行",
   "出奇"
  ],
  "treasure": {
   "name": "仁风"
  }
 },
 "guilv_liumang#1": {
  "traits": [
   "迂回",
   "地利"
  ]
 },
 "guilv_liumang#2": {
  "traits": [
   "迂回",
   "地利"
  ],
  "treasure": {
   "name": "仁风"
  }
 },
 "guilv_liumang_zhenluo#1": {
  "points": "全谋",
  "troop": "禁卫",
  "traits": [
   "迂回",
   "地利"
  ]
 },
 "guilv_liumang_zhenluo#2": {
  "points": "全谋",
  "troop": "禁卫",
  "traits": [
   "地利",
   "迂回"
  ]
 },
 "wugong_heyi#0": {
  "traits": [
   "地利",
   "齐射"
  ]
 },
 "wugong_heyi#1": {
  "traits": [
   "迂回",
   "地利"
  ]
 },
 "wugong_heyi#2": {
  "traits": [
   "地利",
   "齐射"
  ]
 },
 "weizhi_zhanpan#0": {
  "treasure": {
   "name": "游飘"
  }
 },
 "weizhi_zhanpan#1": {
  "treasure": {
   "name": "游飘"
  }
 },
 "weizhi_zhanpan#2": {
  "treasure": {
   "name": "仁风"
  }
 },
 "taijian_wangyun#0": {
  "traits": [
   "地利"
  ]
 },
 "taijian_wangyun#1": {
  "traits": [
   "地利"
  ]
 },
 "taijian_wangyun#2": {
  "traits": [
   "地利"
  ]
 },
 "taijian_zhangjiao#0": {
  "traits": [
   "地利"
  ]
 },
 "taijian_zhangjiao#1": {
  "traits": [
   "地利"
  ]
 },
 "taijian_zhangjiao#2": {
  "traits": [
   "地利"
  ]
 },
 "taijian_liru#0": {
  "treasure": {
   "name": "环首刀"
  }
 },
 "taijian_liru#1": {
  "treasure": {
   "name": "白羽扇"
  }
 },
 "taijian_liru#2": {
  "treasure": {
   "name": "聚头扇"
  }
 },
 "weizhi_chengyu_zhanpan#0": {
  "traits": [
   "扰后",
   "疾行"
  ],
  "treasure": {
   "name": "铭鸿"
  }
 },
 "weizhi_chengyu_zhanpan#1": {
  "traits": [
   "迂回",
   "地利"
  ],
  "treasure": {
   "name": "仁风"
  }
 },
 "weizhi_chengyu_zhanpan#2": {
  "traits": [
   "出奇",
   "疾行"
  ],
  "treasure": {
   "name": "别鸣"
  }
 },
 "xingbing_dasunji#0": {
  "traits": [
   "地利",
   "迂回"
  ],
  "treasure": {
   "name": "博浪",
   "affix": "机敏"
  }
 },
 "xingbing_dasunji#1": {
  "traits": [
   "疾行",
   "扰后"
  ],
  "treasure": {
   "name": "仁风",
   "affix": "坚忍"
  }
 },
 "xingbing_dasunji#2": {
  "traits": [
   "守备",
   "勇毅"
  ],
  "treasure": {
   "name": "博浪",
   "affix": "惑言"
  }
 },
 "roubu_yanyan#0": {
  "traits": [
   "列阵"
  ],
  "treasure": {
   "name": "彤素",
   "affix": "骁锐"
  }
 },
 "roubu_yanyan#1": {
  "traits": [
   "地利",
   "迂回"
  ],
  "treasure": {
   "name": "博浪",
   "affix": "仁心"
  }
 },
 "roubu_yanyan#2": {
  "traits": [
   "出奇",
   "难测"
  ],
  "treasure": {
   "name": "大将",
   "affix": "稳固"
  }
 },
 "caidao_zandao#0": {
  "troop": "轻骑兵",
  "traits": [
   "疾行"
  ],
  "treasure": {
   "name": "悬翦"
  }
 },
 "caidao_zandao#1": {
  "troop": "轻骑兵",
  "traits": [
   "出奇",
   "疾行"
  ],
  "treasure": {
   "name": "仁风"
  }
 },
 "caidao_zandao#2": {
  "troop": "轻骑兵",
  "traits": [
   "难测"
  ]
 },
 "sanma#0": {
  "traits": [
   "出奇",
   "疾行"
  ],
  "treasure": {
   "name": "悬翦"
  }
 },
 "sanma#1": {
  "traits": [
   "出奇",
   "疾行"
  ],
  "treasure": {
   "name": "八楞镔铁锤"
  }
 },
 "sanma#2": {
  "traits": [
   "出奇",
   "疾行"
  ],
  "treasure": {
   "name": "大柯斧"
  }
 },
 "roubu_pangtong#0": {
  "troop": "弩兵",
  "treasure": {
   "name": "游飘"
  }
 },
 "roubu_pangtong#1": {
  "treasure": {
   "name": "博浪"
  }
 },
 "roubu_dongzhuo#0": {
  "troop": "重步兵",
  "traits": [
   "守备",
   "勇毅"
  ],
  "treasure": {
   "name": "承影"
  }
 },
 "roubu_dongzhuo#1": {
  "troop": "重步兵",
  "traits": [
   "守备",
   "勇毅"
  ]
 },
 "roubu_dongzhuo#2": {
  "troop": "禁卫",
  "traits": [
   "守备",
   "勇毅"
  ]
 },
 "xingbing_huaxiong#0": {
  "traits": [
   "齐射",
   "地利"
  ],
  "treasure": {
   "name": "游飘"
  }
 },
 "xingbing_huaxiong#1": {
  "traits": [
   "扰后",
   "挫锐"
  ],
  "treasure": {
   "name": "真刚"
  }
 },
 "xingbing_huaxiong#2": {
  "traits": [
   "利刃",
   "勇毅"
  ]
 },
 "fadao_yuanshao#0": {
  "troop": "长弓兵",
  "traits": [
   "齐射",
   "散射"
  ]
 },
 "fadao_yuanshao#1": {
  "points": "全谋",
  "troop": "死士",
  "traits": [
   "齐射",
   "地利"
  ]
 },
 "fadao_yuanshao#2": {
  "points": "全攻",
  "troop": "长枪兵",
  "traits": [
   "利刃",
   "勇毅"
  ]
 },
 "wugong_huanggai#0": {
  "traits": [
   "地利",
   "迂回"
  ]
 },
 "wugong_huanggai#1": {
  "traits": [
   "地利",
   "齐射"
  ],
  "treasure": {
   "name": "承影",
   "affix": "天资"
  }
 },
 "wugong_huanggai#2": {
  "traits": [
   "齐射",
   "直射"
  ],
  "treasure": {
   "name": "元戎",
   "affix": "选锋"
  }
 },
 "y2026_baizhan_yuanshu#0": {
  "traits": [
   "守备",
   "勇毅"
  ],
  "treasure": {
   "name": "博浪"
  }
 },
 "y2026_baizhan_yuanshu#1": {
  "traits": [
   "地利",
   "迂回"
  ],
  "treasure": {
   "name": "博浪"
  }
 },
 "y2026_leishi_pangliuma#1": {
  "traits": [
   "勇毅",
   "守备"
  ]
 },
 "y2026_gongqi_sancao#0": {
  "traits": [
   "挫锐",
   "扰后"
  ],
  "treasure": {
   "name": "彤素",
   "affix": "英勇"
  }
 },
 "y2026_gongqi_sancao#2": {
  "traits": [
   "出奇",
   "难测"
  ]
 },
 "y2026_shenshang_liuhui#0": {
  "traits": [
   "迂回",
   "地利"
  ],
  "treasure": {
   "name": "乌号"
  }
 },
 "y2026_shenshang_liuhui#1": {
  "traits": [
   "齐射",
   "地利"
  ]
 },
 "y2026_shenshang_liuhui#2": {
  "traits": [
   "齐射",
   "直射"
  ],
  "treasure": {
   "name": "元戎"
  }
 },
 "y2026_baizhan_lejin#0": {
  "treasure": {
   "name": "博浪"
  }
 },
 "y2026_baizhan_lejin#1": {
  "treasure": {
   "name": "博浪"
  }
 },
 "y2602_simayi_fadao_zhudong_xunyu#2": {
  "traits": [
   "地利",
   "齐射"
  ]
 },
 "y2602_simayi_fadao_zhudong_caocao#2": {
  "traits": [
   "难测",
   "出奇"
  ],
  "treasure": {
   "name": "仁风",
   "affix": "灵动"
  }
 },
 "y2602_simayi_fadao_wangyi_caocao#0": {
  "traits": [
   "齐射",
   "地利"
  ],
  "treasure": {
   "name": "元戎"
  }
 },
 "y2602_simayi_fadao_wangyi_caocao#2": {
  "traits": [
   "难测",
   "出奇"
  ],
  "treasure": {
   "name": "仁风",
   "affix": "灵动"
  }
 },
 "y2602_simayi_fadao_wangyi_zhangliao#0": {
  "traits": [
   "齐射",
   "地利"
  ],
  "treasure": {
   "name": "元戎"
  }
 },
 "y2602_simayi_fadao_wangyi_zhangliao#2": {
  "traits": [
   "出奇",
   "难测"
  ],
  "treasure": {
   "name": "仁风"
  }
 },
 "y2602_simayi_fadao_wangyi_caopi#0": {
  "traits": [
   "齐射",
   "地利"
  ],
  "treasure": {
   "name": "元戎"
  }
 },
 "y2602_simayi_fadao_huangfu#0": {
  "traits": [
   "文韬",
   "利刃"
  ],
  "treasure": {
   "name": "钜黍",
   "affix": "骁锐"
  }
 },
 "y2602_simayi_fadao_huangfu#2": {
  "traits": [
   "地利",
   "齐射"
  ]
 },
 "y2602_simayi_fadao_weijia_zhu#0": {
  "traits": [
   "地利",
   "齐射"
  ],
  "treasure": {
   "name": "游飘",
   "affix": "天资"
  }
 },
 "y2602_simayi_fadao_weijia_zhu#2": {
  "traits": [
   "地利",
   "齐射"
  ]
 },
 "y2602_simayi_leishi_pangliuma#0": {
  "traits": [
   "列阵",
   "文韬"
  ]
 },
 "y2602_simayi_leishi_pangliuma#1": {
  "traits": [
   "守备",
   "勇毅"
  ],
  "treasure": {
   "name": "博浪",
   "affix": "仁心"
  }
 },
 "y2602_simayi_leishi_daqiao_zhangji#0": {
  "traits": [
   "文韬",
   "列阵"
  ],
  "treasure": {
   "name": "游飘",
   "affix": "筹算"
  }
 },
 "y2602_simayi_leishi_daqiao_zhangji#1": {
  "traits": [
   "地利",
   "迂回"
  ],
  "treasure": {
   "name": "博浪",
   "affix": "仁心"
  }
 },
 "y2602_simayi_weizhi_weijia#1": {
  "traits": [
   "地利",
   "齐射"
  ],
  "treasure": {
   "name": "游飘",
   "affix": "天资"
  }
 },
 "y2602_simayi_jinbu#1": {
  "traits": [
   "文韬",
   "守备"
  ]
 },
 "y2602_simayi_jinbu#2": {
  "traits": [
   "文韬",
   "守备"
  ]
 },
 "y2602_simayi_pangtong_chengyu#0": {
  "traits": [
   "列阵",
   "文韬"
  ]
 },
 "img_6a1d4b15_01#0": {
  "traits": [
   "疾行",
   "扰后"
  ],
  "treasure": {
   "name": "元戎",
   "affix": "骁锐"
  }
 },
 "img_6a1d4b15_04#2": {
  "traits": [
   "齐射",
   "直射"
  ]
 },
 "img_6a1d4b15_05#2": {
  "traits": [
   "齐射",
   "直射"
  ]
 },
 "img_6a1d4b15_11#0": {
  "treasure": {
   "name": "彤素",
   "affix": "英勇"
  }
 },
 "img_6a1d4b15_14#0": {
  "treasure": {
   "name": "彤素",
   "affix": "英勇"
  }
 },
 "img_6a3fd3a0_02#0": {
  "troop": "轻骑兵"
 },
 "img_6a3fd3a0_02#1": {
  "traits": [
   "守备",
   "勇毅"
  ],
  "treasure": {
   "name": "徐氏匕首",
   "affix": "天资"
  }
 },
 "img_6a3fd3a0_02#2": {
  "traits": [
   "地利",
   "散射"
  ],
  "treasure": {
   "name": "大将",
   "affix": "灵动"
  }
 },
 "img_6a3fd3a0_04#0": {
  "troop": "轻骑兵"
 },
 "img_6a3fd3a0_04#1": {
  "traits": [
   "守备",
   "勇毅"
  ],
  "treasure": {
   "name": "徐氏匕首",
   "affix": "天资"
  }
 },
 "img_69469596_10#0": {
  "traits": [
   "疾行",
   "扰后"
  ],
  "treasure": {
   "name": "钜黍"
  }
 },
 "img_69469596_10#1": {
  "traits": [
   "难测",
   "疾行"
  ]
 },
 "img_69469596_10#2": {
  "treasure": {
   "name": "大将"
  }
 },
 "img_69469596_11#0": {
  "traits": [
   "齐射"
  ],
  "treasure": {
   "name": "屈卢"
  }
 },
 "img_69469596_11#1": {
  "traits": [
   "难测",
   "疾行"
  ]
 },
 "img_69469596_11#2": {
  "treasure": {
   "name": "大将"
  }
 },
 "img_69469596_07#0": {
  "troop": "轻骑兵",
  "traits": [
   "扰后",
   "挫锐"
  ],
  "treasure": {
   "name": "游飘",
   "affix": "筹算"
  }
 },
 "img_69469596_07#1": {
  "traits": [
   "地利",
   "迂回"
  ],
  "treasure": {
   "name": "游飘",
   "affix": "天资"
  }
 },
 "img_69469596_07#2": {
  "traits": [
   "疾行",
   "出奇"
  ],
  "treasure": {
   "name": "仁风",
   "affix": "坚忍"
  }
 },
 "img_6914e8df_02#0": {
  "treasure": {
   "name": "元戎",
   "affix": "天资"
  }
 },
 "img_6914e8df_02#1": {
  "treasure": {
   "name": "别鸣",
   "affix": "艮止"
  }
 },
 "img_6914e8df_02#2": {
  "treasure": {
   "name": "别鸣",
   "affix": "灵动"
  }
 },
 "img_693b0cee_00#0": {
  "traits": [
   "扰后",
   "疾行"
  ],
  "treasure": {
   "name": "游飘"
  }
 },
 "img_693b0cee_00#1": {
  "traits": [
   "迂回",
   "地利"
  ],
  "treasure": {
   "name": "博浪"
  }
 },
 "img_693b0cee_00#2": {
  "traits": [
   "出奇",
   "疾行"
  ],
  "treasure": {
   "name": "别鸣"
  }
 },
 "img_6a132dda_05#1": {
  "traits": [
   "守备",
   "勇毅"
  ]
 },
 "img_6a132dda_05#2": {
  "traits": [
   "齐射",
   "直射"
  ],
  "treasure": {
   "name": "元戎"
  }
 },
 "img_6a132dda_06#1": {
  "traits": [
   "守备",
   "勇毅"
  ]
 },
 "img_6a132dda_07#2": {
  "traits": [
   "难测",
   "出奇"
  ],
  "treasure": {
   "name": "大将"
  }
 },
 "img_6a132dda_09#0": {
  "traits": [
   "迂回",
   "地利"
  ],
  "treasure": {
   "name": "真刚",
   "affix": "英勇"
  }
 },
 "img_6a132dda_09#2": {
  "traits": [
   "难测",
   "出奇"
  ],
  "treasure": {
   "name": "乌号",
   "affix": "天资"
  }
 },
 "img_6a132dda_10#0": {
  "traits": [
   "齐射",
   "地利"
  ],
  "treasure": {
   "name": "元戎"
  }
 },
 "img_6a132dda_10#2": {
  "traits": [
   "难测",
   "出奇"
  ],
  "treasure": {
   "name": "大将"
  }
 },
 "img_6a132dda_11#0": {
  "traits": [
   "列阵",
   "勇毅"
  ]
 },
 "img_6a132dda_13#0": {
  "treasure": {
   "name": "承影"
  }
 },
 "img_6a132dda_14#0": {
  "traits": [
   "齐射",
   "地利"
  ],
  "treasure": {
   "name": "元戎"
  }
 },
 "img_6a132dda_14#2": {
  "traits": [
   "出奇",
   "难测"
  ],
  "treasure": {
   "name": "大将"
  }
 },
 "img_6a132dda_15#0": {
  "traits": [
   "利刃",
   "勇毅"
  ],
  "treasure": {
   "name": "钜黍",
   "affix": "天资"
  }
 },
 "img_6a132dda_16#0": {
  "traits": [
   "地利",
   "齐射"
  ]
 },
 "img_6a6f4180_08#1": {
  "traits": [
   "地利",
   "迂回"
  ],
  "treasure": {
   "name": "承影",
   "affix": "天资"
  }
 },
 "img_69241dd7_01#0": {
  "traits": [
   "齐射",
   "地利"
  ],
  "treasure": {
   "name": "彤素",
   "affix": "英勇"
  }
 },
 "img_69241dd7_01#1": {
  "traits": [
   "守备"
  ],
  "treasure": {
   "name": "棕竹扇",
   "affix": "灵动"
  }
 },
 "img_69241dd7_01#2": {
  "treasure": {
   "name": "博浪",
   "affix": "仁心"
  }
 },
 "img_69241dd7_03#1": {
  "treasure": {
   "name": "别鸣"
  }
 },
 "img_69241dd7_03#2": {
  "treasure": {
   "name": "博浪"
  }
 },
 "img_69241dd7_05#0": {
  "traits": [
   "守备",
   "勇毅"
  ],
  "treasure": {
   "name": "仁风",
   "affix": "清毅"
  }
 },
 "img_69241dd7_05#1": {
  "traits": [
   "守备",
   "勇毅"
  ],
  "treasure": {
   "name": "博浪"
  }
 },
 "img_69241dd7_05#2": {
  "traits": [
   "勇毅",
   "文韬"
  ],
  "treasure": {
   "name": "博浪",
   "affix": "仁心"
  }
 },
 "img_69241dd7_07#2": {
  "traits": [
   "勇毅",
   "文韬"
  ],
  "treasure": {
   "name": "博浪",
   "affix": "仁心"
  }
 },
 "img_69241dd7_09#0": {
  "treasure": {
   "name": "彤素"
  }
 },
 "img_69241dd7_09#1": {
  "treasure": {
   "name": "屈卢"
  }
 },
 "img_69241dd7_09#2": {
  "treasure": {
   "name": "钜黍"
  }
 },
 "img_69241dd7_11#2": {
  "treasure": {
   "name": "博浪"
  }
 },
 "img_69241dd7_13#1": {
  "treasure": {
   "name": "游飘"
  }
 },
 "img_69241dd7_19#0": {
  "treasure": {
   "name": "游飘"
  }
 },
 "img_69241dd7_23#1": {
  "treasure": {
   "name": "博浪",
   "affix": "仁心"
  }
 },
 "img_69241dd7_23#2": {
  "traits": [
   "列阵",
   "勇毅"
  ],
  "treasure": {
   "name": "博浪",
   "affix": "坚忍"
  }
 },
 "img_6a66f50a_02#0": {
  "traits": [
   "地利",
   "迂回"
  ],
  "treasure": {
   "name": "承影"
  }
 },
 "img_6a66f50a_02#1": {
  "traits": [
   "守备",
   "列阵"
  ],
  "treasure": {
   "name": "游飘"
  }
 },
 "img_6a66f50a_02#2": {
  "traits": [
   "直射",
   "齐射"
  ],
  "treasure": {
   "name": "元戎"
  }
 },
 "img_6a66f50a_05#0": {
  "traits": [
   "疾行",
   "扰后"
  ],
  "treasure": {
   "name": "彤素",
   "affix": "英勇"
  }
 },
 "img_6a66f50a_05#1": {
  "traits": [
   "疾行",
   "难测"
  ],
  "treasure": {
   "name": "仁风",
   "affix": "灵动"
  }
 },
 "img_6a66f50a_05#2": {
  "traits": [
   "难测",
   "出奇"
  ],
  "treasure": {
   "name": "大将",
   "affix": "稳固"
  }
 },
 "img_6a66f50a_06#0": {
  "traits": [
   "地利",
   "迂回"
  ],
  "treasure": {
   "name": "彤素",
   "affix": "英勇"
  }
 },
 "img_6a66f50a_06#1": {
  "traits": [
   "守备",
   "勇毅"
  ],
  "treasure": {
   "name": "博浪",
   "affix": "艮止"
  }
 },
 "img_6a66f50a_06#2": {
  "traits": [
   "地利",
   "迂回"
  ],
  "treasure": {
   "name": "博浪",
   "affix": "仁心"
  }
 },
 "img_6a66f50a_10#0": {
  "traits": [
   "扰后",
   "挫锐"
  ],
  "treasure": {
   "name": "游飘"
  }
 },
 "img_6a66f50a_10#1": {
  "traits": [
   "守备",
   "勇毅"
  ]
 },
 "img_6a66f50a_10#2": {
  "traits": [
   "守备",
   "勇毅"
  ],
  "treasure": {
   "name": "承影"
  }
 },
 "img_6aa3651f_00#0": {
  "traits": [
   "地利",
   "齐射"
  ],
  "treasure": {
   "name": "彤素",
   "affix": "英勇"
  }
 },
 "img_6aa3651f_00#1": {
  "troop": "弩兵",
  "traits": [
   "地利",
   "迂回"
  ],
  "treasure": {
   "name": "博浪"
  }
 },
 "img_6aa3651f_00#2": {
  "traits": [
   "守备",
   "勇毅"
  ]
 },
 "img_6aa3651f_09#0": {
  "traits": [
   "地利",
   "散射"
  ]
 },
 "img_6aa3651f_20#1": {
  "traits": [
   "利刃",
   "守备"
  ],
  "treasure": {
   "name": "钜黍",
   "affix": "天资"
  }
 },
 "img_6aa3651f_21#0": {
  "traits": [
   "疾行",
   "扰后"
  ],
  "treasure": {
   "name": "别鸣"
  }
 },
 "img_6aa3651f_21#1": {
  "troop": "禁卫",
  "traits": [
   "守备",
   "勇毅"
  ]
 },
 "img_6aa3651f_21#2": {
  "traits": [
   "守备",
   "勇毅"
  ],
  "treasure": {
   "name": "博浪"
  }
 },
 "img_6aa3651f_33#0": {
  "troop": "弩兵",
  "traits": [
   "地利",
   "齐射"
  ],
  "treasure": {
   "name": "游飘"
  }
 },
 "img_6aa3651f_33#1": {
  "troop": "禁卫",
  "traits": [
   "勇毅",
   "守备"
  ],
  "treasure": {
   "name": "博浪"
  }
 },
 "img_6aa3651f_33#2": {
  "troop": "禁卫",
  "traits": [
   "守备",
   "勇毅"
  ]
 },
 "img_6aa3651f_34#0": {
  "troop": "铁骑兵",
  "traits": [
   "疾行"
  ]
 },
 "img_6aa3651f_34#2": {
  "troop": "铁骑兵"
 },
 "img_6aa3651f_44#0": {
  "troop": "铁骑兵"
 },
 "img_6aa3651f_44#1": {
  "troop": "重骑兵",
  "traits": [
   "疾行",
   "扰后"
  ],
  "treasure": {
   "name": "钜黍"
  }
 },
 "img_6aa3651f_44#2": {
  "troop": "重骑兵",
  "traits": [
   "疾行",
   "扰后"
  ],
  "treasure": {
   "name": "元戎"
  }
 },
 "img_6aa3651f_45#0": {
  "points": "全攻",
  "troop": "轻骑兵",
  "treasure": {
   "name": "彤素",
   "affix": "英勇"
  }
 },
 "img_6aa3651f_45#1": {
  "troop": "轻骑兵",
  "traits": [
   "疾行",
   "出奇"
  ],
  "treasure": {
   "name": "掩日",
   "affix": "熟虑"
  }
 },
 "img_6aa3651f_45#2": {
  "troop": "轻骑兵",
  "traits": [
   "疾行",
   "出奇"
  ],
  "treasure": {
   "name": "大将",
   "affix": "稳固"
  }
 },
 "img_6aa3651f_57#0": {
  "points": "全攻",
  "troop": "轻骑兵",
  "treasure": {
   "name": "彤素",
   "affix": "英勇"
  }
 },
 "img_6aa3651f_57#1": {
  "traits": [
   "地利",
   "迂回"
  ]
 },
 "img_6aa3651f_57#2": {
  "troop": "长弓兵",
  "traits": [
   "地利",
   "迂回"
  ],
  "treasure": {
   "name": "大将",
   "affix": "强韧"
  }
 },
 "img_69b04b33_11#0": {
  "traits": [
   "出奇",
   "疾行"
  ]
 },
 "img_69b04b33_11#1": {
  "traits": [
   "出奇",
   "疾行"
  ]
 },
 "img_69b04b33_11#2": {
  "traits": [
   "出奇",
   "疾行"
  ],
  "treasure": {
   "name": "元戎"
  }
 },
 "img_69b04b33_12#0": {
  "traits": [
   "疾行",
   "扰后"
  ],
  "treasure": {
   "name": "钜黍",
   "affix": "骁锐"
  }
 },
 "img_69b04b33_12#1": {
  "traits": [
   "出奇",
   "疾行"
  ]
 },
 "img_69b04b33_12#2": {
  "traits": [
   "出奇",
   "疾行"
  ]
 },
 "img_69b04b33_13#0": {
  "traits": [
   "疾行",
   "扰后"
  ],
  "treasure": {
   "name": "钜黍",
   "affix": "骁锐"
  }
 },
 "img_69b04b33_13#1": {
  "traits": [
   "出奇",
   "疾行"
  ]
 },
 "img_69b04b33_13#2": {
  "traits": [
   "出奇",
   "疾行"
  ]
 },
 "img_69b04b33_18#0": {
  "traits": [
   "挫锐",
   "扰后"
  ],
  "treasure": {
   "name": "彤素",
   "affix": "英勇"
  }
 },
 "img_69b04b33_18#1": {
  "treasure": {
   "name": "别鸣",
   "affix": "灵动"
  }
 },
 "img_69b04b33_18#2": {
  "traits": [
   "出奇",
   "难测"
  ]
 },
 "img_69b04b33_20#0": {
  "traits": [
   "挫锐",
   "扰后"
  ],
  "treasure": {
   "name": "彤素",
   "affix": "英勇"
  }
 },
 "img_69b04b33_20#1": {
  "traits": [
   "出奇",
   "难测"
  ]
 },
 "img_69b04b33_21#0": {
  "traits": [
   "疾行",
   "扰后"
  ],
  "treasure": {
   "name": "真刚"
  }
 },
 "img_69b04b33_21#1": {
  "traits": [
   "出奇",
   "难测"
  ]
 },
 "img_690d7463_04#0": {
  "treasure": {
   "name": "博浪"
  }
 },
 "img_690d7463_04#2": {
  "treasure": {
   "name": "沧海"
  }
 },
 "img_69d852a0_04#1": {
  "treasure": {
   "name": "聚头扇"
  }
 },
 "img_69c13dc7_00#0": {
  "traits": [
   "地利",
   "齐射"
  ],
  "treasure": {
   "name": "元戎"
  }
 },
 "img_69c13dc7_00#1": {
  "traits": [
   "地利",
   "齐射"
  ]
 },
 "img_69c13dc7_00#2": {
  "traits": [
   "难测",
   "出奇"
  ],
  "treasure": {
   "name": "大将"
  }
 },
 "img_69c13dc7_02#0": {
  "traits": [
   "疾行",
   "出奇"
  ],
  "treasure": {
   "name": "屈卢"
  }
 },
 "img_69c13dc7_02#1": {
  "traits": [
   "出奇",
   "疾行"
  ]
 },
 "img_69c13dc7_02#2": {
  "traits": [
   "疾行",
   "出奇"
  ]
 },
 "img_69c13dc7_04#0": {
  "traits": [
   "齐射",
   "地利"
  ],
  "treasure": {
   "name": "彤素"
  }
 },
 "img_69c13dc7_04#1": {
  "traits": [
   "迂回",
   "地利"
  ],
  "treasure": {
   "name": "仁风"
  }
 },
 "img_69c13dc7_04#2": {
  "traits": [
   "迂回",
   "地利"
  ]
 },
 "img_69c13dc7_05#0": {
  "traits": [
   "出奇",
   "疾行"
  ],
  "treasure": {
   "name": "悬翦"
  }
 },
 "img_69c13dc7_05#1": {
  "traits": [
   "出奇",
   "疾行"
  ],
  "treasure": {
   "name": "八楞镔铁锤"
  }
 },
 "img_69c13dc7_05#2": {
  "traits": [
   "出奇",
   "疾行"
  ],
  "treasure": {
   "name": "大柯斧"
  }
 },
 "img_6a9e0d1e_01#0": {
  "traits": [
   "地利",
   "迂回"
  ],
  "treasure": {
   "name": "博浪",
   "affix": "机敏"
  }
 },
 "img_6a9e0d1e_01#1": {
  "traits": [
   "疾行",
   "扰后"
  ],
  "treasure": {
   "name": "仁风",
   "affix": "坚忍"
  }
 },
 "img_6a9e0d1e_01#2": {
  "traits": [
   "守备",
   "勇毅"
  ],
  "treasure": {
   "name": "博浪",
   "affix": "惑言"
  }
 },
 "img_6932cff0_04#1": {
  "traits": [
   "勇毅",
   "守备"
  ],
  "treasure": {
   "name": "博浪",
   "affix": "仁心"
  }
 },
 "img_6932cff0_04#2": {
  "traits": [
   "迂回",
   "地利"
  ],
  "treasure": {
   "name": "博浪",
   "affix": "灵动"
  }
 },
 "img_696e1a22_02#0": {
  "traits": [
   "出奇",
   "难测"
  ]
 },
 "img_696e1a22_02#1": {
  "traits": [
   "疾行"
  ],
  "treasure": {
   "name": "子母刀"
  }
 },
 "img_696e1a22_02#2": {
  "traits": [
   "地利"
  ],
  "treasure": {
   "name": "子母刀"
  }
 },
 "img_696e1a22_11#0": {
  "traits": [
   "出奇",
   "难测"
  ]
 },
 "img_696e1a22_11#1": {
  "traits": [
   "疾行"
  ],
  "treasure": {
   "name": "子母刀"
  }
 },
 "img_69e61a7f_03#0": {
  "troop": "轻骑兵",
  "traits": [
   "扰后",
   "挫锐"
  ],
  "treasure": {
   "name": "彤素"
  }
 },
 "img_69e61a7f_03#1": {
  "troop": "长弓兵",
  "treasure": {
   "name": "仁风"
  }
 },
 "img_69e61a7f_03#2": {
  "troop": "重步兵"
 },
 "img_69e61a7f_06#0": {
  "troop": "长弓兵",
  "treasure": {
   "name": "仁风"
  }
 },
 "img_69e61a7f_06#1": {
  "treasure": {
   "name": "彤素"
  }
 },
 "img_69e61a7f_06#2": {
  "traits": [
   "出奇",
   "疾行"
  ],
  "treasure": {
   "name": "博浪"
  }
 },
 "img_69ef2bc1_02#2": {
  "traits": [
   "守备",
   "勇毅"
  ]
 },
 "img_69ef2bc1_03#2": {
  "traits": [
   "难测",
   "出奇"
  ]
 },
 "img_6a786c33_03#0": {
  "traits": [
   "出奇",
   "疾行"
  ],
  "treasure": {
   "name": "屈卢"
  }
 },
 "img_6a786c33_03#1": {
  "traits": [
   "出奇",
   "疾行"
  ],
  "treasure": {
   "name": "钜黍"
  }
 },
 "img_6a786c33_03#2": {
  "traits": [
   "出奇",
   "疾行"
  ],
  "treasure": {
   "name": "元戎"
  }
 },
 "img_6a786c33_04#0": {
  "traits": [
   "出奇",
   "疾行"
  ],
  "treasure": {
   "name": "屈卢"
  }
 },
 "img_6a786c33_04#1": {
  "traits": [
   "出奇",
   "疾行"
  ],
  "treasure": {
   "name": "钜黍"
  }
 },
 "img_6a786c33_04#2": {
  "traits": [
   "出奇",
   "疾行"
  ],
  "treasure": {
   "name": "元戎"
  }
 },
 "img_695e0d09_01#0": {
  "traits": [
   "齐射",
   "地利"
  ],
  "treasure": {
   "name": "乌号"
  }
 },
 "img_69bcaa1b_00#0": {
  "traits": [
   "扰后",
   "挫锐"
  ],
  "treasure": {
   "name": "游飘"
  }
 },
 "img_69bcaa1b_00#1": {
  "treasure": {
   "name": "钜黍"
  }
 },
 "img_69bcaa1b_01#0": {
  "treasure": {
   "name": "游飘"
  }
 },
 "img_69bcaa1b_01#1": {
  "treasure": {
   "name": "博浪"
  }
 },
 "img_69bcaa1b_02#0": {
  "traits": [
   "疾行",
   "出奇"
  ]
 },
 "img_69bcaa1b_02#1": {
  "traits": [
   "疾行",
   "出奇"
  ],
  "treasure": {
   "name": "狰角枪",
   "affix": "坚忍"
  }
 },
 "img_69bcaa1b_02#2": {
  "traits": [
   "疾行",
   "出奇"
  ]
 },
 "img_69bcaa1b_03#0": {
  "traits": [
   "疾行",
   "出奇"
  ]
 },
 "img_69bcaa1b_03#1": {
  "traits": [
   "出奇",
   "疾行"
  ],
  "treasure": {
   "name": "钜黍"
  }
 },
 "img_69bcaa1b_03#2": {
  "traits": [
   "疾行",
   "出奇"
  ]
 },
 "img_69bcaa1b_04#0": {
  "treasure": {
   "name": "博浪"
  }
 },
 "img_69bcaa1b_04#1": {
  "treasure": {
   "name": "博浪"
  }
 },
 "img_69bcaa1b_04#2": {
  "treasure": {
   "name": "沧海"
  }
 },
 "img_69393faa_00#1": {
  "treasure": {
   "name": "铁首锤"
  }
 },
 "img_69393faa_00#2": {
  "treasure": {
   "name": "沧海"
  }
 },
 "img_69cb6a32_02#0": {
  "traits": [
   "迂回",
   "地利"
  ],
  "treasure": {
   "name": "游飘"
  }
 },
 "img_69cb6a32_02#1": {
  "traits": [
   "勇毅",
   "利刃"
  ],
  "treasure": {
   "name": "徐氏匕首"
  }
 },
 "img_69cb6a32_02#2": {
  "traits": [
   "直射",
   "齐射"
  ]
 },
 "img_69dad4f0_02#0": {
  "treasure": {
   "name": "游飘"
  }
 },
 "img_69dad4f0_02#1": {
  "treasure": {
   "name": "游飘"
  }
 },
 "img_69dad4f0_02#2": {
  "treasure": {
   "name": "大将"
  }
 },
 "img_69dad4f0_04#0": {
  "treasure": {
   "name": "大将"
  }
 },
 "img_69dad4f0_04#1": {
  "treasure": {
   "name": "犀角弓"
  }
 },
 "img_69dad4f0_04#2": {
  "treasure": {
   "name": "大将"
  }
 },
 "img_6a26d716_05#0": {
  "traits": [
   "齐射",
   "地利"
  ]
 },
 "img_6a26d716_05#1": {
  "treasure": {
   "name": "白羽扇"
  }
 },
 "img_6a26d716_05#2": {
  "traits": [
   "齐射",
   "直射"
  ],
  "treasure": {
   "name": "元戎"
  }
 },
 "img_6a26d716_28#0": {
  "traits": [
   "迂回",
   "地利"
  ],
  "treasure": {
   "name": "乌号"
  }
 },
 "img_6a26d716_28#1": {
  "traits": [
   "齐射",
   "地利"
  ]
 },
 "img_6a26d716_28#2": {
  "traits": [
   "齐射",
   "直射"
  ],
  "treasure": {
   "name": "元戎"
  }
 },
 "img_6a26d716_29#0": {
  "traits": [
   "迂回",
   "地利"
  ],
  "treasure": {
   "name": "乌号"
  }
 },
 "img_6a26d716_29#1": {
  "traits": [
   "齐射",
   "地利"
  ]
 },
 "img_6a26d716_29#2": {
  "traits": [
   "齐射",
   "直射"
  ],
  "treasure": {
   "name": "元戎"
  }
 },
 "img_6919df07_00#0": {
  "traits": [
   "扰后",
   "挫锐"
  ],
  "treasure": {
   "name": "游飘",
   "affix": "筹算"
  }
 },
 "img_6919df07_06#0": {
  "traits": [
   "齐射",
   "地利"
  ],
  "treasure": {
   "name": "真刚",
   "affix": "破敌"
  }
 },
 "img_6919df07_06#2": {
  "traits": [
   "地利",
   "迂回"
  ],
  "treasure": {
   "name": "承影",
   "affix": "颖悟"
  }
 },
 "img_690c0e28_05#1": {
  "points": "全谋",
  "traits": [
   "勇毅",
   "利刃"
  ],
  "treasure": {
   "name": "白羽扇"
  }
 },
 "img_690c0e28_05#2": {
  "traits": [
   "利刃",
   "守备"
  ]
 },
 "img_6929a418_03#0": {
  "points": "全攻",
  "traits": [
   "齐射",
   "地利"
  ]
 },
 "img_6929a418_03#1": {
  "points": "全谋",
  "traits": [
   "迂回",
   "地利"
  ]
 },
 "img_6929a418_03#2": {
  "points": "全谋",
  "traits": [
   "迂回",
   "地利"
  ]
 },
 "img_692bd2ac_02#0": {
  "traits": [
   "利刃",
   "列阵"
  ]
 },
 "img_692bd2ac_02#1": {
  "traits": [
   "难测",
   "出奇"
  ]
 },
 "img_692bd2ac_02#2": {
  "traits": [
   "守备",
   "利刃"
  ]
 },
 "img_695f0c49_02#0": {
  "treasure": {
   "name": "彤素",
   "affix": "英勇"
  }
 },
 "img_695f0c49_02#1": {
  "treasure": {
   "name": "博浪",
   "affix": "艮止"
  }
 },
 "img_695f0c49_02#2": {
  "treasure": {
   "name": "别鸣",
   "affix": "机敏"
  }
 },
 "img_6968122f_03#0": {
  "treasure": {
   "name": "大柯斧"
  }
 },
 "img_6968122f_03#1": {
  "traits": [
   "勇毅",
   "守备"
  ],
  "treasure": {
   "name": "别鸣"
  }
 },
 "img_6968122f_03#2": {
  "traits": [
   "难测",
   "出奇"
  ],
  "treasure": {
   "name": "别鸣"
  }
 },
 "img_69d30da9_01#0": {
  "traits": [
   "地利",
   "齐射"
  ],
  "treasure": {
   "name": "彤素",
   "affix": "英勇"
  }
 },
 "img_69d30da9_01#1": {
  "traits": [
   "散射",
   "地利"
  ],
  "treasure": {
   "name": "仁风",
   "affix": "仁心"
  }
 },
 "img_69d30da9_01#2": {
  "traits": [
   "迂回",
   "地利"
  ],
  "treasure": {
   "name": "大将",
   "affix": "灵动"
  }
 },
 "img_69d8c706_12#0": {
  "troop": "弩兵",
  "treasure": {
   "name": "游飘"
  }
 },
 "img_69d8c706_12#1": {
  "treasure": {
   "name": "博浪"
  }
 },
 "img_69f9f1ca_07#0": {
  "treasure": {
   "name": "游飘"
  }
 },
 "img_69f9f1ca_07#1": {
  "treasure": {
   "name": "博浪"
  }
 },
 "img_69fe871b_00#0": {
  "traits": [
   "扰后",
   "疾行"
  ],
  "treasure": {
   "name": "游飘",
   "affix": "筹算"
  }
 },
 "img_69fe871b_00#1": {
  "traits": [
   "出奇",
   "疾行"
  ]
 },
 "img_69fe871b_00#2": {
  "traits": [
   "出奇",
   "难测"
  ],
  "treasure": {
   "name": "大将",
   "affix": "灵动"
  }
 },
 "img_6a1e7576_04#0": {
  "troop": "轻骑兵"
 },
 "img_6a3fb388_00#0": {
  "traits": [
   "地利",
   "迂回"
  ]
 },
 "img_6a3fb388_00#1": {
  "traits": [
   "地利",
   "齐射"
  ],
  "treasure": {
   "name": "承影",
   "affix": "天资"
  }
 },
 "img_6a3fb388_00#2": {
  "traits": [
   "齐射",
   "直射"
  ],
  "treasure": {
   "name": "元戎",
   "affix": "选锋"
  }
 },
 "txt_6aa3eca7_01#0": {
  "treasure": {
   "name": "博浪"
  }
 },
 "txt_6aa3eca7_01#2": {
  "treasure": {
   "name": "沧海"
  }
 },
 "txt_6a146116_03#1": {
  "treasure": {
   "name": "大柯斧"
  }
 },
 "txt_6a9e7c9d_01#0": {
  "treasure": {
   "name": "博浪"
  }
 },
 "txt_6a9e7c9d_01#1": {
  "traits": [
   "守备",
   "勇毅"
  ],
  "treasure": {
   "name": "博浪"
  }
 },
 "txt_6a9e7c9d_04#0": {
  "traits": [
   "文韬",
   "勇毅"
  ],
  "treasure": {
   "name": "别鸣",
   "affix": "清毅"
  }
 },
 "txt_6a9e7c9d_04#1": {
  "traits": [
   "勇毅",
   "利刃"
  ],
  "treasure": {
   "name": "承影",
   "affix": "天资"
  }
 },
 "cs_1tla9rr#2": {
  "treasure": {
   "name": "屈卢"
  }
 },
 "cs_0klyu8o#2": {
  "treasure": {
   "name": "铁槊"
  }
 },
 "cs_1tl2z5f#2": {
  "treasure": {
   "name": "铭鸿"
  }
 },
 "cs_1ldt10n#1": {
  "treasure": {
   "name": "乌金九环刀"
  }
 },
 "cs_02e4rad#0": {
  "traits": [
   "扰后"
  ]
 },
 "cs_02e4rad#1": {
  "traits": [
   "扰后",
   "疾行"
  ]
 },
 "cs_02e4rad#2": {
  "traits": [
   "难测"
  ],
  "treasure": {
   "name": "百石弓"
  }
 },
 "cs_0emtqt7#0": {
  "traits": [
   "齐射",
   "地利"
  ],
  "treasure": {
   "name": "游飘"
  }
 },
 "cs_0emtqt7#1": {
  "traits": [
   "难测",
   "出奇"
  ],
  "treasure": {
   "name": "大将"
  }
 },
 "cs_0emtqt7#2": {
  "traits": [
   "扰后",
   "疾行"
  ],
  "treasure": {
   "name": "狰角枪"
  }
 },
 "cs_1tqmjea#0": {
  "traits": [
   "扰后",
   "疾行"
  ]
 },
 "cs_1tqmjea#2": {
  "treasure": {
   "name": "大将"
  }
 },
 "cs_10ftllp#2": {
  "treasure": {
   "name": "子母刀"
  }
 },
 "cs_0vcersf#0": {
  "traits": [
   "列阵"
  ]
 },
 "cs_0vcersf#1": {
  "traits": [
   "挫锐",
   "扰后"
  ]
 },
 "cs_0vcersf#2": {
  "traits": [
   "迂回",
   "地利"
  ],
  "treasure": {
   "name": "玄头双戟"
  }
 }
};
