/**
 * ⚠️ 本文件由 npm run teams:corpus（scripts/gen_lineups_corpus.mts）自动生成，别手改。
 * 来源：全语料成队配置扫描（scripts/guides/scan_teams.mjs → team_candidates.json）。
 * 口径：严格三满格（三将组合 ≥2 篇命中 + 三格战法同行严格归属），不编、缺项留空。
 */
import type { OfficialLineup } from './lineups';

export const CORPUS_LINEUPS: OfficialLineup[] = [
  {
    "id": "cs_1fxkq2y",
    "name": "语料·关羽法正荀彧",
    "source": "全语料扫描自动登记（命中 16 篇） 《一夫+樊渊的超一线输出，五虎体系媲美强力荀法关！》(2019-08-12) https://stzb.163.com/strategy/zfxq/2019/08/12/21006_827847.html",
    "slots": [
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "shiji"
          ],
          [
            "mouding_houdong"
          ]
        ],
        "points": "全攻",
        "troop": "轻骑"
      },
      {
        "name": "荀彧",
        "heroIds": [
          "h794"
        ],
        "skills": [
          [
            "bugong"
          ],
          [
            "xichu_haizhang"
          ]
        ],
        "points": "全谋",
        "troop": "轻骑"
      },
      {
        "name": "法正",
        "heroIds": [
          "h582"
        ],
        "skills": [
          [
            "fengshi"
          ],
          [
            "biqi_fengmang"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 16 篇攻略，配置取证据最全一篇的同行原文（一夫+樊渊的超一线输出，五虎体系媲美强力荀法关！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_07lupzx",
    "name": "语料·吕蒙周瑜陆逊",
    "source": "全语料扫描自动登记（命中 8 篇） 《核心战法如何体系化？战场取胜关键在于武将与战法的灵活搭配！》(2019-11-24) https://stzb.163.com/strategy/zfxq/2019/11/24/21006_850466.html",
    "slots": [
      {
        "name": "周瑜",
        "heroIds": [
          "h31"
        ],
        "skills": [
          [
            "shenbing_tianjiang"
          ],
          [
            "dashang_sanjun"
          ]
        ]
      },
      {
        "name": "吕蒙",
        "heroIds": [
          "h35"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "daoxing_xianzu"
          ]
        ]
      },
      {
        "name": "陆逊",
        "heroIds": [
          "h478"
        ],
        "skills": [
          [
            "zhongmou_buxie"
          ],
          [
            "heneishize"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 8 篇攻略，配置取证据最全一篇的同行原文（核心战法如何体系化？战场取胜关键在于武将与战法的灵活搭配！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_0le1r10",
    "name": "语料·关羽沙摩柯法正",
    "source": "全语料扫描自动登记（命中 7 篇） 《一夫+樊渊的超一线输出，五虎体系媲美强力荀法关！》(2019-08-12) https://stzb.163.com/strategy/zfxq/2019/08/12/21006_827847.html",
    "slots": [
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "mouding_houdong"
          ],
          [
            "quanjun_tuji"
          ]
        ]
      },
      {
        "name": "沙摩柯",
        "heroIds": [
          "h524"
        ],
        "skills": [
          [
            "jishi"
          ],
          [
            "yuzhan_yuyong"
          ]
        ]
      },
      {
        "name": "法正",
        "heroIds": [
          "h582"
        ],
        "skills": [
          [
            "bairen"
          ],
          [
            "wuxin_lianzhan"
          ]
        ],
        "traits": [
          "草木皆兵"
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 7 篇攻略，配置取证据最全一篇的同行原文（一夫+樊渊的超一线输出，五虎体系媲美强力荀法关！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_11ljv8g",
    "name": "语料·关羽孙策曹操",
    "source": "全语料扫描自动登记（命中 6 篇） 《一夫+樊渊的超一线输出，五虎体系媲美强力荀法关！》(2019-08-12) https://stzb.163.com/strategy/zfxq/2019/08/12/21006_827847.html",
    "slots": [
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "mouding_houdong"
          ],
          [
            "yiji_dangqian"
          ]
        ]
      },
      {
        "name": "曹操",
        "heroIds": [
          "h23"
        ],
        "skills": [
          [
            "bairen"
          ],
          [
            "fanji_zhence"
          ]
        ],
        "traits": [
          "桃园"
        ]
      },
      {
        "name": "孙策",
        "heroIds": [
          "h450"
        ],
        "skills": [
          [
            "yuzhan_yuyong"
          ],
          [
            "taoyuanjieyi"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 6 篇攻略，配置取证据最全一篇的同行原文（一夫+樊渊的超一线输出，五虎体系媲美强力荀法关！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_13s6vep",
    "name": "语料·严颜刘备赵云",
    "source": "全语料扫描自动登记（命中 6 篇） 《不怕混乱犹豫的百搭武将，菜刀和强袭骑兵的新思路！》(2019-11-18) https://stzb.163.com/strategy/wjxd/2019/11/18/21005_849307.html",
    "slots": [
      {
        "name": "赵云",
        "heroIds": [
          "h21"
        ],
        "skills": [
          [
            "jishi"
          ],
          [
            "yiji_dangqian"
          ]
        ]
      },
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "chongzheng_qigu"
          ],
          [
            "yaoshu"
          ]
        ]
      },
      {
        "name": "严颜",
        "heroIds": [
          "h631"
        ],
        "skills": [
          [
            "yifudangguan"
          ],
          [
            "bairen"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 6 篇攻略，配置取证据最全一篇的同行原文（不怕混乱犹豫的百搭武将，菜刀和强袭骑兵的新思路！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1xap5sl",
    "name": "语料·关羽赵云黄忠",
    "source": "全语料扫描自动登记（命中 5 篇） 《一夫+樊渊的超一线输出，五虎体系媲美强力荀法关！》(2019-08-12) https://stzb.163.com/strategy/zfxq/2019/08/12/21006_827847.html",
    "slots": [
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "mouding_houdong"
          ],
          [
            "quanjun_tuji"
          ]
        ],
        "points": "全攻",
        "troop": "轻骑",
        "traits": [
          "一骑救主"
        ]
      },
      {
        "name": "黄忠",
        "heroIds": [
          "h442"
        ],
        "skills": [
          [
            "bubu_weiyin"
          ],
          [
            "shanbing_bugua"
          ]
        ]
      },
      {
        "name": "赵云",
        "heroIds": [
          "h21"
        ],
        "skills": [
          [
            "bairen"
          ],
          [
            "taoyuanjieyi"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 5 篇攻略，配置取证据最全一篇的同行原文（一夫+樊渊的超一线输出，五虎体系媲美强力荀法关！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1wbe0wv",
    "name": "语料·吕姬吕布貂蝉",
    "source": "全语料扫描自动登记（命中 5 篇） 《强化版温侯双核体系！群吕布属性多重加成输出爆表！》(2019-05-21) https://stzb.163.com/strategy/wjxd/2019/05/21/21005_814409.html",
    "slots": [
      {
        "name": "吕布",
        "heroIds": [
          "h479"
        ],
        "skills": [
          [
            "jishi"
          ],
          [
            "wanjian_qifa"
          ]
        ],
        "traits": [
          " 人中吕布"
        ]
      },
      {
        "name": "吕姬",
        "heroIds": [
          "h634"
        ],
        "skills": [
          [
            "hezhong"
          ],
          [
            "bingwu_changshi"
          ]
        ],
        "troop": "长枪"
      },
      {
        "name": "貂蝉",
        "heroIds": [
          "h337"
        ],
        "skills": [
          [
            "biqi_fengmang"
          ],
          [
            "chongzheng_qigu"
          ]
        ],
        "troop": "禁卫"
      }
    ],
    "notes": [
      "三将组合在语料中命中 5 篇攻略，配置取证据最全一篇的同行原文（强化版温侯双核体系！群吕布属性多重加成输出爆表！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1euuyy5",
    "name": "语料·刘备董卓黄月英",
    "source": "全语料扫描自动登记（命中 4 篇） 《发育战斗两开花！新型开荒队让你征服赛季快速冲榜！》(2019-03-17) https://stzb.163.com/strategy/zxtj/2019/03/17/21004_804387.html",
    "slots": [
      {
        "name": "董卓",
        "heroIds": [
          "h480"
        ],
        "skills": [
          [
            "fanjian"
          ],
          [
            "jianzu_budai"
          ]
        ]
      },
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "yaoshu"
          ],
          [
            "dashang_sanjun"
          ]
        ]
      },
      {
        "name": "黄月英",
        "heroIds": [
          "h20"
        ],
        "skills": [
          [
            "chongzheng_qigu"
          ],
          [
            "chuge_siqi"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 4 篇攻略，配置取证据最全一篇的同行原文（发育战斗两开花！新型开荒队让你征服赛季快速冲榜！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_0atx5mw",
    "name": "语料·甄洛陆抗马超",
    "source": "全语料扫描自动登记（命中 4 篇） 《新型强势开荒队！【西陵克晋】加持马超恢复输出两不误！》(2019-10-09) https://stzb.163.com/strategy/zfxq/2019/10/09/21006_836478.html",
    "slots": [
      {
        "name": "马超",
        "heroIds": [
          "h13"
        ],
        "skills": [
          [
            "xianqu_tuji"
          ],
          [
            "jiji_qihou"
          ]
        ]
      },
      {
        "name": "甄洛",
        "heroIds": [
          "h15"
        ],
        "skills": [
          [
            "panzhen_shanshou"
          ],
          [
            "hunshui_moyu"
          ]
        ]
      },
      {
        "name": "陆抗",
        "heroIds": [
          "h574"
        ],
        "skills": [
          [
            "zhanbi_duanjin"
          ],
          [
            "fanji_zhence"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 4 篇攻略，配置取证据最全一篇的同行原文（新型强势开荒队！【西陵克晋】加持马超恢复输出两不误！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0junq5t",
    "name": "语料·SP徐庶关羽马岱",
    "source": "全语料扫描自动登记（命中 4 篇） 《一夫+樊渊的超一线输出，五虎体系媲美强力荀法关！》(2019-08-12) https://stzb.163.com/strategy/zfxq/2019/08/12/21006_827847.html",
    "slots": [
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "mouding_houdong"
          ],
          [
            "quanjun_tuji"
          ]
        ],
        "troop": "轻骑"
      },
      {
        "name": "马岱",
        "heroIds": [
          "h615"
        ],
        "skills": [
          [
            "zhanbi_duanjin"
          ],
          [
            "panzhen_shanshou"
          ]
        ],
        "troop": "轻骑"
      },
      {
        "name": "SP徐庶",
        "heroIds": [
          "h534"
        ],
        "skills": [
          [
            "jizhan"
          ],
          [
            "wenfa"
          ]
        ],
        "troop": "轻骑"
      }
    ],
    "notes": [
      "三将组合在语料中命中 4 篇攻略，配置取证据最全一篇的同行原文（一夫+樊渊的超一线输出，五虎体系媲美强力荀法关！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_0h940ae",
    "name": "语料·关羽夏侯惇曹操",
    "source": "全语料扫描自动登记（命中 4 篇） 《一夫+樊渊的超一线输出，五虎体系媲美强力荀法关！》(2019-08-12) https://stzb.163.com/strategy/zfxq/2019/08/12/21006_827847.html",
    "slots": [
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "mouding_houdong"
          ],
          [
            "yiji_dangqian"
          ]
        ]
      },
      {
        "name": "曹操",
        "heroIds": [
          "h23"
        ],
        "skills": [
          [
            "bairen"
          ],
          [
            "fanji_zhence"
          ]
        ]
      },
      {
        "name": "夏侯惇",
        "heroIds": [
          "h449"
        ],
        "skills": [
          [
            "yifudangguan"
          ],
          [
            "bingwu_changshi"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 4 篇攻略，配置取证据最全一篇的同行原文（一夫+樊渊的超一线输出，五虎体系媲美强力荀法关！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1ky9fcg",
    "name": "语料·关羽刘备赵云",
    "source": "全语料扫描自动登记（命中 4 篇） 《一夫+樊渊的超一线输出，五虎体系媲美强力荀法关！》(2019-08-12) https://stzb.163.com/strategy/zfxq/2019/08/12/21006_827847.html",
    "slots": [
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "mouding_houdong"
          ],
          [
            "yaoshu"
          ]
        ]
      },
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "bairen"
          ],
          [
            "taoyuanjieyi"
          ]
        ]
      },
      {
        "name": "赵云",
        "heroIds": [
          "h21"
        ],
        "skills": [
          [
            "jianzu_budai"
          ],
          [
            "huima"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 4 篇攻略，配置取证据最全一篇的同行原文（一夫+樊渊的超一线输出，五虎体系媲美强力荀法关！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_0d6on74",
    "name": "语料·孙权张机甄洛",
    "source": "全语料扫描自动登记（命中 4 篇） 《孙权群吕布经典体系，新环境下该如何价值最大化？》(2019-05-31) https://stzb.163.com/strategy/zfxq/2019/05/31/21006_816199.html",
    "slots": [
      {
        "name": "孙权",
        "heroIds": [
          "h30"
        ],
        "skills": [
          [
            "guibi"
          ],
          [
            "shiji"
          ]
        ]
      },
      {
        "name": "甄洛",
        "heroIds": [
          "h15"
        ],
        "skills": [
          [
            "niaoyun_shanbing"
          ],
          [
            "zhanbi_duanjin"
          ]
        ],
        "traits": [
          "草木皆兵"
        ]
      },
      {
        "name": "张机",
        "heroIds": [
          "h526"
        ],
        "skills": [
          [
            "jueshui_edi"
          ],
          [
            "chongzheng_qigu"
          ]
        ],
        "traits": [
          "草木皆兵"
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 4 篇攻略，配置取证据最全一篇的同行原文（孙权群吕布经典体系，新环境下该如何价值最大化？）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1v5c3fv",
    "name": "语料·张宝张梁张角",
    "source": "全语料扫描自动登记（命中 4 篇） 《闪电“妖术”张角华丽登场！【黄天当立】还能这样用！》(2019-07-01) https://stzb.163.com/strategy/wjxd/2019/07/01/21005_820412.html",
    "slots": [
      {
        "name": "张角",
        "heroIds": [
          "h8"
        ],
        "skills": [
          [
            "shenmou_yuanlv"
          ],
          [
            "bugong"
          ]
        ]
      },
      {
        "name": "张宝",
        "heroIds": [
          "h562"
        ],
        "skills": [
          [
            "shiji"
          ],
          [
            "hunshui_moyu"
          ]
        ]
      },
      {
        "name": "张梁",
        "heroIds": [
          "h557"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "xingbing_zhiji"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 4 篇攻略，配置取证据最全一篇的同行原文（闪电“妖术”张角华丽登场！【黄天当立】还能这样用！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1ky17k7",
    "name": "语料·关羽刘备庞统",
    "source": "全语料扫描自动登记（命中 4 篇） 《我的“暴力”你无法想象！三款蜀国国家队任君选择！》(2019-01-22) https://stzb.163.com/strategy/wjxd/2019/01/22/21005_796664.html",
    "slots": [
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "yiji_dangqian"
          ],
          [
            "mouding_houdong"
          ]
        ],
        "points": "全攻",
        "troop": "轻骑"
      },
      {
        "name": "庞统",
        "heroIds": [
          "h477"
        ],
        "skills": [
          [
            "shiji"
          ],
          [
            "fanji_zhence"
          ]
        ],
        "points": "全谋",
        "troop": "弩兵"
      },
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "jianzu_budai"
          ],
          [
            "xingbing_zhiji"
          ]
        ],
        "points": "全谋",
        "troop": "禁卫"
      }
    ],
    "notes": [
      "三将组合在语料中命中 4 篇攻略，配置取证据最全一篇的同行原文（我的“暴力”你无法想象！三款蜀国国家队任君选择！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_04hvhdc",
    "name": "语料·法正荀彧郭嘉",
    "source": "全语料扫描自动登记（命中 4 篇） 《荀彧常见队伍盘点》 https://m.ds.163.com/article/62021927c5a325000126ac6d",
    "slots": [
      {
        "name": "荀彧",
        "heroIds": [
          "h794"
        ],
        "skills": [
          [
            "shenmou_yuanlv"
          ],
          [
            "heneishize"
          ]
        ]
      },
      {
        "name": "郭嘉",
        "heroIds": [
          "h476"
        ],
        "skills": [
          [
            "shiji"
          ],
          [
            "jihuo_zuogong"
          ]
        ]
      },
      {
        "name": "法正",
        "heroIds": [
          "h582"
        ],
        "skills": [
          [
            "fengshi"
          ],
          [
            "zhanbi_duanjin"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 4 篇攻略，配置取证据最全一篇的同行原文（荀彧常见队伍盘点）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_01e1791",
    "name": "语料·关羽华雄法正",
    "source": "全语料扫描自动登记（命中 4 篇） 《 关羽常见队伍盘点 》 https://m.ds.163.com/article/6209ac4cc3e1e5000149ef0b",
    "slots": [
      {
        "name": "华雄",
        "heroIds": [
          "h647"
        ],
        "skills": [
          [
            "jishi"
          ],
          [
            "yiji_dangqian"
          ]
        ]
      },
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "quanjun_tuji"
          ],
          [
            "mouding_houdong"
          ]
        ]
      },
      {
        "name": "法正",
        "heroIds": [
          "h582"
        ],
        "skills": [
          [
            "fengshi"
          ],
          [
            "zhanbi_duanjin"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 4 篇攻略，配置取证据最全一篇的同行原文（ 关羽常见队伍盘点 ）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_00df8pn",
    "name": "语料·华雄甄洛祝融夫人",
    "source": "全语料扫描自动登记（命中 4 篇） 《超级细节的斩龙刀开荒攻略，你确定不来看看吗？_来自大神率土之滨圈子》 https://ds.163.com/article/67baafe6321827618ffce989",
    "slots": [
      {
        "name": "甄洛",
        "heroIds": [
          "h15"
        ],
        "skills": [
          [
            "panzhen_shanshou"
          ],
          [
            "shenbing_tianjiang"
          ]
        ]
      },
      {
        "name": "华雄",
        "heroIds": [
          "h647"
        ],
        "skills": [
          [
            "zhanbi_duanjin"
          ],
          [
            "fanji_zhence"
          ]
        ]
      },
      {
        "name": "祝融夫人",
        "heroIds": [
          "h494"
        ],
        "skills": [
          [
            "xianqu_tuji"
          ],
          [
            "sanjun_qichu"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 4 篇攻略，配置取证据最全一篇的同行原文（超级细节的斩龙刀开荒攻略，你确定不来看看吗？_来自大神率土之滨圈子）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0ei7n3l",
    "name": "语料·刘备张机黄月英",
    "source": "全语料扫描自动登记（命中 3 篇） 《发育战斗两开花！新型开荒队让你征服赛季快速冲榜！》(2019-03-17) https://stzb.163.com/strategy/zxtj/2019/03/17/21004_804387.html",
    "slots": [
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "yaoshu"
          ],
          [
            "dashang_sanjun"
          ]
        ]
      },
      {
        "name": "黄月英",
        "heroIds": [
          "h20"
        ],
        "skills": [
          [
            "chongzheng_qigu"
          ],
          [
            "chuge_siqi"
          ]
        ]
      },
      {
        "name": "张机",
        "heroIds": [
          "h526"
        ],
        "skills": [
          [
            "jianzu_budai"
          ],
          [
            "sanjun_zhizhong"
          ]
        ],
        "traits": [
          "健卒不殆 ",
          "草木皆兵"
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 3 篇攻略，配置取证据最全一篇的同行原文（发育战斗两开花！新型开荒队让你征服赛季快速冲榜！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1vowhd6",
    "name": "语料·关羽吕布荀彧",
    "source": "全语料扫描自动登记（命中 3 篇） 《一夫+樊渊的超一线输出，五虎体系媲美强力荀法关！》(2019-08-12) https://stzb.163.com/strategy/zfxq/2019/08/12/21006_827847.html",
    "slots": [
      {
        "name": "荀彧",
        "heroIds": [
          "h794"
        ],
        "skills": [
          [
            "shiji"
          ],
          [
            "hunshui_moyu"
          ]
        ],
        "troop": "轻骑",
        "traits": [
          "草木皆兵"
        ]
      },
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "mouding_houdong"
          ],
          [
            "fengyiting"
          ]
        ]
      },
      {
        "name": "吕布",
        "heroIds": [
          "h479"
        ],
        "skills": [
          [
            "yaoshu"
          ],
          [
            "dingzujiangdong"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 3 篇攻略，配置取证据最全一篇的同行原文（一夫+樊渊的超一线输出，五虎体系媲美强力荀法关！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1dgospn",
    "name": "语料·庞德张机马超",
    "source": "全语料扫描自动登记（命中 3 篇） 《人手一队不是梦？特殊型菜刀构筑理念全解析！》(2019-04-09) https://stzb.163.com/strategy/zfxq/2019/04/09/21006_807962.html",
    "slots": [
      {
        "name": "张机",
        "heroIds": [
          "h526"
        ],
        "skills": [
          [
            "shushu"
          ],
          [
            "qiongzui_mengda"
          ]
        ],
        "troop": "弓兵"
      },
      {
        "name": "庞德",
        "heroIds": [
          "h586"
        ],
        "skills": [
          [
            "bairen"
          ],
          [
            "fanjian"
          ]
        ],
        "troop": "轻骑"
      },
      {
        "name": "马超",
        "heroIds": [
          "h13"
        ],
        "skills": [
          [
            "huima"
          ],
          [
            "bubu_weiyin"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 3 篇攻略，配置取证据最全一篇的同行原文（人手一队不是梦？特殊型菜刀构筑理念全解析！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0k2tsau",
    "name": "语料·张辽陆抗马超",
    "source": "全语料扫描自动登记（命中 3 篇） 《指挥+普攻搭建双输出菜刀新体系，强化型马超越打输出越高！》(2019-08-27) https://stzb.163.com/strategy/wjxd/2019/08/27/21005_829881.html",
    "slots": [
      {
        "name": "马超",
        "heroIds": [
          "h13"
        ],
        "skills": [
          [
            "zhanbi_duanjin"
          ],
          [
            "qiexin_duozhi"
          ]
        ]
      },
      {
        "name": "张辽",
        "heroIds": [
          "h27"
        ],
        "skills": [
          [
            "changbing_fangzhen"
          ],
          [
            "gongqi_bubei"
          ]
        ]
      },
      {
        "name": "陆抗",
        "heroIds": [
          "h574"
        ],
        "skills": [
          [
            "quanjun_tuji"
          ],
          [
            "wenfa"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 3 篇攻略，配置取证据最全一篇的同行原文（指挥+普攻搭建双输出菜刀新体系，强化型马超越打输出越高！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_0du1d09",
    "name": "语料·孙坚孙权孙策",
    "source": "全语料扫描自动登记（命中 3 篇） 《孙坚斩华雄并没有“温酒”，却用了这个“反杀神技”！》(2019-03-24) https://stzb.163.com/strategy/wjxd/2019/03/24/21005_805636.html",
    "slots": [
      {
        "name": "孙坚",
        "heroIds": [
          "h33"
        ],
        "skills": [
          [
            "yuanhu"
          ],
          [
            "fanji_counter"
          ]
        ]
      },
      {
        "name": "孙策",
        "heroIds": [
          "h450"
        ],
        "skills": [
          [
            "jiji_qihou"
          ],
          [
            "yuzhan_yuyong"
          ]
        ]
      },
      {
        "name": "孙权",
        "heroIds": [
          "h30"
        ],
        "skills": [
          [
            "xingbing_zhiji"
          ],
          [
            "gongqi_bubei"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 3 篇攻略，配置取证据最全一篇的同行原文（孙坚斩华雄并没有“温酒”，却用了这个“反杀神技”！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_0ibhjog",
    "name": "语料·夏侯渊荀彧郭嘉",
    "source": "全语料扫描自动登记（命中 3 篇） 《奇佐鬼谋独挡大军！官渡战场究竟有何惊天隐秘？》(2019-02-13) https://stzb.163.com/strategy/wjxd/2019/02/13/21005_799151.html",
    "slots": [
      {
        "name": "郭嘉",
        "heroIds": [
          "h476"
        ],
        "skills": [
          [
            "jihuo_zuogong"
          ],
          [
            "shiji"
          ]
        ]
      },
      {
        "name": "荀彧",
        "heroIds": [
          "h794"
        ],
        "skills": [
          [
            "shenmou_yuanlv"
          ],
          [
            "fengsheng_heli"
          ]
        ]
      },
      {
        "name": "夏侯渊",
        "heroIds": [
          "h435"
        ],
        "skills": [
          [
            "yiji_dangqian"
          ],
          [
            "zheji_qianggong"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 3 篇攻略，配置取证据最全一篇的同行原文（奇佐鬼谋独挡大军！官渡战场究竟有何惊天隐秘？）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1tla9rr",
    "name": "语料·吕蒙张辽马超",
    "source": "全语料扫描自动登记（命中 3 篇） 《战法改动后张辽的四种使用思路》 https://m.ds.163.com/article/61ebf6ff3408360001d45454",
    "slots": [
      {
        "name": "张辽",
        "heroIds": [
          "h27"
        ],
        "skills": [
          [
            "shenbing_tianjiang"
          ],
          [
            "dashang_sanjun"
          ]
        ]
      },
      {
        "name": "吕蒙",
        "heroIds": [
          "h35"
        ],
        "skills": [
          [
            "daoxing_xianzu"
          ],
          [
            "fanji_zhence"
          ]
        ]
      },
      {
        "name": "马超",
        "heroIds": [
          "h13"
        ],
        "skills": [
          [
            "jiji_qihou"
          ],
          [
            "qiexin_duozhi"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 3 篇攻略，配置取证据最全一篇的同行原文（战法改动后张辽的四种使用思路）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1b5tfx1",
    "name": "语料·曹操王异荀彧",
    "source": "全语料扫描自动登记（命中 3 篇） 《荀彧常见队伍盘点》 https://m.ds.163.com/article/62021927c5a325000126ac6d",
    "slots": [
      {
        "name": "王异",
        "heroIds": [
          "h28"
        ],
        "skills": [
          [
            "xianqu_tuji"
          ],
          [
            "wenfa"
          ]
        ]
      },
      {
        "name": "荀彧",
        "heroIds": [
          "h794"
        ],
        "skills": [
          [
            "heneishize"
          ],
          [
            "fanji_zhence"
          ]
        ]
      },
      {
        "name": "曹操",
        "heroIds": [
          "h23"
        ],
        "skills": [
          [
            "shenbing_tianjiang"
          ],
          [
            "dashang_sanjun"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 3 篇攻略，配置取证据最全一篇的同行原文（荀彧常见队伍盘点）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1l4qjli",
    "name": "语料·关银屏刘备黄忠",
    "source": "全语料扫描自动登记（命中 3 篇） 《老当益壮，万军取首！率土之滨xp黄忠深度解析与组队攻略》 https://m.ds.163.com/article/6961065eb81b7d0f17cfe8d5",
    "slots": [
      {
        "name": "关银屏",
        "heroIds": [
          "h72"
        ],
        "skills": [
          [
            "yiji_dangqian"
          ],
          [
            "zheji_qianggong"
          ]
        ],
        "points": "全攻"
      },
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "biqi_fengmang"
          ],
          [
            "sanjun_zhizhong"
          ]
        ],
        "points": "全谋"
      },
      {
        "name": "黄忠",
        "heroIds": [
          "h442"
        ],
        "skills": [
          [
            "shanbing_bugua"
          ],
          [
            "bubu_weiyin"
          ]
        ],
        "points": "全防"
      }
    ],
    "notes": [
      "三将组合在语料中命中 3 篇攻略，配置取证据最全一篇的同行原文（老当益壮，万军取首！率土之滨xp黄忠深度解析与组队攻略）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0f0ovc6",
    "name": "语料·朱儁灵帝贾诩",
    "source": "全语料扫描自动登记（命中 2 篇） 《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》(2019-04-16) https://stzb.163.com/strategy/zxtj/2019/04/16/21004_808980.html",
    "slots": [
      {
        "name": "灵帝",
        "heroIds": [
          "h101"
        ],
        "skills": [
          [
            "fengsheng_heli"
          ],
          [
            "shimian_maifu"
          ]
        ]
      },
      {
        "name": "贾诩",
        "heroIds": [
          "h618"
        ],
        "skills": [
          [
            "yanfen_jizhen"
          ],
          [
            "chongzheng_qigu"
          ]
        ]
      },
      {
        "name": "朱儁",
        "heroIds": [
          "h553"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "jijiao_zhishi"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 2 篇攻略，配置取证据最全一篇的同行原文（分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1am413n",
    "name": "语料·张机马云禄黄月英",
    "source": "全语料扫描自动登记（命中 2 篇） 《发育战斗两开花！新型开荒队让你征服赛季快速冲榜！》(2019-03-17) https://stzb.163.com/strategy/zxtj/2019/03/17/21004_804387.html",
    "slots": [
      {
        "name": "张机",
        "heroIds": [
          "h526"
        ],
        "skills": [
          [
            "jianzu_budai"
          ],
          [
            "leishi_yingji"
          ]
        ],
        "traits": [
          "草木皆兵"
        ]
      },
      {
        "name": "黄月英",
        "heroIds": [
          "h20"
        ],
        "skills": [
          [
            "taoyuanjieyi"
          ],
          [
            "heneishize"
          ]
        ]
      },
      {
        "name": "马云禄",
        "heroIds": [
          "h19"
        ],
        "skills": [
          [
            "jiji_qihou"
          ],
          [
            "wenjiu_zhanjiang"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 2 篇攻略，配置取证据最全一篇的同行原文（发育战斗两开花！新型开荒队让你征服赛季快速冲榜！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_17aaxa8",
    "name": "语料·吕蒙张机黄月英",
    "source": "全语料扫描自动登记（命中 2 篇） 《发育战斗两开花！新型开荒队让你征服赛季快速冲榜！》(2019-03-17) https://stzb.163.com/strategy/zxtj/2019/03/17/21004_804387.html",
    "slots": [
      {
        "name": "张机",
        "heroIds": [
          "h526"
        ],
        "skills": [
          [
            "shenbing_tianjiang"
          ],
          [
            "dashang_sanjun"
          ]
        ]
      },
      {
        "name": "吕蒙",
        "heroIds": [
          "h35"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "jueshui_edi"
          ]
        ]
      },
      {
        "name": "黄月英",
        "heroIds": [
          "h20"
        ],
        "skills": [
          [
            "heneishize"
          ],
          [
            "taoyuanjieyi"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 2 篇攻略，配置取证据最全一篇的同行原文（发育战斗两开花！新型开荒队让你征服赛季快速冲榜！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1h74m6y",
    "name": "语料·刘备董卓郝昭",
    "source": "全语料扫描自动登记（命中 2 篇） 《新版肉步横空出世！法系郝昭让你扼住主力喉咙！》(2019-03-15) https://stzb.163.com/strategy/zxtj/2019/03/15/21004_804138.html",
    "slots": [
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "chongzheng_qigu"
          ],
          [
            "taoyuanjieyi"
          ]
        ]
      },
      {
        "name": "郝昭",
        "heroIds": [
          "h475"
        ],
        "skills": [
          [
            "yanfen_jizhen"
          ],
          [
            "yaoshu"
          ]
        ]
      },
      {
        "name": "董卓",
        "heroIds": [
          "h480"
        ],
        "skills": [
          [
            "jianzu_budai"
          ],
          [
            "fanjian"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 2 篇攻略，配置取证据最全一篇的同行原文（新版肉步横空出世！法系郝昭让你扼住主力喉咙！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1863sid",
    "name": "语料·庞德祝融夫人董卓",
    "source": "全语料扫描自动登记（命中 2 篇） 《祝融夫人领衔衡轭反击流体系，减伤反击配合恢复规避打破固有认知！》(2019-08-18) https://stzb.163.com/strategy/zfxq/2019/08/18/21006_828599.html",
    "slots": [
      {
        "name": "董卓",
        "heroIds": [
          "h480"
        ],
        "skills": [
          [
            "fanjian"
          ],
          [
            "yaoshu"
          ]
        ],
        "troop": "禁卫",
        "traits": [
          "百战"
        ]
      },
      {
        "name": "祝融夫人",
        "heroIds": [
          "h494"
        ],
        "skills": [
          [
            "jianzu_budai"
          ],
          [
            "huima"
          ]
        ]
      },
      {
        "name": "庞德",
        "heroIds": [
          "h586"
        ],
        "skills": [
          [
            "gongqi_bubei"
          ],
          [
            "bairen"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 2 篇攻略，配置取证据最全一篇的同行原文（祝融夫人领衔衡轭反击流体系，减伤反击配合恢复规避打破固有认知！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_07llun3",
    "name": "语料·吕蒙周瑜朱儁",
    "source": "全语料扫描自动登记（命中 2 篇） 《【玄武洰流】的策略伤害竟是控制？一文深度理解周瑜正确定位！》(2019-08-11) https://stzb.163.com/strategy/zfxq/2019/08/11/21006_827414.html",
    "slots": [
      {
        "name": "周瑜",
        "heroIds": [
          "h31"
        ],
        "skills": [
          [
            "shenbing_tianjiang"
          ],
          [
            "dashang_sanjun"
          ]
        ]
      },
      {
        "name": "吕蒙",
        "heroIds": [
          "h35"
        ],
        "skills": [
          [
            "daoxing_xianzu"
          ],
          [
            "jianruo_gongmei"
          ]
        ]
      },
      {
        "name": "朱儁",
        "heroIds": [
          "h553"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "heyi"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 2 篇攻略，配置取证据最全一篇的同行原文（【玄武洰流】的策略伤害竟是控制？一文深度理解周瑜正确定位！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1l4f3kf",
    "name": "语料·关银屏刘备庞统",
    "source": "全语料扫描自动登记（命中 2 篇） 《法刀克星蜀步关银屏，后手高爆发变种阵容轻松取胜！》(2019-07-15) https://stzb.163.com/strategy/zfxq/2019/07/15/21006_822551.html",
    "slots": [
      {
        "name": "关银屏",
        "heroIds": [
          "h72"
        ],
        "skills": [
          [
            "yiji_dangqian"
          ],
          [
            "zheji_qianggong"
          ]
        ]
      },
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "yuanjun_mice"
          ],
          [
            "chongzheng_qigu"
          ]
        ]
      },
      {
        "name": "庞统",
        "heroIds": [
          "h477"
        ],
        "skills": [
          [
            "shiji"
          ],
          [
            "yaoshu"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 2 篇攻略，配置取证据最全一篇的同行原文（法刀克星蜀步关银屏，后手高爆发变种阵容轻松取胜！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1v1f8h7",
    "name": "语料·张辽曹操王异",
    "source": "全语料扫描自动登记（命中 2 篇） 《人手一队不是梦？特殊型菜刀构筑理念全解析！》(2019-04-09) https://stzb.163.com/strategy/zfxq/2019/04/09/21006_807962.html",
    "slots": [
      {
        "name": "王异",
        "heroIds": [
          "h28"
        ],
        "skills": [
          [
            "zhongmou_buxie"
          ],
          [
            "huoji"
          ]
        ],
        "troop": "弩兵"
      },
      {
        "name": "张辽",
        "heroIds": [
          "h27"
        ],
        "skills": [
          [
            "hunshui_moyu"
          ],
          [
            "gongqi_bubei"
          ]
        ],
        "troop": "轻骑"
      },
      {
        "name": "曹操",
        "heroIds": [
          "h23"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "changbing_fangzhen"
          ]
        ],
        "troop": "重骑"
      }
    ],
    "notes": [
      "三将组合在语料中命中 2 篇攻略，配置取证据最全一篇的同行原文（人手一队不是梦？特殊型菜刀构筑理念全解析！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_156vbbf",
    "name": "语料·太史慈孙策张辽",
    "source": "全语料扫描自动登记（命中 2 篇） 《人手一队不是梦？特殊型菜刀构筑理念全解析！》(2019-04-09) https://stzb.163.com/strategy/zfxq/2019/04/09/21006_807962.html",
    "slots": [
      {
        "name": "太史慈",
        "heroIds": [
          "h90"
        ],
        "skills": [
          [
            "qiexin_duozhi"
          ],
          [
            "jiji_qihou"
          ]
        ]
      },
      {
        "name": "张辽",
        "heroIds": [
          "h27"
        ],
        "skills": [
          [
            "changbing_fangzhen"
          ],
          [
            "gongqi_bubei"
          ]
        ],
        "troop": "轻骑"
      },
      {
        "name": "孙策",
        "heroIds": [
          "h450"
        ],
        "skills": [
          [
            "jishi"
          ],
          [
            "yuzhan_yuyong"
          ]
        ],
        "troop": "重骑"
      }
    ],
    "notes": [
      "三将组合在语料中命中 2 篇攻略，配置取证据最全一篇的同行原文（人手一队不是梦？特殊型菜刀构筑理念全解析！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0ta2qiw",
    "name": "语料·刘备周泰董卓",
    "source": "全语料扫描自动登记（命中 2 篇） 《持续暴走疯狂控制！妲己登场构造新型高输出“妖狐队”！》(2019-03-08) https://stzb.163.com/strategy/zfxq/2019/03/08/21006_802889.html",
    "slots": [
      {
        "name": "周泰",
        "heroIds": [
          "h589"
        ],
        "skills": [
          [
            "daoxing_xianzu"
          ],
          [
            "jianruo_gongmei"
          ]
        ]
      },
      {
        "name": "董卓",
        "heroIds": [
          "h480"
        ],
        "skills": [
          [
            "yaoshu"
          ],
          [
            "jianzu_budai"
          ]
        ]
      },
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "chongzheng_qigu"
          ],
          [
            "anfu_junxin"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 2 篇攻略，配置取证据最全一篇的同行原文（持续暴走疯狂控制！妲己登场构造新型高输出“妖狐队”！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_0msx4so",
    "name": "语料·吕布孙权甘宁",
    "source": "全语料扫描自动登记（命中 2 篇） 《变种魏骑大测评！再也不纠结战法搭配啦！》(2018-03-25) https://stzb.163.com/strategy/zfxq/2018/03/25/21006_746148.html",
    "slots": [
      {
        "name": "吕布",
        "heroIds": [
          "h479"
        ],
        "skills": [
          [
            "wanjian_qifa"
          ],
          [
            "xingbing_liezhen"
          ]
        ]
      },
      {
        "name": "孙权",
        "heroIds": [
          "h30"
        ],
        "skills": [
          [
            "cuoshou_buji"
          ],
          [
            "luolei"
          ]
        ]
      },
      {
        "name": "甘宁",
        "heroIds": [
          "h34"
        ],
        "skills": [
          [
            "qizheng_zhishi"
          ],
          [
            "zhantie"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 2 篇攻略，配置取证据最全一篇的同行原文（变种魏骑大测评！再也不纠结战法搭配啦！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_0msx2rz",
    "name": "语料·吕布孙权田丰",
    "source": "全语料扫描自动登记（命中 2 篇） 《周仓&田丰解析：法刀救星登场，最强工具人上线？》(2022-04-10) https://stzb.163.com/strategy/wjxd/2022/04/10/21005_1012066.html",
    "slots": [
      {
        "name": "吕布",
        "heroIds": [
          "h479"
        ],
        "skills": [
          [
            "yiji_dangqian"
          ],
          [
            "sishuiguan"
          ]
        ]
      },
      {
        "name": "田丰",
        "heroIds": [
          "h692"
        ],
        "skills": [
          [
            "sanjun_zhizhong"
          ],
          [
            "zhanbi_duanjin"
          ]
        ]
      },
      {
        "name": "孙权",
        "heroIds": [
          "h30"
        ],
        "skills": [
          [
            "shiji"
          ],
          [
            "hunshui_moyu"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 2 篇攻略，配置取证据最全一篇的同行原文（周仓&田丰解析：法刀救星登场，最强工具人上线？）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0tu1cfs",
    "name": "语料·田丰荀彧郭嘉",
    "source": "全语料扫描自动登记（命中 2 篇） 《周仓&田丰解析：法刀救星登场，最强工具人上线？》(2022-04-10) https://stzb.163.com/strategy/wjxd/2022/04/10/21005_1012066.html",
    "slots": [
      {
        "name": "荀彧",
        "heroIds": [
          "h794"
        ],
        "skills": [
          [
            "shenmou_yuanlv"
          ],
          [
            "xichu_haizhang"
          ]
        ]
      },
      {
        "name": "郭嘉",
        "heroIds": [
          "h476"
        ],
        "skills": [
          [
            "shiji"
          ],
          [
            "heneishize"
          ]
        ]
      },
      {
        "name": "田丰",
        "heroIds": [
          "h692"
        ],
        "skills": [
          [
            "zhanbi_duanjin"
          ],
          [
            "panzhen_shanshou"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 2 篇攻略，配置取证据最全一篇的同行原文（周仓&田丰解析：法刀救星登场，最强工具人上线？）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_16ffd8r",
    "name": "语料·严颜关羽刘备",
    "source": "全语料扫描自动登记（命中 2 篇） 《不怕混乱犹豫的百搭武将，菜刀和强袭骑兵的新思路！》(2019-11-18) https://stzb.163.com/strategy/wjxd/2019/11/18/21005_849307.html",
    "slots": [
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "chongzheng_qigu"
          ],
          [
            "yaoshu"
          ]
        ]
      },
      {
        "name": "严颜",
        "heroIds": [
          "h631"
        ],
        "skills": [
          [
            "yifudangguan"
          ],
          [
            "bairen"
          ]
        ]
      },
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "mouding_houdong"
          ],
          [
            "yiji_dangqian"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 2 篇攻略，配置取证据最全一篇的同行原文（不怕混乱犹豫的百搭武将，菜刀和强袭骑兵的新思路！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1ueomn5",
    "name": "语料·大乔孙权孙策",
    "source": "全语料扫描自动登记（命中 2 篇） 《急救+休整双重恢复效果加持，吴形兵大爆发逼平各类满红阵容！》(2019-08-22) https://stzb.163.com/strategy/wjxd/2019/08/22/21005_829236.html",
    "slots": [
      {
        "name": "孙权",
        "heroIds": [
          "h30"
        ],
        "skills": [
          [
            "xingbing_zhiji"
          ],
          [
            "jifeng_xunlei"
          ]
        ]
      },
      {
        "name": "大乔",
        "heroIds": [
          "h619"
        ],
        "skills": [
          [
            "jueshui_edi"
          ],
          [
            "zhongmou_buxie"
          ]
        ]
      },
      {
        "name": "孙策",
        "heroIds": [
          "h450"
        ],
        "skills": [
          [
            "taoyuanjieyi"
          ],
          [
            "yuzhan_yuyong"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 2 篇攻略，配置取证据最全一篇的同行原文（急救+休整双重恢复效果加持，吴形兵大爆发逼平各类满红阵容！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1wb6ain",
    "name": "语料·孙权孙策甘宁",
    "source": "全语料扫描自动登记（命中 2 篇） 《甘宁六一玩“火”被表扬？这是你没见过的儿童版可爱甘宁！》(2019-06-03) https://stzb.163.com/strategy/wjxd/2019/06/03/21005_816390.html",
    "slots": [
      {
        "name": "孙策",
        "heroIds": [
          "h450"
        ],
        "skills": [
          [
            "shanbing_bugua"
          ],
          [
            "yuzhan_yuyong"
          ]
        ]
      },
      {
        "name": "甘宁",
        "heroIds": [
          "h34"
        ],
        "skills": [
          [
            "zhantie"
          ],
          [
            "pohun"
          ]
        ],
        "traits": [
          "侵略如火",
          "侵略如火"
        ]
      },
      {
        "name": "孙权",
        "heroIds": [
          "h30"
        ],
        "skills": [
          [
            "xingbing_zhiji"
          ],
          [
            "jifeng_xunlei"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 2 篇攻略，配置取证据最全一篇的同行原文（甘宁六一玩“火”被表扬？这是你没见过的儿童版可爱甘宁！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1wbcc77",
    "name": "语料·孙权孙策陆抗",
    "source": "全语料扫描自动登记（命中 2 篇） 《一颗新星正在冉冉升起！超级辅助陆抗强势驾到！》(2019-02-13) https://stzb.163.com/strategy/wjxd/2019/02/13/21005_799152.html",
    "slots": [
      {
        "name": "孙策",
        "heroIds": [
          "h450"
        ],
        "skills": [
          [
            "yuzhan_yuyong"
          ],
          [
            "luedi_zhili"
          ]
        ],
        "points": "全攻"
      },
      {
        "name": "孙权",
        "heroIds": [
          "h30"
        ],
        "skills": [
          [
            "luolei"
          ],
          [
            "mizhen"
          ]
        ],
        "points": "全谋"
      },
      {
        "name": "陆抗",
        "heroIds": [
          "h574"
        ],
        "skills": [
          [
            "bingwu_changshi"
          ],
          [
            "anfu_junxin"
          ]
        ],
        "points": "全谋"
      }
    ],
    "notes": [
      "三将组合在语料中命中 2 篇攻略，配置取证据最全一篇的同行原文（一颗新星正在冉冉升起！超级辅助陆抗强势驾到！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1h73vbq",
    "name": "语料·刘备董卓赵云",
    "source": "全语料扫描自动登记（命中 2 篇） 《银龙孤胆究竟有何妙用？“揭秘”赵云七进七出的真相！》(2019-01-27) https://stzb.163.com/strategy/wjxd/2019/01/27/21005_797490.html",
    "slots": [
      {
        "name": "董卓",
        "heroIds": [
          "h480"
        ],
        "skills": [
          [
            "jianzu_budai"
          ],
          [
            "baizhan_jingbing"
          ]
        ]
      },
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "fanjian"
          ],
          [
            "yaoshu"
          ]
        ]
      },
      {
        "name": "赵云",
        "heroIds": [
          "h21"
        ],
        "skills": [
          [
            "yiji_dangqian"
          ],
          [
            "zheji_qianggong"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 2 篇攻略，配置取证据最全一篇的同行原文（银龙孤胆究竟有何妙用？“揭秘”赵云七进七出的真相！）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1p23oo1",
    "name": "语料·关羽张飞法正",
    "source": "全语料扫描自动登记（命中 2 篇） 《【谋定后动】+【始计】，“双洞察”体系能否大放异彩？》 https://m.ds.163.com/article/5c11c2bf8ec3326fc89bccdf",
    "slots": [
      {
        "name": "张飞",
        "heroIds": [
          "h22"
        ],
        "skills": [
          [
            "mouding_houdong"
          ],
          [
            "yiji_dangqian"
          ]
        ]
      },
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "shiji"
          ],
          [
            "quanjun_tuji"
          ]
        ]
      },
      {
        "name": "法正",
        "heroIds": [
          "h582"
        ],
        "skills": [
          [
            "zhanbi_duanjin"
          ],
          [
            "fengshi"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 2 篇攻略，配置取证据最全一篇的同行原文（【谋定后动】+【始计】，“双洞察”体系能否大放异彩？）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1ik2zwu",
    "name": "语料·关羽庞统赵云",
    "source": "全语料扫描自动登记（命中 2 篇） 《皇裔流离：刘备体系全面解析》 https://m.ds.163.com/article/5c68a4034ebd8e345cb74dbd",
    "slots": [
      {
        "name": "赵云",
        "heroIds": [
          "h21"
        ],
        "skills": [
          [
            "yifudangguan"
          ],
          [
            "fanjian"
          ]
        ]
      },
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "yiji_dangqian"
          ],
          [
            "mouding_houdong"
          ]
        ]
      },
      {
        "name": "庞统",
        "heroIds": [
          "h477"
        ],
        "skills": [
          [
            "shiji"
          ],
          [
            "jueshui_edi"
          ]
        ],
        "traits": [
          "草木皆兵"
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 2 篇攻略，配置取证据最全一篇的同行原文（皇裔流离：刘备体系全面解析）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_0klyu8o",
    "name": "语料·张绣张辽马岱",
    "source": "全语料扫描自动登记（命中 2 篇） 《战法改动后张辽的四种使用思路》 https://m.ds.163.com/article/61ebf6ff3408360001d45454",
    "slots": [
      {
        "name": "马岱",
        "heroIds": [
          "h615"
        ],
        "skills": [
          [
            "panzhen_shanshou"
          ],
          [
            "jishi"
          ]
        ]
      },
      {
        "name": "张辽",
        "heroIds": [
          "h27"
        ],
        "skills": [
          [
            "gongqi_bubei"
          ],
          [
            "hunshui_moyu"
          ]
        ]
      },
      {
        "name": "张绣",
        "heroIds": [
          "h620"
        ],
        "skills": [
          [
            "zhanbi_duanjin"
          ],
          [
            "jizhan"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 2 篇攻略，配置取证据最全一篇的同行原文（战法改动后张辽的四种使用思路）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1tl2z5f",
    "name": "语料·吕蒙张辽王异",
    "source": "全语料扫描自动登记（命中 2 篇） 《战法改动后张辽的四种使用思路》 https://m.ds.163.com/article/61ebf6ff3408360001d45454",
    "slots": [
      {
        "name": "张辽",
        "heroIds": [
          "h27"
        ],
        "skills": [
          [
            "shenbing_tianjiang"
          ],
          [
            "dashang_sanjun"
          ]
        ]
      },
      {
        "name": "吕蒙",
        "heroIds": [
          "h35"
        ],
        "skills": [
          [
            "daoxing_xianzu"
          ],
          [
            "fanji_zhence"
          ]
        ]
      },
      {
        "name": "王异",
        "heroIds": [
          "h28"
        ],
        "skills": [
          [
            "zhongmou_buxie"
          ],
          [
            "wenfa"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 2 篇攻略，配置取证据最全一篇的同行原文（战法改动后张辽的四种使用思路）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1tidhmh",
    "name": "语料·关羽马岱马超",
    "source": "全语料扫描自动登记（命中 2 篇） 《 关羽常见队伍盘点 》 https://m.ds.163.com/article/6209ac4cc3e1e5000149ef0b",
    "slots": [
      {
        "name": "马岱",
        "heroIds": [
          "h615"
        ],
        "skills": [
          [
            "jishi"
          ],
          [
            "mianhe_xinxi"
          ]
        ]
      },
      {
        "name": "马超",
        "heroIds": [
          "h13"
        ],
        "skills": [
          [
            "xianqu_tuji"
          ],
          [
            "jiji_qihou"
          ]
        ]
      },
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "mouding_houdong"
          ],
          [
            "quanjun_tuji"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 2 篇攻略，配置取证据最全一篇的同行原文（ 关羽常见队伍盘点 ）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1oawrwh",
    "name": "语料·兀突骨妲己张机",
    "source": "全语料扫描自动登记（命中 2 篇） 《武将志：妲己_来自大神率土之滨圈子》 https://ds.163.com/article/664324a966105040b9542418",
    "slots": [
      {
        "name": "兀突骨",
        "heroIds": [
          "h519"
        ],
        "skills": [
          [
            "fengyiting"
          ],
          [
            "shanji"
          ]
        ]
      },
      {
        "name": "妲己",
        "heroIds": [
          "h372"
        ],
        "skills": [
          [
            "leishi_yingji"
          ],
          [
            "bingwu_changshi"
          ]
        ]
      },
      {
        "name": "张机",
        "heroIds": [
          "h526"
        ],
        "skills": [
          [
            "sanjun_zhizhong"
          ],
          [
            "bubu_weiyin"
          ]
        ]
      }
    ],
    "notes": [
      "三将组合在语料中命中 2 篇攻略，配置取证据最全一篇的同行原文（武将志：妲己_来自大神率土之滨圈子）",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_04d1dcm",
    "name": "语料·何太后孙权灵帝",
    "source": "全语料扫描自动登记（命中 1 篇） 《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》(2019-04-16) https://stzb.163.com/strategy/zxtj/2019/04/16/21004_808980.html",
    "slots": [
      {
        "name": "灵帝",
        "heroIds": [
          "h101"
        ],
        "skills": [
          [
            "lianzhan"
          ],
          [
            "wenjiu_zhanjiang"
          ]
        ]
      },
      {
        "name": "孙权",
        "heroIds": [
          "h30"
        ],
        "skills": [
          [
            "shenbing_tianjiang"
          ],
          [
            "dashang_sanjun"
          ]
        ]
      },
      {
        "name": "何太后",
        "heroIds": [
          "h37"
        ],
        "skills": [
          [
            "qingnang_miyao"
          ],
          [
            "guibi"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1al7e07",
    "name": "语料·曹仁李儒灵帝",
    "source": "全语料扫描自动登记（命中 1 篇） 《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》(2019-04-16) https://stzb.163.com/strategy/zxtj/2019/04/16/21004_808980.html",
    "slots": [
      {
        "name": "灵帝",
        "heroIds": [
          "h101"
        ],
        "skills": [
          [
            "lianzhan"
          ],
          [
            "wenjiu_zhanjiang"
          ]
        ]
      },
      {
        "name": "李儒",
        "heroIds": [
          "h604"
        ],
        "skills": [
          [
            "luolei"
          ],
          [
            "yanfen_jizhen"
          ]
        ],
        "traits": [
          "逆反毒杀"
        ]
      },
      {
        "name": "曹仁",
        "heroIds": [
          "h585"
        ],
        "skills": [
          [
            "qingnang_miyao"
          ],
          [
            "fanji_zhence"
          ]
        ],
        "traits": [
          "八门金锁"
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0psuf3f",
    "name": "语料·刘备灵帝甄洛",
    "source": "全语料扫描自动登记（命中 1 篇） 《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》(2019-04-16) https://stzb.163.com/strategy/zxtj/2019/04/16/21004_808980.html",
    "slots": [
      {
        "name": "灵帝",
        "heroIds": [
          "h101"
        ],
        "skills": [
          [
            "lianzhan"
          ],
          [
            "huoji"
          ]
        ]
      },
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "anfu_junxin"
          ],
          [
            "biqi_fengmang"
          ]
        ]
      },
      {
        "name": "甄洛",
        "heroIds": [
          "h15"
        ],
        "skills": [
          [
            "qingnang_miyao"
          ],
          [
            "zhanbi_duanjin"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0oa1fx7",
    "name": "语料·周泰灵帝郭嘉",
    "source": "全语料扫描自动登记（命中 1 篇） 《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》(2019-04-16) https://stzb.163.com/strategy/zxtj/2019/04/16/21004_808980.html",
    "slots": [
      {
        "name": "灵帝",
        "heroIds": [
          "h101"
        ],
        "skills": [
          [
            "wenjiu_zhanjiang"
          ],
          [
            "lianzhan"
          ]
        ]
      },
      {
        "name": "郭嘉",
        "heroIds": [
          "h476"
        ],
        "skills": [
          [
            "shenbing_tianjiang"
          ],
          [
            "fanji_zhence"
          ]
        ],
        "traits": [
          "鬼谋"
        ]
      },
      {
        "name": "周泰",
        "heroIds": [
          "h589"
        ],
        "skills": [
          [
            "huima"
          ],
          [
            "jijiao_zhishi"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0f0k8d4",
    "name": "语料·朱儁灵帝甘宁",
    "source": "全语料扫描自动登记（命中 1 篇） 《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》(2019-04-16) https://stzb.163.com/strategy/zxtj/2019/04/16/21004_808980.html",
    "slots": [
      {
        "name": "灵帝",
        "heroIds": [
          "h101"
        ],
        "skills": [
          [
            "huoji"
          ],
          [
            "shengdong_jixi"
          ]
        ]
      },
      {
        "name": "甘宁",
        "heroIds": [
          "h34"
        ],
        "skills": [
          [
            "pojia"
          ],
          [
            "gongqi_yaohai"
          ]
        ],
        "traits": [
          "轻侠妄为"
        ]
      },
      {
        "name": "朱儁",
        "heroIds": [
          "h553"
        ],
        "skills": [
          [
            "qiongzui_mengda"
          ],
          [
            "changbing_fangzhen"
          ]
        ],
        "traits": [
          "节镇关东"
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_02zxzo1",
    "name": "语料·吕蒙灵帝董卓",
    "source": "全语料扫描自动登记（命中 1 篇） 《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》(2019-04-16) https://stzb.163.com/strategy/zxtj/2019/04/16/21004_808980.html",
    "slots": [
      {
        "name": "灵帝",
        "heroIds": [
          "h101"
        ],
        "skills": [
          [
            "qianggong_bingfa"
          ],
          [
            "huoji"
          ]
        ]
      },
      {
        "name": "吕蒙",
        "heroIds": [
          "h35"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "jijiao_zhishi"
          ]
        ]
      },
      {
        "name": "董卓",
        "heroIds": [
          "h480"
        ],
        "skills": [
          [
            "shanbing_bugua"
          ],
          [
            "baizhan_jingbing"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1kdf77f",
    "name": "语料·吕布灵帝郭嘉",
    "source": "全语料扫描自动登记（命中 1 篇） 《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》(2019-04-16) https://stzb.163.com/strategy/zxtj/2019/04/16/21004_808980.html",
    "slots": [
      {
        "name": "灵帝",
        "heroIds": [
          "h101"
        ],
        "skills": [
          [
            "huoji"
          ],
          [
            "jijiao_zhishi"
          ]
        ]
      },
      {
        "name": "郭嘉",
        "heroIds": [
          "h476"
        ],
        "skills": [
          [
            "mizhen"
          ],
          [
            "luolei"
          ]
        ],
        "traits": [
          "鬼谋"
        ]
      },
      {
        "name": "吕布",
        "heroIds": [
          "h479"
        ],
        "skills": [
          [
            "kongcheng"
          ],
          [
            "huima"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0ggx5s0",
    "name": "语料·庞统灵帝郭嘉",
    "source": "全语料扫描自动登记（命中 1 篇） 《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》(2019-04-16) https://stzb.163.com/strategy/zxtj/2019/04/16/21004_808980.html",
    "slots": [
      {
        "name": "灵帝",
        "heroIds": [
          "h101"
        ],
        "skills": [
          [
            "huoji"
          ],
          [
            "jijiao_zhishi"
          ]
        ]
      },
      {
        "name": "郭嘉",
        "heroIds": [
          "h476"
        ],
        "skills": [
          [
            "mizhen"
          ],
          [
            "luolei"
          ]
        ],
        "traits": [
          "鬼谋"
        ]
      },
      {
        "name": "庞统",
        "heroIds": [
          "h477"
        ],
        "skills": [
          [
            "yuanjun_mice"
          ],
          [
            "anfu_junxin"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1i6gr6a",
    "name": "语料·灵帝甄洛赵云",
    "source": "全语料扫描自动登记（命中 1 篇） 《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》(2019-04-16) https://stzb.163.com/strategy/zxtj/2019/04/16/21004_808980.html",
    "slots": [
      {
        "name": "灵帝",
        "heroIds": [
          "h101"
        ],
        "skills": [
          [
            "daoxing_xianzu"
          ],
          [
            "chuge_siqi"
          ]
        ]
      },
      {
        "name": "甄洛",
        "heroIds": [
          "h15"
        ],
        "skills": [
          [
            "biqi_fengmang"
          ],
          [
            "fanji_zhence"
          ]
        ],
        "traits": [
          "反计之策 "
        ]
      },
      {
        "name": "赵云",
        "heroIds": [
          "h21"
        ],
        "skills": [
          [
            "bubu_weiyin"
          ],
          [
            "fangyuan"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0d36huw",
    "name": "语料·吕布妲己灵帝",
    "source": "全语料扫描自动登记（命中 1 篇） 《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》(2019-04-16) https://stzb.163.com/strategy/zxtj/2019/04/16/21004_808980.html",
    "slots": [
      {
        "name": "灵帝",
        "heroIds": [
          "h101"
        ],
        "skills": [
          [
            "jianlan"
          ],
          [
            "qiexin_duozhi"
          ]
        ]
      },
      {
        "name": "妲己",
        "heroIds": [
          "h372"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "biqi_fengmang"
          ]
        ]
      },
      {
        "name": "吕布",
        "heroIds": [
          "h479"
        ],
        "skills": [
          [
            "jianzu_budai"
          ],
          [
            "shanbing_bugua"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_16t6xhe",
    "name": "语料·吕布庞统灵帝",
    "source": "全语料扫描自动登记（命中 1 篇） 《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》(2019-04-16) https://stzb.163.com/strategy/zxtj/2019/04/16/21004_808980.html",
    "slots": [
      {
        "name": "灵帝",
        "heroIds": [
          "h101"
        ],
        "skills": [
          [
            "zhongmou_buxie"
          ],
          [
            "daoxing_xianzu"
          ]
        ]
      },
      {
        "name": "庞统",
        "heroIds": [
          "h477"
        ],
        "skills": [
          [
            "yaoshu"
          ],
          [
            "chongzheng_qigu"
          ]
        ]
      },
      {
        "name": "吕布",
        "heroIds": [
          "h479"
        ],
        "skills": [
          [
            "jianzu_budai"
          ],
          [
            "shanbing_bugua"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1nebows",
    "name": "语料·刘备姜维灵帝",
    "source": "全语料扫描自动登记（命中 1 篇） 《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》(2019-04-16) https://stzb.163.com/strategy/zxtj/2019/04/16/21004_808980.html",
    "slots": [
      {
        "name": "灵帝",
        "heroIds": [
          "h101"
        ],
        "skills": [
          [
            "lianzhan"
          ],
          [
            "wenjiu_zhanjiang"
          ]
        ]
      },
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "bairen"
          ],
          [
            "taoyuanjieyi"
          ]
        ]
      },
      {
        "name": "姜维",
        "heroIds": [
          "h74"
        ],
        "skills": [
          [
            "shanbing_bugua"
          ],
          [
            "zhanbi_duanjin"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1f84ts2",
    "name": "语料·吕布吕蒙诸葛亮",
    "source": "全语料扫描自动登记（命中 1 篇） 《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》(2019-04-16) https://stzb.163.com/strategy/zxtj/2019/04/16/21004_808980.html",
    "slots": [
      {
        "name": "吕布",
        "heroIds": [
          "h479"
        ],
        "skills": [
          [
            "gongqi_bubei"
          ],
          [
            "wanjian_qifa"
          ]
        ]
      },
      {
        "name": "吕蒙",
        "heroIds": [
          "h35"
        ],
        "skills": [
          [
            "jijiao_zhishi"
          ],
          [
            "jueshui_edi"
          ]
        ]
      },
      {
        "name": "诸葛亮",
        "heroIds": [
          "h496"
        ],
        "skills": [
          [
            "shenbing_tianjiang"
          ],
          [
            "dashang_sanjun"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_10lrpud",
    "name": "语料·灵帝诸葛亮贾诩",
    "source": "全语料扫描自动登记（命中 1 篇） 《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》(2019-04-16) https://stzb.163.com/strategy/zxtj/2019/04/16/21004_808980.html",
    "slots": [
      {
        "name": "灵帝",
        "heroIds": [
          "h101"
        ],
        "skills": [
          [
            "jueshui_edi"
          ],
          [
            "heneishize"
          ]
        ]
      },
      {
        "name": "贾诩",
        "heroIds": [
          "h618"
        ],
        "skills": [
          [
            "jihuo_zuogong"
          ],
          [
            "taoyuanjieyi"
          ]
        ]
      },
      {
        "name": "诸葛亮",
        "heroIds": [
          "h496"
        ],
        "skills": [
          [
            "dashang_sanjun"
          ],
          [
            "shenbing_tianjiang"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_02zzqva",
    "name": "语料·吕蒙灵帝貂蝉",
    "source": "全语料扫描自动登记（命中 1 篇） 《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》(2019-04-16) https://stzb.163.com/strategy/zxtj/2019/04/16/21004_808980.html",
    "slots": [
      {
        "name": "灵帝",
        "heroIds": [
          "h101"
        ],
        "skills": [
          [
            "qianggong_bingfa"
          ],
          [
            "jianruo_gongmei"
          ]
        ]
      },
      {
        "name": "貂蝉",
        "heroIds": [
          "h337"
        ],
        "skills": [
          [
            "biqi_fengmang"
          ],
          [
            "dingzujiangdong"
          ]
        ]
      },
      {
        "name": "吕蒙",
        "heroIds": [
          "h35"
        ],
        "skills": [
          [
            "daoxing_xianzu"
          ],
          [
            "fanji_zhence"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0hyqdjp",
    "name": "语料·灵帝甄洛颜良＆文丑",
    "source": "全语料扫描自动登记（命中 1 篇） 《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》(2019-04-16) https://stzb.163.com/strategy/zxtj/2019/04/16/21004_808980.html",
    "slots": [
      {
        "name": "灵帝",
        "heroIds": [
          "h101"
        ],
        "skills": [
          [
            "qianggong_bingfa"
          ],
          [
            "famou"
          ]
        ]
      },
      {
        "name": "甄洛",
        "heroIds": [
          "h15"
        ],
        "skills": [
          [
            "panzhen_shanshou"
          ],
          [
            "qiongzui_mengda"
          ]
        ]
      },
      {
        "name": "颜良＆文丑",
        "heroIds": [
          "h495"
        ],
        "skills": [
          [
            "huima"
          ],
          [
            "shanbing_bugua"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0w7h2iz",
    "name": "语料·周瑜张机灵帝",
    "source": "全语料扫描自动登记（命中 1 篇） 《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》(2019-04-16) https://stzb.163.com/strategy/zxtj/2019/04/16/21004_808980.html",
    "slots": [
      {
        "name": "灵帝",
        "heroIds": [
          "h101"
        ],
        "skills": [
          [
            "wenjiu_zhanjiang"
          ],
          [
            "lianzhan"
          ]
        ]
      },
      {
        "name": "周瑜",
        "heroIds": [
          "h31"
        ],
        "skills": [
          [
            "dashang_sanjun"
          ],
          [
            "hunshui_moyu"
          ]
        ]
      },
      {
        "name": "张机",
        "heroIds": [
          "h526"
        ],
        "skills": [
          [
            "jianzu_budai"
          ],
          [
            "jueshui_edi"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_03019ym",
    "name": "语料·吕蒙灵帝陈宫",
    "source": "全语料扫描自动登记（命中 1 篇） 《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》(2019-04-16) https://stzb.163.com/strategy/zxtj/2019/04/16/21004_808980.html",
    "slots": [
      {
        "name": "灵帝",
        "heroIds": [
          "h101"
        ],
        "skills": [
          [
            "daoxing_xianzu"
          ],
          [
            "heneishize"
          ]
        ]
      },
      {
        "name": "陈宫",
        "heroIds": [
          "h443"
        ],
        "skills": [
          [
            "yuanjun_mice"
          ],
          [
            "jihuo_zuogong"
          ]
        ]
      },
      {
        "name": "吕蒙",
        "heroIds": [
          "h35"
        ],
        "skills": [
          [
            "jijiao_zhishi"
          ],
          [
            "fanji_zhence"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1agwfq3",
    "name": "语料·孙策灵帝甄洛",
    "source": "全语料扫描自动登记（命中 1 篇） 《分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？》(2019-04-16) https://stzb.163.com/strategy/zxtj/2019/04/16/21004_808980.html",
    "slots": [
      {
        "name": "灵帝",
        "heroIds": [
          "h101"
        ],
        "skills": [
          [
            "huoji"
          ],
          [
            "lianzhan"
          ]
        ]
      },
      {
        "name": "甄洛",
        "heroIds": [
          "h15"
        ],
        "skills": [
          [
            "zhanbi_duanjin"
          ],
          [
            "yaoshu"
          ]
        ]
      },
      {
        "name": "孙策",
        "heroIds": [
          "h450"
        ],
        "skills": [
          [
            "bubu_weiyin"
          ],
          [
            "yuzhan_yuyong"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1howjyf",
    "name": "语料·夏侯惇曹操马云禄",
    "source": "全语料扫描自动登记（命中 1 篇） 《八大武将特性分析！“英雄纵横”赛季应该这么玩！》(2019-03-19) https://stzb.163.com/strategy/zxtj/2019/03/19/21004_804616.html",
    "slots": [
      {
        "name": "马云禄",
        "heroIds": [
          "h19"
        ],
        "skills": [
          [
            "bingjin"
          ],
          [
            "zhuiji"
          ]
        ]
      },
      {
        "name": "夏侯惇",
        "heroIds": [
          "h449"
        ],
        "skills": [
          [
            "yifudangguan"
          ],
          [
            "shanbing_bugua"
          ]
        ]
      },
      {
        "name": "曹操",
        "heroIds": [
          "h23"
        ],
        "skills": [
          [
            "bairen"
          ],
          [
            "gongqi_bubei"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：八大武将特性分析！“英雄纵横”赛季应该这么玩！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1p2cnvx",
    "name": "语料·关羽张飞黄忠",
    "source": "全语料扫描自动登记（命中 1 篇） 《八大武将特性分析！“英雄纵横”赛季应该这么玩！》(2019-03-19) https://stzb.163.com/strategy/zxtj/2019/03/19/21004_804616.html",
    "slots": [
      {
        "name": "黄忠",
        "heroIds": [
          "h442"
        ],
        "skills": [
          [
            "fangyuan"
          ],
          [
            "shanji"
          ]
        ]
      },
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "shiji"
          ],
          [
            "quanjun_tuji"
          ]
        ]
      },
      {
        "name": "张飞",
        "heroIds": [
          "h22"
        ],
        "skills": [
          [
            "mouding_houdong"
          ],
          [
            "yiji_dangqian"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：八大武将特性分析！“英雄纵横”赛季应该这么玩！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1akm7hi",
    "name": "语料·关羽司马懿法正",
    "source": "全语料扫描自动登记（命中 1 篇） 《八大武将特性分析！“英雄纵横”赛季应该这么玩！》(2019-03-19) https://stzb.163.com/strategy/zxtj/2019/03/19/21004_804616.html",
    "slots": [
      {
        "name": "司马懿",
        "heroIds": [
          "h472"
        ],
        "skills": [
          [
            "shenmou_yuanlv"
          ],
          [
            "chuge_siqi"
          ]
        ],
        "traits": [
          "草木皆兵"
        ]
      },
      {
        "name": "法正",
        "heroIds": [
          "h582"
        ],
        "skills": [
          [
            "zhanbi_duanjin"
          ],
          [
            "panzhen_shanshou"
          ]
        ]
      },
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "mouding_houdong"
          ],
          [
            "yiji_dangqian"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：八大武将特性分析！“英雄纵横”赛季应该这么玩！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_094u0tq",
    "name": "语料·孙权张机黄月英",
    "source": "全语料扫描自动登记（命中 1 篇） 《发育战斗两开花！新型开荒队让你征服赛季快速冲榜！》(2019-03-17) https://stzb.163.com/strategy/zxtj/2019/03/17/21004_804387.html",
    "slots": [
      {
        "name": "黄月英",
        "heroIds": [
          "h20"
        ],
        "skills": [
          [
            "chongzheng_qigu"
          ],
          [
            "chuge_siqi"
          ]
        ]
      },
      {
        "name": "张机",
        "heroIds": [
          "h526"
        ],
        "skills": [
          [
            "jianzu_budai"
          ],
          [
            "sanjun_zhizhong"
          ]
        ],
        "traits": [
          "健卒不殆 ",
          "草木皆兵"
        ]
      },
      {
        "name": "孙权",
        "heroIds": [
          "h30"
        ],
        "skills": [
          [
            "shiji"
          ],
          [
            "hunshui_moyu"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：发育战斗两开花！新型开荒队让你征服赛季快速冲榜！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_0umo3fe",
    "name": "语料·吕蒙诸葛亮陆逊",
    "source": "全语料扫描自动登记（命中 1 篇） 《核心战法如何体系化？战场取胜关键在于武将与战法的灵活搭配！》(2019-11-24) https://stzb.163.com/strategy/zfxq/2019/11/24/21006_850466.html",
    "slots": [
      {
        "name": "吕蒙",
        "heroIds": [
          "h35"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "daoxing_xianzu"
          ]
        ]
      },
      {
        "name": "陆逊",
        "heroIds": [
          "h478"
        ],
        "skills": [
          [
            "zhongmou_buxie"
          ],
          [
            "heneishize"
          ]
        ]
      },
      {
        "name": "诸葛亮",
        "heroIds": [
          "h496"
        ],
        "skills": [
          [
            "shenbing_tianjiang"
          ],
          [
            "dashang_sanjun"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：核心战法如何体系化？战场取胜关键在于武将与战法的灵活搭配！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_06h0tal",
    "name": "语料·张宁诸葛亮陆逊",
    "source": "全语料扫描自动登记（命中 1 篇） 《核心战法如何体系化？战场取胜关键在于武将与战法的灵活搭配！》(2019-11-24) https://stzb.163.com/strategy/zfxq/2019/11/24/21006_850466.html",
    "slots": [
      {
        "name": "陆逊",
        "heroIds": [
          "h478"
        ],
        "skills": [
          [
            "zhongmou_buxie"
          ],
          [
            "heneishize"
          ]
        ]
      },
      {
        "name": "诸葛亮",
        "heroIds": [
          "h496"
        ],
        "skills": [
          [
            "shenbing_tianjiang"
          ],
          [
            "dashang_sanjun"
          ]
        ]
      },
      {
        "name": "张宁",
        "heroIds": [
          "h474"
        ],
        "skills": [
          [
            "jianruo_gongmei"
          ],
          [
            "daoxing_xianzu"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：核心战法如何体系化？战场取胜关键在于武将与战法的灵活搭配！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_18mew8r",
    "name": "语料·孙策诸葛亮陆逊",
    "source": "全语料扫描自动登记（命中 1 篇） 《核心战法如何体系化？战场取胜关键在于武将与战法的灵活搭配！》(2019-11-24) https://stzb.163.com/strategy/zfxq/2019/11/24/21006_850466.html",
    "slots": [
      {
        "name": "孙策",
        "heroIds": [
          "h450"
        ],
        "skills": [
          [
            "danqijiuzhu"
          ],
          [
            "xingbing_zhiji"
          ]
        ]
      },
      {
        "name": "陆逊",
        "heroIds": [
          "h478"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "shuiyan_qijun"
          ]
        ]
      },
      {
        "name": "诸葛亮",
        "heroIds": [
          "h496"
        ],
        "skills": [
          [
            "yuanjun_mice"
          ],
          [
            "chuge_siqi"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：核心战法如何体系化？战场取胜关键在于武将与战法的灵活搭配！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_0iaslpq",
    "name": "语料·SP张角张宝张梁",
    "source": "全语料扫描自动登记（命中 1 篇） 《深谋+黄天的妖术诅咒刷新大法，黄天三宝战场环境新逆袭！》(2019-09-22) https://stzb.163.com/strategy/zfxq/2019/09/22/21006_833941.html",
    "slots": [
      {
        "name": "SP张角",
        "heroIds": [
          "h102014"
        ],
        "skills": [
          [
            "shenmou_yuanlv"
          ],
          [
            "fengsheng_heli"
          ]
        ],
        "troop": "轻骑"
      },
      {
        "name": "张宝",
        "heroIds": [
          "h562"
        ],
        "skills": [
          [
            "taoyuanjieyi"
          ],
          [
            "jifeng_xunlei"
          ]
        ],
        "troop": "弩兵"
      },
      {
        "name": "张梁",
        "heroIds": [
          "h557"
        ],
        "skills": [
          [
            "yifudangguan"
          ],
          [
            "panzhen_shanshou"
          ]
        ],
        "troop": "重步"
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：深谋+黄天的妖术诅咒刷新大法，黄天三宝战场环境新逆袭！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1qael5u",
    "name": "语料·SP徐庶庞统诸葛亮",
    "source": "全语料扫描自动登记（命中 1 篇） 《战法槽排序影响结果！释放顺序的奥秘你真的了解吗！》(2019-08-23) https://stzb.163.com/strategy/zfxq/2019/08/23/21006_829378.html",
    "slots": [
      {
        "name": "庞统",
        "heroIds": [
          "h477"
        ],
        "skills": [
          [
            "xingbing_zhiji"
          ],
          [
            "dingzujiangdong"
          ]
        ],
        "troop": "重步"
      },
      {
        "name": "诸葛亮",
        "heroIds": [
          "h496"
        ],
        "skills": [
          [
            "jueshui_edi"
          ],
          [
            "chongzheng_qigu"
          ]
        ],
        "troop": "弩兵"
      },
      {
        "name": "SP徐庶",
        "heroIds": [
          "h534"
        ],
        "skills": [
          [
            "zhongmou_buxie"
          ],
          [
            "jizhan"
          ]
        ],
        "troop": "轻骑"
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：战法槽排序影响结果！释放顺序的奥秘你真的了解吗！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0827ekt",
    "name": "语料·孙策祝融夫人蔡文姬",
    "source": "全语料扫描自动登记（命中 1 篇） 《祝融夫人领衔衡轭反击流体系，减伤反击配合恢复规避打破固有认知！》(2019-08-18) https://stzb.163.com/strategy/zfxq/2019/08/18/21006_828599.html",
    "slots": [
      {
        "name": "祝融夫人",
        "heroIds": [
          "h494"
        ],
        "skills": [
          [
            "jianzu_budai"
          ],
          [
            "huima"
          ]
        ]
      },
      {
        "name": "蔡文姬",
        "heroIds": [
          "h4"
        ],
        "skills": [
          [
            "henge"
          ],
          [
            "biqi_fengmang"
          ]
        ],
        "troop": "轻骑"
      },
      {
        "name": "孙策",
        "heroIds": [
          "h450"
        ],
        "skills": [
          [
            "yuzhan_yuyong"
          ],
          [
            "taoyuanjieyi"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：祝融夫人领衔衡轭反击流体系，减伤反击配合恢复规避打破固有认知！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1te8wzy",
    "name": "语料·孙策庞德祝融夫人",
    "source": "全语料扫描自动登记（命中 1 篇） 《祝融夫人领衔衡轭反击流体系，减伤反击配合恢复规避打破固有认知！》(2019-08-18) https://stzb.163.com/strategy/zfxq/2019/08/18/21006_828599.html",
    "slots": [
      {
        "name": "孙策",
        "heroIds": [
          "h450"
        ],
        "skills": [
          [
            "yuzhan_yuyong"
          ],
          [
            "taoyuanjieyi"
          ]
        ]
      },
      {
        "name": "祝融夫人",
        "heroIds": [
          "h494"
        ],
        "skills": [
          [
            "jianzu_budai"
          ],
          [
            "huima"
          ]
        ]
      },
      {
        "name": "庞德",
        "heroIds": [
          "h586"
        ],
        "skills": [
          [
            "henge"
          ],
          [
            "bairen"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：祝融夫人领衔衡轭反击流体系，减伤反击配合恢复规避打破固有认知！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_00qidjz",
    "name": "语料·刘备祝融夫人董卓",
    "source": "全语料扫描自动登记（命中 1 篇） 《祝融夫人领衔衡轭反击流体系，减伤反击配合恢复规避打破固有认知！》(2019-08-18) https://stzb.163.com/strategy/zfxq/2019/08/18/21006_828599.html",
    "slots": [
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "taoyuanjieyi"
          ],
          [
            "dingzujiangdong"
          ]
        ]
      },
      {
        "name": "董卓",
        "heroIds": [
          "h480"
        ],
        "skills": [
          [
            "fanjian"
          ],
          [
            "yaoshu"
          ]
        ]
      },
      {
        "name": "祝融夫人",
        "heroIds": [
          "h494"
        ],
        "skills": [
          [
            "jianzu_budai"
          ],
          [
            "huima"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：祝融夫人领衔衡轭反击流体系，减伤反击配合恢复规避打破固有认知！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_08z13nq",
    "name": "语料·祝融夫人董卓赵云",
    "source": "全语料扫描自动登记（命中 1 篇） 《祝融夫人领衔衡轭反击流体系，减伤反击配合恢复规避打破固有认知！》(2019-08-18) https://stzb.163.com/strategy/zfxq/2019/08/18/21006_828599.html",
    "slots": [
      {
        "name": "董卓",
        "heroIds": [
          "h480"
        ],
        "skills": [
          [
            "fanjian"
          ],
          [
            "yaoshu"
          ]
        ]
      },
      {
        "name": "祝融夫人",
        "heroIds": [
          "h494"
        ],
        "skills": [
          [
            "jianzu_budai"
          ],
          [
            "huima"
          ]
        ]
      },
      {
        "name": "赵云",
        "heroIds": [
          "h21"
        ],
        "skills": [
          [
            "bairen"
          ],
          [
            "taoyuanjieyi"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：祝融夫人领衔衡轭反击流体系，减伤反击配合恢复规避打破固有认知！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_00qjzqn",
    "name": "语料·刘备祝融夫人赵云",
    "source": "全语料扫描自动登记（命中 1 篇） 《祝融夫人领衔衡轭反击流体系，减伤反击配合恢复规避打破固有认知！》(2019-08-18) https://stzb.163.com/strategy/zfxq/2019/08/18/21006_828599.html",
    "slots": [
      {
        "name": "祝融夫人",
        "heroIds": [
          "h494"
        ],
        "skills": [
          [
            "jianzu_budai"
          ],
          [
            "huima"
          ]
        ]
      },
      {
        "name": "赵云",
        "heroIds": [
          "h21"
        ],
        "skills": [
          [
            "bairen"
          ],
          [
            "taoyuanjieyi"
          ]
        ]
      },
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "chongzheng_qigu"
          ],
          [
            "biqi_fengmang"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：祝融夫人领衔衡轭反击流体系，减伤反击配合恢复规避打破固有认知！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_0bfd1ra",
    "name": "语料·刘备张辽祝融夫人",
    "source": "全语料扫描自动登记（命中 1 篇） 《祝融夫人领衔衡轭反击流体系，减伤反击配合恢复规避打破固有认知！》(2019-08-18) https://stzb.163.com/strategy/zfxq/2019/08/18/21006_828599.html",
    "slots": [
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "chongzheng_qigu"
          ],
          [
            "biqi_fengmang"
          ]
        ]
      },
      {
        "name": "祝融夫人",
        "heroIds": [
          "h494"
        ],
        "skills": [
          [
            "jianzu_budai"
          ],
          [
            "huima"
          ]
        ]
      },
      {
        "name": "张辽",
        "heroIds": [
          "h27"
        ],
        "skills": [
          [
            "gongqi_bubei"
          ],
          [
            "changbing_fangzhen"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：祝融夫人领衔衡轭反击流体系，减伤反击配合恢复规避打破固有认知！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1fv6ehb",
    "name": "语料·关羽庞德祝融夫人",
    "source": "全语料扫描自动登记（命中 1 篇） 《祝融夫人领衔衡轭反击流体系，减伤反击配合恢复规避打破固有认知！》(2019-08-18) https://stzb.163.com/strategy/zfxq/2019/08/18/21006_828599.html",
    "slots": [
      {
        "name": "庞德",
        "heroIds": [
          "h586"
        ],
        "skills": [
          [
            "bairen"
          ],
          [
            "henge"
          ]
        ]
      },
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "mouding_houdong"
          ],
          [
            "quanjun_tuji"
          ]
        ]
      },
      {
        "name": "祝融夫人",
        "heroIds": [
          "h494"
        ],
        "skills": [
          [
            "leishi_yingji"
          ],
          [
            "jianzu_budai"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：祝融夫人领衔衡轭反击流体系，减伤反击配合恢复规避打破固有认知！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_0jd577d",
    "name": "语料·庞德张机祝融夫人",
    "source": "全语料扫描自动登记（命中 1 篇） 《百搭开荒双刀流体系，全新蛮兵肉刀阵容全解析！》(2019-08-15) https://stzb.163.com/strategy/zfxq/2019/08/15/21006_828246.html",
    "slots": [
      {
        "name": "祝融夫人",
        "heroIds": [
          "h494"
        ],
        "skills": [
          [
            "changbing_fangzhen"
          ],
          [
            "xianqu_tuji"
          ]
        ]
      },
      {
        "name": "张机",
        "heroIds": [
          "h526"
        ],
        "skills": [
          [
            "jianzu_budai"
          ],
          [
            "leishi_yingji"
          ]
        ]
      },
      {
        "name": "庞德",
        "heroIds": [
          "h586"
        ],
        "skills": [
          [
            "gongqi_bubei"
          ],
          [
            "bairen"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：百搭开荒双刀流体系，全新蛮兵肉刀阵容全解析！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1865jpm",
    "name": "语料·庞德祝融夫人貂蝉",
    "source": "全语料扫描自动登记（命中 1 篇） 《百搭开荒双刀流体系，全新蛮兵肉刀阵容全解析！》(2019-08-15) https://stzb.163.com/strategy/zfxq/2019/08/15/21006_828246.html",
    "slots": [
      {
        "name": "祝融夫人",
        "heroIds": [
          "h494"
        ],
        "skills": [
          [
            "jianzu_budai"
          ],
          [
            "huima"
          ]
        ]
      },
      {
        "name": "庞德",
        "heroIds": [
          "h586"
        ],
        "skills": [
          [
            "gongqi_bubei"
          ],
          [
            "bairen"
          ]
        ]
      },
      {
        "name": "貂蝉",
        "heroIds": [
          "h337"
        ],
        "skills": [
          [
            "chongzheng_qigu"
          ],
          [
            "qiongzui_mengda"
          ]
        ],
        "troop": "禁卫"
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：百搭开荒双刀流体系，全新蛮兵肉刀阵容全解析！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_052n0gu",
    "name": "语料·庞德甄洛祝融夫人",
    "source": "全语料扫描自动登记（命中 1 篇） 《百搭开荒双刀流体系，全新蛮兵肉刀阵容全解析！》(2019-08-15) https://stzb.163.com/strategy/zfxq/2019/08/15/21006_828246.html",
    "slots": [
      {
        "name": "祝融夫人",
        "heroIds": [
          "h494"
        ],
        "skills": [
          [
            "jianzu_budai"
          ],
          [
            "huima"
          ]
        ]
      },
      {
        "name": "甄洛",
        "heroIds": [
          "h15"
        ],
        "skills": [
          [
            "baizhan_jingbing"
          ],
          [
            "biqi_fengmang"
          ]
        ],
        "troop": "弓兵"
      },
      {
        "name": "庞德",
        "heroIds": [
          "h586"
        ],
        "skills": [
          [
            "gongqi_bubei"
          ],
          [
            "qiongzui_mengda"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：百搭开荒双刀流体系，全新蛮兵肉刀阵容全解析！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_03gt7j2",
    "name": "语料·刘备庞德祝融夫人",
    "source": "全语料扫描自动登记（命中 1 篇） 《百搭开荒双刀流体系，全新蛮兵肉刀阵容全解析！》(2019-08-15) https://stzb.163.com/strategy/zfxq/2019/08/15/21006_828246.html",
    "slots": [
      {
        "name": "庞德",
        "heroIds": [
          "h586"
        ],
        "skills": [
          [
            "gongqi_bubei"
          ],
          [
            "qiongzui_mengda"
          ]
        ]
      },
      {
        "name": "祝融夫人",
        "heroIds": [
          "h494"
        ],
        "skills": [
          [
            "jianzu_budai"
          ],
          [
            "huima"
          ]
        ]
      },
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "henge"
          ],
          [
            "yaoshu"
          ]
        ],
        "troop": "禁卫"
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：百搭开荒双刀流体系，全新蛮兵肉刀阵容全解析！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_14gsk5x",
    "name": "语料·吕蒙孙权陆逊",
    "source": "全语料扫描自动登记（命中 1 篇） 《【玄武洰流】的策略伤害竟是控制？一文深度理解周瑜正确定位！》(2019-08-11) https://stzb.163.com/strategy/zfxq/2019/08/11/21006_827414.html",
    "slots": [
      {
        "name": "陆逊",
        "heroIds": [
          "h478"
        ],
        "skills": [
          [
            "shimian_maifu"
          ],
          [
            "bugong"
          ]
        ]
      },
      {
        "name": "孙权",
        "heroIds": [
          "h30"
        ],
        "skills": [
          [
            "shenbing_tianjiang"
          ],
          [
            "hunshui_moyu"
          ]
        ]
      },
      {
        "name": "吕蒙",
        "heroIds": [
          "h35"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "jijiao_zhishi"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：【玄武洰流】的策略伤害竟是控制？一文深度理解周瑜正确定位！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1eb5vq1",
    "name": "语料·孙权朱儁陆逊",
    "source": "全语料扫描自动登记（命中 1 篇） 《【玄武洰流】的策略伤害竟是控制？一文深度理解周瑜正确定位！》(2019-08-11) https://stzb.163.com/strategy/zfxq/2019/08/11/21006_827414.html",
    "slots": [
      {
        "name": "陆逊",
        "heroIds": [
          "h478"
        ],
        "skills": [
          [
            "shimian_maifu"
          ],
          [
            "bugong"
          ]
        ]
      },
      {
        "name": "孙权",
        "heroIds": [
          "h30"
        ],
        "skills": [
          [
            "shenbing_tianjiang"
          ],
          [
            "hunshui_moyu"
          ]
        ]
      },
      {
        "name": "朱儁",
        "heroIds": [
          "h553"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "heyi"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：【玄武洰流】的策略伤害竟是控制？一文深度理解周瑜正确定位！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_057pfya",
    "name": "语料·张机朱儁皇甫嵩",
    "source": "全语料扫描自动登记（命中 1 篇） 《神兵大赏打造强稳定输出体系，掌握原理人人都可以拥有法刀！》(2019-08-08) https://stzb.163.com/strategy/zfxq/2019/08/08/21006_827176.html",
    "slots": [
      {
        "name": "朱儁",
        "heroIds": [
          "h553"
        ],
        "skills": [
          [
            "daoxing_xianzu"
          ],
          [
            "jianruo_gongmei"
          ]
        ]
      },
      {
        "name": "张机",
        "heroIds": [
          "h526"
        ],
        "skills": [
          [
            "shenbing_tianjiang"
          ],
          [
            "dashang_sanjun"
          ]
        ]
      },
      {
        "name": "皇甫嵩",
        "heroIds": [
          "h630"
        ],
        "skills": [
          [
            "jianzu_budai"
          ],
          [
            "leishi_yingji"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：神兵大赏打造强稳定输出体系，掌握原理人人都可以拥有法刀！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1l4edla",
    "name": "语料·关银屏刘备孙权",
    "source": "全语料扫描自动登记（命中 1 篇） 《法刀克星蜀步关银屏，后手高爆发变种阵容轻松取胜！》(2019-07-15) https://stzb.163.com/strategy/zfxq/2019/07/15/21006_822551.html",
    "slots": [
      {
        "name": "关银屏",
        "heroIds": [
          "h72"
        ],
        "skills": [
          [
            "yiji_dangqian"
          ],
          [
            "zheji_qianggong"
          ]
        ]
      },
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "fanjian"
          ],
          [
            "jianzu_budai"
          ]
        ]
      },
      {
        "name": "孙权",
        "heroIds": [
          "h30"
        ],
        "skills": [
          [
            "hunshui_moyu"
          ],
          [
            "shiji"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：法刀克星蜀步关银屏，后手高爆发变种阵容轻松取胜！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1iq8mru",
    "name": "语料·关银屏庞统张机",
    "source": "全语料扫描自动登记（命中 1 篇） 《法刀克星蜀步关银屏，后手高爆发变种阵容轻松取胜！》(2019-07-15) https://stzb.163.com/strategy/zfxq/2019/07/15/21006_822551.html",
    "slots": [
      {
        "name": "关银屏",
        "heroIds": [
          "h72"
        ],
        "skills": [
          [
            "yiji_dangqian"
          ],
          [
            "zheji_qianggong"
          ]
        ]
      },
      {
        "name": "张机",
        "heroIds": [
          "h526"
        ],
        "skills": [
          [
            "chongzheng_qigu"
          ],
          [
            "sanjun_zhizhong"
          ]
        ],
        "traits": [
          "草木皆兵"
        ]
      },
      {
        "name": "庞统",
        "heroIds": [
          "h477"
        ],
        "skills": [
          [
            "shiji"
          ],
          [
            "leishi_yingji"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：法刀克星蜀步关银屏，后手高爆发变种阵容轻松取胜！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0ogct3b",
    "name": "语料·朱儁贾诩陈宫",
    "source": "全语料扫描自动登记（命中 1 篇） 《伤害爆炸专咬主力！陈宫机枪队给你一发入魂新体验！》(2019-04-14) https://stzb.163.com/strategy/zfxq/2019/04/14/21006_808797.html",
    "slots": [
      {
        "name": "陈宫",
        "heroIds": [
          "h443"
        ],
        "skills": [
          [
            "chuge_siqi"
          ],
          [
            "zhongmou_buxie"
          ]
        ],
        "troop": "弩兵"
      },
      {
        "name": "贾诩",
        "heroIds": [
          "h618"
        ],
        "skills": [
          [
            "dashang_sanjun"
          ],
          [
            "jueshui_edi"
          ]
        ]
      },
      {
        "name": "朱儁",
        "heroIds": [
          "h553"
        ],
        "skills": [
          [
            "kongcheng"
          ],
          [
            "panzhen_shanshou"
          ]
        ],
        "troop": "弩兵"
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：伤害爆炸专咬主力！陈宫机枪队给你一发入魂新体验！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1217ayg",
    "name": "语料·孙策张辽马超",
    "source": "全语料扫描自动登记（命中 1 篇） 《参透这套菜刀核心逻辑，缺少武将也能组建强力菜刀！》(2019-04-04) https://stzb.163.com/strategy/zfxq/2019/04/04/21006_807447.html",
    "slots": [
      {
        "name": "马超",
        "heroIds": [
          "h13"
        ],
        "skills": [
          [
            "qiexin_duozhi"
          ],
          [
            "jiji_qihou"
          ]
        ],
        "troop": "轻骑"
      },
      {
        "name": "张辽",
        "heroIds": [
          "h27"
        ],
        "skills": [
          [
            "changbing_fangzhen"
          ],
          [
            "gongqi_bubei"
          ]
        ],
        "troop": "轻骑"
      },
      {
        "name": "孙策",
        "heroIds": [
          "h450"
        ],
        "skills": [
          [
            "jishi"
          ],
          [
            "yuzhan_yuyong"
          ]
        ],
        "troop": "重骑"
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：参透这套菜刀核心逻辑，缺少武将也能组建强力菜刀！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1noc1ix",
    "name": "语料·关羽张辽马超",
    "source": "全语料扫描自动登记（命中 1 篇） 《参透这套菜刀核心逻辑，缺少武将也能组建强力菜刀！》(2019-04-04) https://stzb.163.com/strategy/zfxq/2019/04/04/21006_807447.html",
    "slots": [
      {
        "name": "马超",
        "heroIds": [
          "h13"
        ],
        "skills": [
          [
            "qiexin_duozhi"
          ],
          [
            "wenjiu_zhanjiang"
          ]
        ],
        "troop": "轻骑"
      },
      {
        "name": "张辽",
        "heroIds": [
          "h27"
        ],
        "skills": [
          [
            "changbing_fangzhen"
          ],
          [
            "quanjun_tuji"
          ]
        ],
        "troop": "轻骑"
      },
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "yuangong_mice"
          ],
          [
            "bairen"
          ]
        ],
        "troop": "轻骑"
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：参透这套菜刀核心逻辑，缺少武将也能组建强力菜刀！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1sss2c2",
    "name": "语料·周泰孙策陆逊",
    "source": "全语料扫描自动登记（命中 1 篇） 《组完主力剩下的武将咋办？这个法则让你事半功倍！》(2019-04-01) https://stzb.163.com/strategy/zfxq/2019/04/01/21006_806897.html",
    "slots": [
      {
        "name": "陆逊",
        "heroIds": [
          "h478"
        ],
        "skills": [
          [
            "shengbing_qiuzhan"
          ],
          [
            "anfu_junxin"
          ]
        ]
      },
      {
        "name": "孙策",
        "heroIds": [
          "h450"
        ],
        "skills": [
          [
            "shanbing_bugua"
          ],
          [
            "yuzhan_yuyong"
          ]
        ]
      },
      {
        "name": "周泰",
        "heroIds": [
          "h589"
        ],
        "skills": [
          [
            "quanjun_tuji"
          ],
          [
            "zheji_qianggong"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：组完主力剩下的武将咋办？这个法则让你事半功倍！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_03rd7x3",
    "name": "语料·司马懿张春华曹操",
    "source": "全语料扫描自动登记（命中 1 篇） 《司马懿带队暴打主力！低谋武将请绕行！》(2019-02-13) https://stzb.163.com/strategy/zfxq/2019/02/13/21006_799139.html",
    "slots": [
      {
        "name": "张春华",
        "heroIds": [
          "h29"
        ],
        "skills": [
          [
            "anfu_junxin"
          ],
          [
            "yangjing_xurui"
          ]
        ]
      },
      {
        "name": "司马懿",
        "heroIds": [
          "h807"
        ],
        "skills": [
          [
            "yanfen_jizhen"
          ],
          [
            "mizhen"
          ]
        ],
        "troop": "禁卫"
      },
      {
        "name": "曹操",
        "heroIds": [
          "h23"
        ],
        "skills": [
          [
            "yifudangguan"
          ],
          [
            "shanbing_bugua"
          ]
        ],
        "troop": "重骑"
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：司马懿带队暴打主力！低谋武将请绕行！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1lxwon6",
    "name": "语料·吕布夏侯渊荀彧",
    "source": "全语料扫描自动登记（命中 1 篇） 《变种魏骑大测评！再也不纠结战法搭配啦！》(2018-03-25) https://stzb.163.com/strategy/zfxq/2018/03/25/21006_746148.html",
    "slots": [
      {
        "name": "夏侯渊",
        "heroIds": [
          "h435"
        ],
        "skills": [
          [
            "yiji_dangqian"
          ],
          [
            "zheji_qianggong"
          ]
        ]
      },
      {
        "name": "荀彧",
        "heroIds": [
          "h794"
        ],
        "skills": [
          [
            "yanfen_jizhen"
          ],
          [
            "hunshui_moyu"
          ]
        ]
      },
      {
        "name": "吕布",
        "heroIds": [
          "h479"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "fengshi"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：变种魏骑大测评！再也不纠结战法搭配啦！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_06o379d",
    "name": "语料·吕布田丰袁绍",
    "source": "全语料扫描自动登记（命中 1 篇） 《周仓&田丰解析：法刀救星登场，最强工具人上线？》(2022-04-10) https://stzb.163.com/strategy/wjxd/2022/04/10/21005_1012066.html",
    "slots": [
      {
        "name": "袁绍",
        "heroIds": [
          "h670"
        ],
        "skills": [
          [
            "sishuiguan"
          ],
          [
            "zheji_qianggong"
          ]
        ]
      },
      {
        "name": "吕布",
        "heroIds": [
          "h479"
        ],
        "skills": [
          [
            "yiji_dangqian"
          ],
          [
            "jishi"
          ]
        ]
      },
      {
        "name": "田丰",
        "heroIds": [
          "h692"
        ],
        "skills": [
          [
            "shenbing_tianjiang"
          ],
          [
            "dashang_sanjun"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：周仓&田丰解析：法刀救星登场，最强工具人上线？",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1d4cwce",
    "name": "语料·孙权田丰荀彧",
    "source": "全语料扫描自动登记（命中 1 篇） 《周仓&田丰解析：法刀救星登场，最强工具人上线？》(2022-04-10) https://stzb.163.com/strategy/wjxd/2022/04/10/21005_1012066.html",
    "slots": [
      {
        "name": "荀彧",
        "heroIds": [
          "h794"
        ],
        "skills": [
          [
            "shenmou_yuanlv"
          ],
          [
            "xichu_haizhang"
          ]
        ]
      },
      {
        "name": "田丰",
        "heroIds": [
          "h692"
        ],
        "skills": [
          [
            "sanjun_zhizhong"
          ],
          [
            "zhanbi_duanjin"
          ]
        ]
      },
      {
        "name": "孙权",
        "heroIds": [
          "h30"
        ],
        "skills": [
          [
            "shiji"
          ],
          [
            "hunshui_moyu"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：周仓&田丰解析：法刀救星登场，最强工具人上线？",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0i5n5jg",
    "name": "语料·关羽曹仁荀彧",
    "source": "全语料扫描自动登记（命中 1 篇） 《缺少法正组不起荀法关？这款双封体系或许适合你！》(2021-07-27) https://stzb.163.com/strategy/wjxd/2021/07/27/21005_962413.html",
    "slots": [
      {
        "name": "曹仁",
        "heroIds": [
          "h585"
        ],
        "skills": [
          [
            "leishi_yingji"
          ],
          [
            "dangyangqiao"
          ]
        ]
      },
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "mouding_houdong"
          ],
          [
            "quanjun_tuji"
          ]
        ]
      },
      {
        "name": "荀彧",
        "heroIds": [
          "h794"
        ],
        "skills": [
          [
            "bugong"
          ],
          [
            "heneishize"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：缺少法正组不起荀法关？这款双封体系或许适合你！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_16fj7o2",
    "name": "语料·严颜关羽曹操",
    "source": "全语料扫描自动登记（命中 1 篇） 《不怕混乱犹豫的百搭武将，菜刀和强袭骑兵的新思路！》(2019-11-18) https://stzb.163.com/strategy/wjxd/2019/11/18/21005_849307.html",
    "slots": [
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "mouding_houdong"
          ],
          [
            "yiji_dangqian"
          ]
        ]
      },
      {
        "name": "曹操",
        "heroIds": [
          "h23"
        ],
        "skills": [
          [
            "bairen"
          ],
          [
            "fanji_zhence"
          ]
        ]
      },
      {
        "name": "严颜",
        "heroIds": [
          "h631"
        ],
        "skills": [
          [
            "yifudangguan"
          ],
          [
            "yihuajiemu"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：不怕混乱犹豫的百搭武将，菜刀和强袭骑兵的新思路！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1wbarsh",
    "name": "语料·孙权孙策貂蝉",
    "source": "全语料扫描自动登记（命中 1 篇） 《瞬间爆发【霸王渡江】强势输出，免怯战XP孙策阵容全解析！》(2019-07-23) https://stzb.163.com/strategy/wjxd/2019/07/23/21005_824196.html",
    "slots": [
      {
        "name": "孙权",
        "heroIds": [
          "h30"
        ],
        "skills": [
          [
            "xingbing_zhiji"
          ],
          [
            "sanjun_zhizhong"
          ]
        ]
      },
      {
        "name": "孙策",
        "heroIds": [
          "h450"
        ],
        "skills": [
          [
            "yuzhan_yuyong"
          ],
          [
            "bubu_weiyin"
          ]
        ]
      },
      {
        "name": "貂蝉",
        "heroIds": [
          "h337"
        ],
        "skills": [
          [
            "chongzheng_qigu"
          ],
          [
            "taoyuanjieyi"
          ]
        ],
        "traits": [
          "草木皆兵"
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：瞬间爆发【霸王渡江】强势输出，免怯战XP孙策阵容全解析！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1xgmuko",
    "name": "语料·大乔孙策小乔",
    "source": "全语料扫描自动登记（命中 1 篇） 《瞬间爆发【霸王渡江】强势输出，免怯战XP孙策阵容全解析！》(2019-07-23) https://stzb.163.com/strategy/wjxd/2019/07/23/21005_824196.html",
    "slots": [
      {
        "name": "大乔",
        "heroIds": [
          "h619"
        ],
        "skills": [
          [
            "zhongmou_buxie"
          ],
          [
            "heneishize"
          ]
        ]
      },
      {
        "name": "孙策",
        "heroIds": [
          "h450"
        ],
        "skills": [
          [
            "yuzhan_yuyong"
          ],
          [
            "bubu_weiyin"
          ]
        ]
      },
      {
        "name": "小乔",
        "heroIds": [
          "h687"
        ],
        "skills": [
          [
            "shiji"
          ],
          [
            "hunshui_moyu"
          ]
        ],
        "traits": [
          "草木皆兵"
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：瞬间爆发【霸王渡江】强势输出，免怯战XP孙策阵容全解析！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1vop5sj",
    "name": "语料·关羽吕布姜维",
    "source": "全语料扫描自动登记（命中 1 篇） 《瞬间爆发【霸王渡江】强势输出，免怯战XP孙策阵容全解析！》(2019-07-23) https://stzb.163.com/strategy/wjxd/2019/07/23/21005_824196.html",
    "slots": [
      {
        "name": "姜维",
        "heroIds": [
          "h74"
        ],
        "skills": [
          [
            "shushu"
          ],
          [
            "chongzheng_qigu"
          ]
        ]
      },
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "yiji_dangqian"
          ],
          [
            "fengyiting"
          ]
        ],
        "traits": [
          "谋定"
        ]
      },
      {
        "name": "吕布",
        "heroIds": [
          "h479"
        ],
        "skills": [
          [
            "dingzujiangdong"
          ],
          [
            "zheji_qianggong"
          ]
        ],
        "traits": [
          "谋定"
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：瞬间爆发【霸王渡江】强势输出，免怯战XP孙策阵容全解析！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1vopes2",
    "name": "语料·关羽吕布孙策",
    "source": "全语料扫描自动登记（命中 1 篇） 《瞬间爆发【霸王渡江】强势输出，免怯战XP孙策阵容全解析！》(2019-07-23) https://stzb.163.com/strategy/wjxd/2019/07/23/21005_824196.html",
    "slots": [
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "yiji_dangqian"
          ],
          [
            "fengyiting"
          ]
        ],
        "traits": [
          "谋定"
        ]
      },
      {
        "name": "吕布",
        "heroIds": [
          "h479"
        ],
        "skills": [
          [
            "dingzujiangdong"
          ],
          [
            "zheji_qianggong"
          ]
        ],
        "traits": [
          "谋定"
        ]
      },
      {
        "name": "孙策",
        "heroIds": [
          "h450"
        ],
        "skills": [
          [
            "yuzhan_yuyong"
          ],
          [
            "bubu_weiyin"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：瞬间爆发【霸王渡江】强势输出，免怯战XP孙策阵容全解析！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1p29fn3",
    "name": "语料·关羽张飞赵云",
    "source": "全语料扫描自动登记（命中 1 篇） 《张飞新任“街道办主任”？一招【长坂之吼】摆平天下事！》(2019-05-20) https://stzb.163.com/strategy/wjxd/2019/05/20/21005_814151.html",
    "slots": [
      {
        "name": "张飞",
        "heroIds": [
          "h22"
        ],
        "skills": [
          [
            "insight_skill"
          ],
          [
            "shengbing_qiuzhan"
          ]
        ]
      },
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "mouding_houdong"
          ],
          [
            "quanjun_tuji"
          ]
        ]
      },
      {
        "name": "赵云",
        "heroIds": [
          "h21"
        ],
        "skills": [
          [
            "jianzu_budai"
          ],
          [
            "bairen"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：张飞新任“街道办主任”？一招【长坂之吼】摆平天下事！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1h20oux",
    "name": "语料·庞德张绣曹操",
    "source": "全语料扫描自动登记（命中 1 篇） 《“暴力奶妈”输出恢复两开花！双属性武将的巧妙搭配！》(2019-02-17) https://stzb.163.com/strategy/wjxd/2019/02/17/21005_799762.html",
    "slots": [
      {
        "name": "张绣",
        "heroIds": [
          "h620"
        ],
        "skills": [
          [
            "yuzhan_yuyong"
          ],
          [
            "bubu_weiyin"
          ]
        ],
        "troop": "重骑"
      },
      {
        "name": "曹操",
        "heroIds": [
          "h23"
        ],
        "skills": [
          [
            "panzhen_shanshou"
          ],
          [
            "fanji_zhence"
          ]
        ],
        "troop": "重骑"
      },
      {
        "name": "庞德",
        "heroIds": [
          "h586"
        ],
        "skills": [
          [
            "gongqi_bubei"
          ],
          [
            "qiongzui_mengda"
          ]
        ],
        "troop": "重骑"
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：“暴力奶妈”输出恢复两开花！双属性武将的巧妙搭配！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1l4lp60",
    "name": "语料·关银屏刘备董卓",
    "source": "全语料扫描自动登记（命中 1 篇） 《银龙孤胆究竟有何妙用？“揭秘”赵云七进七出的真相！》(2019-01-27) https://stzb.163.com/strategy/wjxd/2019/01/27/21005_797490.html",
    "slots": [
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "biqi_fengmang"
          ],
          [
            "yaoshu"
          ]
        ]
      },
      {
        "name": "关银屏",
        "heroIds": [
          "h72"
        ],
        "skills": [
          [
            "yiji_dangqian"
          ],
          [
            "zheji_qianggong"
          ]
        ]
      },
      {
        "name": "董卓",
        "heroIds": [
          "h480"
        ],
        "skills": [
          [
            "jianzu_budai"
          ],
          [
            "baizhan_jingbing"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：银龙孤胆究竟有何妙用？“揭秘”赵云七进七出的真相！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_0r0ah2a",
    "name": "语料·关羽关银屏刘备",
    "source": "全语料扫描自动登记（命中 1 篇） 《我的“暴力”你无法想象！三款蜀国国家队任君选择！》(2019-01-22) https://stzb.163.com/strategy/wjxd/2019/01/22/21005_796664.html",
    "slots": [
      {
        "name": "关银屏",
        "heroIds": [
          "h72"
        ],
        "skills": [
          [
            "yiji_dangqian"
          ],
          [
            "jishi"
          ]
        ],
        "points": "全攻",
        "troop": "禁卫"
      },
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "chongzheng_qigu"
          ]
        ],
        "points": "全谋",
        "troop": "禁卫"
      },
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "shiji"
          ],
          [
            "quanjun_tuji"
          ]
        ],
        "points": "全谋",
        "troop": "轻骑"
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：我的“暴力”你无法想象！三款蜀国国家队任君选择！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_0wlqx2j",
    "name": "语料·关羽刘备诸葛亮",
    "source": "全语料扫描自动登记（命中 1 篇） 《我的“暴力”你无法想象！三款蜀国国家队任君选择！》(2019-01-22) https://stzb.163.com/strategy/wjxd/2019/01/22/21005_796664.html",
    "slots": [
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "yiji_dangqian"
          ],
          [
            "mouding_houdong"
          ]
        ],
        "points": "全攻",
        "troop": "轻骑"
      },
      {
        "name": "诸葛亮",
        "heroIds": [
          "h496"
        ],
        "skills": [
          [
            "jueshui_edi"
          ],
          [
            "heneishize"
          ]
        ],
        "points": "全谋",
        "troop": "弩兵"
      },
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "jianzu_budai"
          ],
          [
            "xingbing_zhiji"
          ]
        ],
        "points": "全谋",
        "troop": "禁卫"
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：我的“暴力”你无法想象！三款蜀国国家队任君选择！",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_0liegyg",
    "name": "语料·关羽曹操荀彧",
    "source": "全语料扫描自动登记（命中 1 篇） 《【谋定后动】+【始计】，“双洞察”体系能否大放异彩？》 https://m.ds.163.com/article/5c11c2bf8ec3326fc89bccdf",
    "slots": [
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "mouding_houdong"
          ],
          [
            "yiji_dangqian"
          ]
        ]
      },
      {
        "name": "荀彧",
        "heroIds": [
          "h24"
        ],
        "skills": [
          [
            "shiji"
          ],
          [
            "jihuo_zuogong"
          ]
        ]
      },
      {
        "name": "曹操",
        "heroIds": [
          "h23"
        ],
        "skills": [
          [
            "yifudangguan"
          ],
          [
            "shanbing_bugua"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：【谋定后动】+【始计】，“双洞察”体系能否大放异彩？",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1ky3ode",
    "name": "语料·关羽刘备法正",
    "source": "全语料扫描自动登记（命中 1 篇） 《【谋定后动】+【始计】，“双洞察”体系能否大放异彩？》 https://m.ds.163.com/article/5c11c2bf8ec3326fc89bccdf",
    "slots": [
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "zhanbi_duanjin"
          ],
          [
            "xingbing_zhiji"
          ]
        ]
      },
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "mouding_houdong"
          ],
          [
            "yiji_dangqian"
          ]
        ]
      },
      {
        "name": "法正",
        "heroIds": [
          "h582"
        ],
        "skills": [
          [
            "fengshi"
          ],
          [
            "panzhen_shanshou"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：【谋定后动】+【始计】，“双洞察”体系能否大放异彩？",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1r9itto",
    "name": "语料·刘备孙权曹操",
    "source": "全语料扫描自动登记（命中 1 篇） 《皇裔流离：刘备体系全面解析》 https://m.ds.163.com/article/5c68a4034ebd8e345cb74dbd",
    "slots": [
      {
        "name": "孙权",
        "heroIds": [
          "h30"
        ],
        "skills": [
          [
            "chongzheng_qigu"
          ],
          [
            "sanjun_zhizhong"
          ]
        ]
      },
      {
        "name": "曹操",
        "heroIds": [
          "h23"
        ],
        "skills": [
          [
            "fanjian"
          ],
          [
            "yaoshu"
          ]
        ]
      },
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "xingbing_zhiji"
          ],
          [
            "jianzu_budai"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：皇裔流离：刘备体系全面解析",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1ldt10n",
    "name": "语料·夏侯渊张辽荀彧",
    "source": "全语料扫描自动登记（命中 1 篇） 《战法改动后张辽的四种使用思路》 https://m.ds.163.com/article/61ebf6ff3408360001d45454",
    "slots": [
      {
        "name": "张辽",
        "heroIds": [
          "h27"
        ],
        "skills": [
          [
            "fengshi"
          ],
          [
            "zhanbi_duanjin"
          ]
        ]
      },
      {
        "name": "荀彧",
        "heroIds": [
          "h794"
        ],
        "skills": [
          [
            "shiji"
          ],
          [
            "jihuo_zuogong"
          ]
        ]
      },
      {
        "name": "夏侯渊",
        "heroIds": [
          "h435"
        ],
        "skills": [
          [
            "yiji_dangqian"
          ],
          [
            "zheji_qianggong"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：战法改动后张辽的四种使用思路",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_0fsrh6k",
    "name": "语料·凌统张辽甘宁",
    "source": "全语料扫描自动登记（命中 1 篇） 《张辽率队冲锋之小甘宁碰瓷队》 https://m.ds.163.com/article/5ea99e4a7c87220932c1fca9",
    "slots": [
      {
        "name": "张辽",
        "heroIds": [
          "h27"
        ],
        "skills": [
          [
            "gongqi_bubei"
          ],
          [
            "changbing_fangzhen"
          ]
        ]
      },
      {
        "name": "甘宁",
        "heroIds": [
          "h34"
        ],
        "skills": [
          [
            "wenjiu_zhanjiang"
          ],
          [
            "jiji_qihou"
          ]
        ]
      },
      {
        "name": "凌统",
        "heroIds": [
          "h616"
        ],
        "skills": [
          [
            "fanji_zhice"
          ],
          [
            "yuangong_zhiche"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：张辽率队冲锋之小甘宁碰瓷队",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1b0ufjm",
    "name": "语料·曹仁荀彧郭嘉",
    "source": "全语料扫描自动登记（命中 1 篇） 《荀彧常见队伍盘点》 https://m.ds.163.com/article/62021927c5a325000126ac6d",
    "slots": [
      {
        "name": "荀彧",
        "heroIds": [
          "h794"
        ],
        "skills": [
          [
            "bugong"
          ],
          [
            "chuge_siqi"
          ]
        ]
      },
      {
        "name": "郭嘉",
        "heroIds": [
          "h476"
        ],
        "skills": [
          [
            "luolei"
          ],
          [
            "mizhen"
          ]
        ]
      },
      {
        "name": "曹仁",
        "heroIds": [
          "h585"
        ],
        "skills": [
          [
            "zhanbi_duanjin"
          ],
          [
            "kongcheng"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：荀彧常见队伍盘点",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_048a1pc",
    "name": "语料·夏侯渊贾诩郭嘉",
    "source": "全语料扫描自动登记（命中 1 篇） 《荀彧常见队伍盘点》 https://m.ds.163.com/article/62021927c5a325000126ac6d",
    "slots": [
      {
        "name": "夏侯渊",
        "heroIds": [
          "h435"
        ],
        "skills": [
          [
            "yiji_dangqian"
          ],
          [
            "zheji_qianggong"
          ]
        ]
      },
      {
        "name": "郭嘉",
        "heroIds": [
          "h476"
        ],
        "skills": [
          [
            "luolei"
          ],
          [
            "mizhen"
          ]
        ]
      },
      {
        "name": "贾诩",
        "heroIds": [
          "h618"
        ],
        "skills": [
          [
            "zhanbi_duanjin"
          ],
          [
            "qingnang_miyao"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：荀彧常见队伍盘点",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0ibh6b5",
    "name": "语料·夏侯渊荀彧贾诩",
    "source": "全语料扫描自动登记（命中 1 篇） 《荀彧常见队伍盘点》 https://m.ds.163.com/article/62021927c5a325000126ac6d",
    "slots": [
      {
        "name": "夏侯渊",
        "heroIds": [
          "h435"
        ],
        "skills": [
          [
            "yiji_dangqian"
          ],
          [
            "zheji_qianggong"
          ]
        ]
      },
      {
        "name": "荀彧",
        "heroIds": [
          "h794"
        ],
        "skills": [
          [
            "shiji"
          ],
          [
            "hunshui_moyu"
          ]
        ]
      },
      {
        "name": "贾诩",
        "heroIds": [
          "h618"
        ],
        "skills": [
          [
            "zhanbi_duanjin"
          ],
          [
            "qingnang_miyao"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：荀彧常见队伍盘点",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1r8ap6j",
    "name": "语料·妲己荀彧郭嘉",
    "source": "全语料扫描自动登记（命中 1 篇） 《荀彧常见队伍盘点》 https://m.ds.163.com/article/62021927c5a325000126ac6d",
    "slots": [
      {
        "name": "荀彧",
        "heroIds": [
          "h794"
        ],
        "skills": [
          [
            "fengsheng_heli"
          ],
          [
            "heneishize"
          ]
        ]
      },
      {
        "name": "郭嘉",
        "heroIds": [
          "h476"
        ],
        "skills": [
          [
            "libing_mousheng"
          ],
          [
            "shiji"
          ]
        ]
      },
      {
        "name": "妲己",
        "heroIds": [
          "h372"
        ],
        "skills": [
          [
            "leishi_yingji"
          ],
          [
            "bubu_weiyin"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：荀彧常见队伍盘点",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1bsvi9c",
    "name": "语料·周泰荀彧郭嘉",
    "source": "全语料扫描自动登记（命中 1 篇） 《荀彧常见队伍盘点》 https://m.ds.163.com/article/62021927c5a325000126ac6d",
    "slots": [
      {
        "name": "荀彧",
        "heroIds": [
          "h794"
        ],
        "skills": [
          [
            "fengsheng_heli"
          ],
          [
            "heneishize"
          ]
        ]
      },
      {
        "name": "郭嘉",
        "heroIds": [
          "h476"
        ],
        "skills": [
          [
            "libing_mousheng"
          ],
          [
            "jihuo_zuogong"
          ]
        ]
      },
      {
        "name": "周泰",
        "heroIds": [
          "h589"
        ],
        "skills": [
          [
            "jijiao_zhishi"
          ],
          [
            "shanbing_bugua"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：荀彧常见队伍盘点",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0ta2li1",
    "name": "语料·刘备周泰荀彧",
    "source": "全语料扫描自动登记（命中 1 篇） 《荀彧常见队伍盘点》 https://m.ds.163.com/article/62021927c5a325000126ac6d",
    "slots": [
      {
        "name": "荀彧",
        "heroIds": [
          "h794"
        ],
        "skills": [
          [
            "fengsheng_heli"
          ],
          [
            "heneishize"
          ]
        ]
      },
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "bubu_weiyin"
          ],
          [
            "henge"
          ]
        ]
      },
      {
        "name": "周泰",
        "heroIds": [
          "h589"
        ],
        "skills": [
          [
            "jijiao_zhishi"
          ],
          [
            "shanbing_bugua"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：荀彧常见队伍盘点",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1cq74cs",
    "name": "语料·华雄法正荀彧",
    "source": "全语料扫描自动登记（命中 1 篇） 《 关羽常见队伍盘点 》 https://m.ds.163.com/article/6209ac4cc3e1e5000149ef0b",
    "slots": [
      {
        "name": "华雄",
        "heroIds": [
          "h647"
        ],
        "skills": [
          [
            "jishi"
          ],
          [
            "yiji_dangqian"
          ]
        ]
      },
      {
        "name": "荀彧",
        "heroIds": [
          "h794"
        ],
        "skills": [
          [
            "shiji"
          ],
          [
            "jihuo_zuogong"
          ]
        ]
      },
      {
        "name": "法正",
        "heroIds": [
          "h582"
        ],
        "skills": [
          [
            "fengshi"
          ],
          [
            "zhanbi_duanjin"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）： 关羽常见队伍盘点 ",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0liingu",
    "name": "语料·关羽曹操马岱",
    "source": "全语料扫描自动登记（命中 1 篇） 《 关羽常见队伍盘点 》 https://m.ds.163.com/article/6209ac4cc3e1e5000149ef0b",
    "slots": [
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "mouding_houdong"
          ],
          [
            "quanjun_tuji"
          ]
        ]
      },
      {
        "name": "曹操",
        "heroIds": [
          "h23"
        ],
        "skills": [
          [
            "bairen"
          ],
          [
            "gongqi_bubei"
          ]
        ]
      },
      {
        "name": "马岱",
        "heroIds": [
          "h615"
        ],
        "skills": [
          [
            "zhanbi_duanjin"
          ],
          [
            "panzhen_shanshou"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）： 关羽常见队伍盘点 ",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0tlurf0",
    "name": "语料·夏侯惇曹操赵云",
    "source": "全语料扫描自动登记（命中 1 篇） 《 关羽常见队伍盘点 》 https://m.ds.163.com/article/6209ac4cc3e1e5000149ef0b",
    "slots": [
      {
        "name": "赵云",
        "heroIds": [
          "h21"
        ],
        "skills": [
          [
            "jishi"
          ],
          [
            "yiji_dangqian"
          ]
        ]
      },
      {
        "name": "曹操",
        "heroIds": [
          "h23"
        ],
        "skills": [
          [
            "bairen"
          ],
          [
            "fanji_zhence"
          ]
        ]
      },
      {
        "name": "夏侯惇",
        "heroIds": [
          "h449"
        ],
        "skills": [
          [
            "yifudangguan"
          ],
          [
            "shanbing_bugua"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）： 关羽常见队伍盘点 ",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0h9aura",
    "name": "语料·关羽夏侯惇赵云",
    "source": "全语料扫描自动登记（命中 1 篇） 《 关羽常见队伍盘点 》 https://m.ds.163.com/article/6209ac4cc3e1e5000149ef0b",
    "slots": [
      {
        "name": "赵云",
        "heroIds": [
          "h21"
        ],
        "skills": [
          [
            "jishi"
          ],
          [
            "yiji_dangqian"
          ]
        ]
      },
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "mouding_houdong"
          ],
          [
            "quanjun_tuji"
          ]
        ]
      },
      {
        "name": "夏侯惇",
        "heroIds": [
          "h449"
        ],
        "skills": [
          [
            "yifudangguan"
          ],
          [
            "shanbing_bugua"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）： 关羽常见队伍盘点 ",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1kycnla",
    "name": "语料·关羽刘备黄忠",
    "source": "全语料扫描自动登记（命中 1 篇） 《 关羽常见队伍盘点 》 https://m.ds.163.com/article/6209ac4cc3e1e5000149ef0b",
    "slots": [
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "sanjun_zhizhong"
          ],
          [
            "chongzheng_qigu"
          ]
        ]
      },
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "mouding_houdong"
          ],
          [
            "quanjun_tuji"
          ]
        ]
      },
      {
        "name": "黄忠",
        "heroIds": [
          "h442"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "shanbing_bugua"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）： 关羽常见队伍盘点 ",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0p4k3xm",
    "name": "语料·关羽姜维祝融夫人",
    "source": "全语料扫描自动登记（命中 1 篇） 《 关羽常见队伍盘点 》 https://m.ds.163.com/article/6209ac4cc3e1e5000149ef0b",
    "slots": [
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "mouding_houdong"
          ],
          [
            "yiji_dangqian"
          ]
        ]
      },
      {
        "name": "祝融夫人",
        "heroIds": [
          "h494"
        ],
        "skills": [
          [
            "leishi_yingji"
          ],
          [
            "jianzu_budai"
          ]
        ]
      },
      {
        "name": "姜维",
        "heroIds": [
          "h74"
        ],
        "skills": [
          [
            "xingbing_zhiji"
          ],
          [
            "zhanbi_duanjin"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）： 关羽常见队伍盘点 ",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_02e4rad",
    "name": "语料·司马昭张绣文鸯",
    "source": "全语料扫描自动登记（命中 1 篇） 《司马昭借刀队》 https://m.ds.163.com/article/677c6e86897d074496dda66c",
    "slots": [
      {
        "name": "文鸯",
        "heroIds": [
          "h704"
        ],
        "skills": [
          [
            "xianqu_tuji"
          ],
          [
            "wenjiu_zhanjiang"
          ]
        ],
        "traits": [
          "盛气凌敌"
        ]
      },
      {
        "name": "司马昭",
        "heroIds": [
          "h702"
        ],
        "skills": [
          [
            "gongqi_bubei"
          ],
          [
            "dashang_sanjun"
          ]
        ]
      },
      {
        "name": "张绣",
        "heroIds": [
          "h620"
        ],
        "skills": [
          [
            "jizhan"
          ],
          [
            "jixian_yuanjin"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：司马昭借刀队",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0aq01l9",
    "name": "语料·周泰庞统陆抗",
    "source": "全语料扫描自动登记（命中 1 篇） 《To萌新·一赛季周泰解析》 https://m.ds.163.com/article/5c7e4ff566636f7156771683",
    "slots": [
      {
        "name": "庞统",
        "heroIds": [
          "h477"
        ],
        "skills": [
          [
            "biqi_fengmang"
          ],
          [
            "chongzheng_qigu"
          ]
        ]
      },
      {
        "name": "陆抗",
        "heroIds": [
          "h574"
        ],
        "skills": [
          [
            "jueshui_edi"
          ],
          [
            "fanjian"
          ]
        ]
      },
      {
        "name": "周泰",
        "heroIds": [
          "h589"
        ],
        "skills": [
          [
            "daoxing_xianzu"
          ],
          [
            "jianruo_gongmei"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：To萌新·一赛季周泰解析",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_12b9y3t",
    "name": "语料·吕蒙太史慈孙权",
    "source": "全语料扫描自动登记（命中 1 篇） 《白衣渡江：吴弓吕蒙全面解析及阵容推荐》 https://m.ds.163.com/article/5c7e04ba7c872224e17eb3c3",
    "slots": [
      {
        "name": "孙权",
        "heroIds": [
          "h30"
        ],
        "skills": [
          [
            "shenbing_tianjiang"
          ],
          [
            "dashang_sanjun"
          ]
        ]
      },
      {
        "name": "吕蒙",
        "heroIds": [
          "h35"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "jijiao_zhishi"
          ]
        ]
      },
      {
        "name": "太史慈",
        "heroIds": [
          "h90"
        ],
        "skills": [
          [
            "lianzhan"
          ],
          [
            "wenjiu_zhanjiang"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：白衣渡江：吴弓吕蒙全面解析及阵容推荐",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_07lofc6",
    "name": "语料·吕蒙周瑜甘宁",
    "source": "全语料扫描自动登记（命中 1 篇） 《白衣渡江：吴弓吕蒙全面解析及阵容推荐》 https://m.ds.163.com/article/5c7e04ba7c872224e17eb3c3",
    "slots": [
      {
        "name": "吕蒙",
        "heroIds": [
          "h35"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "jijiao_zhishi"
          ]
        ]
      },
      {
        "name": "周瑜",
        "heroIds": [
          "h31"
        ],
        "skills": [
          [
            "shengdong_jixi"
          ],
          [
            "chuge_siqi"
          ]
        ]
      },
      {
        "name": "甘宁",
        "heroIds": [
          "h34"
        ],
        "skills": [
          [
            "xianqu_tuji"
          ],
          [
            "wenjiu_zhanjiang"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：白衣渡江：吴弓吕蒙全面解析及阵容推荐",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_0pvuocy",
    "name": "语料·吕蒙甘宁陆逊",
    "source": "全语料扫描自动登记（命中 1 篇） 《白衣渡江：吴弓吕蒙全面解析及阵容推荐》 https://m.ds.163.com/article/5c7e04ba7c872224e17eb3c3",
    "slots": [
      {
        "name": "甘宁",
        "heroIds": [
          "h34"
        ],
        "skills": [
          [
            "xianqu_tuji"
          ],
          [
            "wenjiu_zhanjiang"
          ]
        ]
      },
      {
        "name": "吕蒙",
        "heroIds": [
          "h35"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "jijiao_zhishi"
          ]
        ]
      },
      {
        "name": "陆逊",
        "heroIds": [
          "h478"
        ],
        "skills": [
          [
            "bugong"
          ],
          [
            "shimian_maifu"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：白衣渡江：吴弓吕蒙全面解析及阵容推荐",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_0pijxx4",
    "name": "语料·吕蒙朱儁陆抗",
    "source": "全语料扫描自动登记（命中 1 篇） 《白衣渡江：吴弓吕蒙全面解析及阵容推荐》 https://m.ds.163.com/article/5c7e04ba7c872224e17eb3c3",
    "slots": [
      {
        "name": "朱儁",
        "heroIds": [
          "h553"
        ],
        "skills": [
          [
            "heyi"
          ],
          [
            "fanji_zhence"
          ]
        ]
      },
      {
        "name": "陆抗",
        "heroIds": [
          "h574"
        ],
        "skills": [
          [
            "dashang_sanjun"
          ],
          [
            "shenbing_tianjiang"
          ]
        ]
      },
      {
        "name": "吕蒙",
        "heroIds": [
          "h35"
        ],
        "skills": [
          [
            "daoxing_xianzu"
          ],
          [
            "jianruo_gongmei"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：白衣渡江：吴弓吕蒙全面解析及阵容推荐",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_09erwht",
    "name": "语料·刘备张宁曹操",
    "source": "全语料扫描自动登记（命中 1 篇） 《主城五队详细解析及缺少核心武将的主城五队》 https://m.ds.163.com/article/62711518849ee20001bdde3f",
    "slots": [
      {
        "name": "张宁",
        "heroIds": [
          "h474"
        ],
        "skills": [
          [
            "sanjun_zhizhong"
          ],
          [
            "zhongmou_buxie"
          ]
        ]
      },
      {
        "name": "曹操",
        "heroIds": [
          "h23"
        ],
        "skills": [
          [
            "yifudangguan"
          ],
          [
            "gongqi_bubei"
          ]
        ]
      },
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "bubu_weiyin"
          ],
          [
            "yaoshu"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：主城五队详细解析及缺少核心武将的主城五队",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_0emtqt7",
    "name": "语料·张宁曹操木鹿大王",
    "source": "全语料扫描自动登记（命中 1 篇） 《撸铁新思路张宁吸星撸铁队》 https://m.ds.163.com/article/6756d790a41e9f41ca33d384",
    "slots": [
      {
        "name": "张宁",
        "heroIds": [
          "h474"
        ],
        "skills": [
          [
            "zhongmou_buxie"
          ],
          [
            "heneishize"
          ]
        ]
      },
      {
        "name": "曹操",
        "heroIds": [
          "h23"
        ],
        "skills": [
          [
            "gongqi_bubei"
          ],
          [
            "hunshui_moyu"
          ]
        ]
      },
      {
        "name": "木鹿大王",
        "heroIds": [
          "h452"
        ],
        "skills": [
          [
            "baizhan_wuqie"
          ],
          [
            "huima"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：撸铁新思路张宁吸星撸铁队",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1yl7z7b",
    "name": "语料·刘备司马徽孙权",
    "source": "全语料扫描自动登记（命中 1 篇） 《 S1必看！司马徽&冯嫽超强搭配思路》 https://m.ds.163.com/article/69ad3946f7238418f7880933",
    "slots": [
      {
        "name": "司马徽",
        "heroIds": [
          "h811"
        ],
        "skills": [
          [
            "yuanjun_mice"
          ],
          [
            "zhanbi_duanjin"
          ]
        ]
      },
      {
        "name": "孙权",
        "heroIds": [
          "h30"
        ],
        "skills": [
          [
            "shiji"
          ],
          [
            "hunshui_moyu"
          ]
        ]
      },
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "hezong_lianheng"
          ],
          [
            "bairen"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）： S1必看！司马徽&冯嫽超强搭配思路",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1tqmjea",
    "name": "语料·吕蒙张郃曹操",
    "source": "全语料扫描自动登记（命中 1 篇） 《武将志——张郃，张郃玩法大全》 https://m.ds.163.com/article/63e926657442470001dde5cd",
    "slots": [
      {
        "name": "张郃",
        "heroIds": [
          "h593"
        ],
        "skills": [
          [
            "jishi"
          ],
          [
            "sishuiguan"
          ]
        ]
      },
      {
        "name": "吕蒙",
        "heroIds": [
          "h35"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "heneishize"
          ]
        ]
      },
      {
        "name": "曹操",
        "heroIds": [
          "h23"
        ],
        "skills": [
          [
            "shenbing_tianjiang"
          ],
          [
            "dashang_sanjun"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：武将志——张郃，张郃玩法大全",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0s65jmt",
    "name": "语料·吕蒙甄洛马岱",
    "source": "全语料扫描自动登记（命中 1 篇） 《《族阀崛兴》赛季解析》 https://m.ds.163.com/article/601a6b6c12b80d6ddf70f165",
    "slots": [
      {
        "name": "甄洛",
        "heroIds": [
          "h15"
        ],
        "skills": [
          [
            "hunshui_moyu"
          ],
          [
            "heneishize"
          ]
        ]
      },
      {
        "name": "吕蒙",
        "heroIds": [
          "h35"
        ],
        "skills": [
          [
            "daoxing_xianzu"
          ],
          [
            "jueshui_edi"
          ]
        ]
      },
      {
        "name": "马岱",
        "heroIds": [
          "h615"
        ],
        "skills": [
          [
            "panzhen_shanshou"
          ],
          [
            "bairen"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：《族阀崛兴》赛季解析",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1b4lomt",
    "name": "语料·凌统甘宁郭嘉",
    "source": "全语料扫描自动登记（命中 1 篇） 《4星郭嘉全面解析：不吃属性，全能选手》 https://m.ds.163.com/article/6029deb24ebd8e608d7d758b",
    "slots": [
      {
        "name": "郭嘉",
        "heroIds": [
          "h476"
        ],
        "skills": [
          [
            "changbing_fangzhen"
          ],
          [
            "mizhen"
          ]
        ]
      },
      {
        "name": "甘宁",
        "heroIds": [
          "h34"
        ],
        "skills": [
          [
            "xianqu_tuji"
          ],
          [
            "wenjiu_zhanjiang"
          ]
        ],
        "troop": "弩兵"
      },
      {
        "name": "凌统",
        "heroIds": [
          "h616"
        ],
        "skills": [
          [
            "baizhan_jingbing"
          ],
          [
            "pohun"
          ]
        ],
        "troop": "弩兵"
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：4星郭嘉全面解析：不吃属性，全能选手",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_10ftllp",
    "name": "语料·张春华甘宁郭嘉",
    "source": "全语料扫描自动登记（命中 1 篇） 《4星郭嘉全面解析：不吃属性，全能选手》 https://m.ds.163.com/article/6029deb24ebd8e608d7d758b",
    "slots": [
      {
        "name": "郭嘉",
        "heroIds": [
          "h476"
        ],
        "skills": [
          [
            "shenbing_tianjiang"
          ],
          [
            "gongqi_bubei"
          ]
        ],
        "troop": "轻骑"
      },
      {
        "name": "甘宁",
        "heroIds": [
          "h34"
        ],
        "skills": [
          [
            "xianqu_tuji"
          ],
          [
            "wenjiu_zhanjiang"
          ]
        ],
        "troop": "重步"
      },
      {
        "name": "张春华",
        "heroIds": [
          "h29"
        ],
        "skills": [
          [
            "jifeng_xunlei"
          ],
          [
            "luolei"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：4星郭嘉全面解析：不吃属性，全能选手",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_0445bep",
    "name": "语料·曹纯王异马超",
    "source": "全语料扫描自动登记（命中 1 篇） 《马超常见队伍盘点》 https://m.ds.163.com/article/6205d67074424700017bcf04",
    "slots": [
      {
        "name": "王异",
        "heroIds": [
          "h28"
        ],
        "skills": [
          [
            "wenfa"
          ],
          [
            "zhongmou_buxie"
          ]
        ]
      },
      {
        "name": "马超",
        "heroIds": [
          "h13"
        ],
        "skills": [
          [
            "jiji_qihou"
          ],
          [
            "qiexin_duozhi"
          ]
        ]
      },
      {
        "name": "曹纯",
        "heroIds": [
          "h498"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "changbing_fangzhen"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：马超常见队伍盘点",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1ydetc3",
    "name": "语料·张机张辽马超",
    "source": "全语料扫描自动登记（命中 1 篇） 《马超常见队伍盘点》 https://m.ds.163.com/article/6205d67074424700017bcf04",
    "slots": [
      {
        "name": "张机",
        "heroIds": [
          "h526"
        ],
        "skills": [
          [
            "sanjun_zhizhong"
          ],
          [
            "shushu"
          ]
        ]
      },
      {
        "name": "张辽",
        "heroIds": [
          "h27"
        ],
        "skills": [
          [
            "changbing_fangzhen"
          ],
          [
            "gongqi_bubei"
          ]
        ]
      },
      {
        "name": "马超",
        "heroIds": [
          "h13"
        ],
        "skills": [
          [
            "leishi_yingji"
          ],
          [
            "huima"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：马超常见队伍盘点",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1org8td",
    "name": "语料·甄洛董卓马超",
    "source": "全语料扫描自动登记（命中 1 篇） 《马超常见队伍盘点》 https://m.ds.163.com/article/6205d67074424700017bcf04",
    "slots": [
      {
        "name": "甄洛",
        "heroIds": [
          "h15"
        ],
        "skills": [
          [
            "shushu"
          ],
          [
            "qiongzui_mengda"
          ]
        ]
      },
      {
        "name": "马超",
        "heroIds": [
          "h13"
        ],
        "skills": [
          [
            "leishi_yingji"
          ],
          [
            "huima"
          ]
        ]
      },
      {
        "name": "董卓",
        "heroIds": [
          "h480"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "gongqi_bubei"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：马超常见队伍盘点",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0kixlmh",
    "name": "语料·木鹿大王蔡文姬马超",
    "source": "全语料扫描自动登记（命中 1 篇） 《马超常见队伍盘点》 https://m.ds.163.com/article/6205d67074424700017bcf04",
    "slots": [
      {
        "name": "蔡文姬",
        "heroIds": [
          "h4"
        ],
        "skills": [
          [
            "gongqi_bubei"
          ],
          [
            "sanjun_zhizhong"
          ]
        ]
      },
      {
        "name": "木鹿大王",
        "heroIds": [
          "h452"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "jueshui_edi"
          ]
        ]
      },
      {
        "name": "马超",
        "heroIds": [
          "h13"
        ],
        "skills": [
          [
            "leishi_yingji"
          ],
          [
            "huima"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：马超常见队伍盘点",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0vql52k",
    "name": "语料·木鹿大王贾诩马超",
    "source": "全语料扫描自动登记（命中 1 篇） 《马超常见队伍盘点》 https://m.ds.163.com/article/6205d67074424700017bcf04",
    "slots": [
      {
        "name": "贾诩",
        "heroIds": [
          "h618"
        ],
        "skills": [
          [
            "chuge_siqi"
          ],
          [
            "shenmou_yuanlv"
          ]
        ]
      },
      {
        "name": "木鹿大王",
        "heroIds": [
          "h452"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "jueshui_edi"
          ]
        ]
      },
      {
        "name": "马超",
        "heroIds": [
          "h13"
        ],
        "skills": [
          [
            "leishi_yingji"
          ],
          [
            "huima"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：马超常见队伍盘点",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_16sxm8i",
    "name": "语料·甄洛贾诩马超",
    "source": "全语料扫描自动登记（命中 1 篇） 《马超常见队伍盘点》 https://m.ds.163.com/article/6205d67074424700017bcf04",
    "slots": [
      {
        "name": "贾诩",
        "heroIds": [
          "h618"
        ],
        "skills": [
          [
            "chuge_siqi"
          ],
          [
            "shenmou_yuanlv"
          ]
        ]
      },
      {
        "name": "甄洛",
        "heroIds": [
          "h15"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "yaoshu"
          ]
        ]
      },
      {
        "name": "马超",
        "heroIds": [
          "h13"
        ],
        "skills": [
          [
            "leishi_yingji"
          ],
          [
            "huima"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：马超常见队伍盘点",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1fhsgjb",
    "name": "语料·吕蒙陆抗马超",
    "source": "全语料扫描自动登记（命中 1 篇） 《马超常见队伍盘点》 https://m.ds.163.com/article/6205d67074424700017bcf04",
    "slots": [
      {
        "name": "马超",
        "heroIds": [
          "h13"
        ],
        "skills": [
          [
            "jiji_qihou"
          ],
          [
            "xianqu_tuji"
          ]
        ]
      },
      {
        "name": "吕蒙",
        "heroIds": [
          "h35"
        ],
        "skills": [
          [
            "daoxing_xianzu"
          ],
          [
            "fanji_zhence"
          ]
        ]
      },
      {
        "name": "陆抗",
        "heroIds": [
          "h574"
        ],
        "skills": [
          [
            "shenbing_tianjiang"
          ],
          [
            "dashang_sanjun"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：马超常见队伍盘点",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1k9x03n",
    "name": "语料·张机陆抗马超",
    "source": "全语料扫描自动登记（命中 1 篇） 《马超常见队伍盘点》 https://m.ds.163.com/article/6205d67074424700017bcf04",
    "slots": [
      {
        "name": "马超",
        "heroIds": [
          "h13"
        ],
        "skills": [
          [
            "jiji_qihou"
          ],
          [
            "qiexin_duozhi"
          ]
        ]
      },
      {
        "name": "陆抗",
        "heroIds": [
          "h574"
        ],
        "skills": [
          [
            "shenbing_tianjiang"
          ],
          [
            "dashang_sanjun"
          ]
        ]
      },
      {
        "name": "张机",
        "heroIds": [
          "h526"
        ],
        "skills": [
          [
            "libing_mousheng"
          ],
          [
            "jueshui_edi"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：马超常见队伍盘点",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1ysoqg2",
    "name": "语料·木鹿大王陆抗马超",
    "source": "全语料扫描自动登记（命中 1 篇） 《马超常见队伍盘点》 https://m.ds.163.com/article/6205d67074424700017bcf04",
    "slots": [
      {
        "name": "马超",
        "heroIds": [
          "h13"
        ],
        "skills": [
          [
            "jiji_qihou"
          ],
          [
            "xianqu_tuji"
          ]
        ]
      },
      {
        "name": "木鹿大王",
        "heroIds": [
          "h452"
        ],
        "skills": [
          [
            "gongqi_bubei"
          ],
          [
            "hunshui_moyu"
          ]
        ]
      },
      {
        "name": "陆抗",
        "heroIds": [
          "h574"
        ],
        "skills": [
          [
            "yifudangguan"
          ],
          [
            "fanji_zhence"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：马超常见队伍盘点",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0r4k0yy",
    "name": "语料·木鹿大王马超魏延",
    "source": "全语料扫描自动登记（命中 1 篇） 《马超常见队伍盘点》 https://m.ds.163.com/article/6205d67074424700017bcf04",
    "slots": [
      {
        "name": "马超",
        "heroIds": [
          "h13"
        ],
        "skills": [
          [
            "jiji_qihou"
          ],
          [
            "xianqu_tuji"
          ]
        ]
      },
      {
        "name": "木鹿大王",
        "heroIds": [
          "h452"
        ],
        "skills": [
          [
            "gongqi_bubei"
          ],
          [
            "quanjun_tuji"
          ]
        ]
      },
      {
        "name": "魏延",
        "heroIds": [
          "h649"
        ],
        "skills": [
          [
            "kongcheng"
          ],
          [
            "fanji_zhence"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：马超常见队伍盘点",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_01wpitd",
    "name": "语料·关羽马超魏延",
    "source": "全语料扫描自动登记（命中 1 篇） 《马超常见队伍盘点》 https://m.ds.163.com/article/6205d67074424700017bcf04",
    "slots": [
      {
        "name": "马超",
        "heroIds": [
          "h13"
        ],
        "skills": [
          [
            "xianqu_tuji"
          ],
          [
            "jiji_qihou"
          ]
        ]
      },
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "mouding_houdong"
          ],
          [
            "quanjun_tuji"
          ]
        ]
      },
      {
        "name": "魏延",
        "heroIds": [
          "h649"
        ],
        "skills": [
          [
            "kongcheng"
          ],
          [
            "fanji_zhence"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：马超常见队伍盘点",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1wy70e3",
    "name": "语料·曹纯贾诩马超",
    "source": "全语料扫描自动登记（命中 1 篇） 《马超常见队伍盘点》 https://m.ds.163.com/article/6205d67074424700017bcf04",
    "slots": [
      {
        "name": "曹纯",
        "heroIds": [
          "h498"
        ],
        "skills": [
          [
            "changbing_fangzhen"
          ],
          [
            "fanji_zhence"
          ]
        ]
      },
      {
        "name": "贾诩",
        "heroIds": [
          "h618"
        ],
        "skills": [
          [
            "chuge_siqi"
          ],
          [
            "shenmou_yuanlv"
          ]
        ]
      },
      {
        "name": "马超",
        "heroIds": [
          "h13"
        ],
        "skills": [
          [
            "xianqu_tuji"
          ],
          [
            "jiji_qihou"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：马超常见队伍盘点",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_08fke8g",
    "name": "语料·贾诩陆抗马超",
    "source": "全语料扫描自动登记（命中 1 篇） 《马超常见队伍盘点》 https://m.ds.163.com/article/6205d67074424700017bcf04",
    "slots": [
      {
        "name": "贾诩",
        "heroIds": [
          "h618"
        ],
        "skills": [
          [
            "chuge_siqi"
          ],
          [
            "shenmou_yuanlv"
          ]
        ]
      },
      {
        "name": "马超",
        "heroIds": [
          "h13"
        ],
        "skills": [
          [
            "xianqu_tuji"
          ],
          [
            "jiji_qihou"
          ]
        ]
      },
      {
        "name": "陆抗",
        "heroIds": [
          "h574"
        ],
        "skills": [
          [
            "xingbing_zhiji"
          ],
          [
            "libing_mousheng"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：马超常见队伍盘点",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1gx8bid",
    "name": "语料·蔡文姬马超魏延",
    "source": "全语料扫描自动登记（命中 1 篇） 《马超常见队伍盘点》 https://m.ds.163.com/article/6205d67074424700017bcf04",
    "slots": [
      {
        "name": "蔡文姬",
        "heroIds": [
          "h4"
        ],
        "skills": [
          [
            "anfu_junxin"
          ],
          [
            "xingbing_zhiji"
          ]
        ]
      },
      {
        "name": "魏延",
        "heroIds": [
          "h649"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "hezhong"
          ]
        ]
      },
      {
        "name": "马超",
        "heroIds": [
          "h13"
        ],
        "skills": [
          [
            "leishi_yingji"
          ],
          [
            "bingwu_changshi"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：马超常见队伍盘点",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1qo6qbe",
    "name": "语料·刘备妲己黄月英",
    "source": "全语料扫描自动登记（命中 1 篇） 《武将志：妲己_来自大神率土之滨圈子》 https://ds.163.com/article/664324a966105040b9542418",
    "slots": [
      {
        "name": "妲己",
        "heroIds": [
          "h372"
        ],
        "skills": [
          [
            "yuanhu"
          ],
          [
            "leishi_yingji"
          ]
        ],
        "troop": "长枪"
      },
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "bubu_weiyin"
          ],
          [
            "sanjun_zhizhong"
          ]
        ]
      },
      {
        "name": "黄月英",
        "heroIds": [
          "h20"
        ],
        "skills": [
          [
            "biqi_fengmang"
          ],
          [
            "chongzheng_qigu"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：武将志：妲己_来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_0zpvf4b",
    "name": "语料·太史慈孙坚甘宁",
    "source": "全语料扫描自动登记（命中 1 篇） 《一代猛虎甘兴霸_来自大神率土之滨圈子》 https://ds.163.com/feed/625134b3849ee20001f5932b",
    "slots": [
      {
        "name": "太史慈",
        "heroIds": [
          "h90"
        ],
        "skills": [
          [
            "xianqu_tuji"
          ],
          [
            "wenjiu_zhanjiang"
          ]
        ]
      },
      {
        "name": "甘宁",
        "heroIds": [
          "h34"
        ],
        "skills": [
          [
            "zhantie"
          ],
          [
            "pohun"
          ]
        ]
      },
      {
        "name": "孙坚",
        "heroIds": [
          "h33"
        ],
        "skills": [
          [
            "bubu_weiyin"
          ],
          [
            "yihuajiemu"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：一代猛虎甘兴霸_来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1w9ovmb",
    "name": "语料·孙坚孙尚香甘宁",
    "source": "全语料扫描自动登记（命中 1 篇） 《一代猛虎甘兴霸_来自大神率土之滨圈子》 https://ds.163.com/feed/625134b3849ee20001f5932b",
    "slots": [
      {
        "name": "甘宁",
        "heroIds": [
          "h34"
        ],
        "skills": [
          [
            "zhantie"
          ],
          [
            "pohun"
          ]
        ]
      },
      {
        "name": "孙坚",
        "heroIds": [
          "h33"
        ],
        "skills": [
          [
            "bubu_weiyin"
          ],
          [
            "yihuajiemu"
          ]
        ]
      },
      {
        "name": "孙尚香",
        "heroIds": [
          "h36"
        ],
        "skills": [
          [
            "xianqu_tuji"
          ],
          [
            "wenjiu_zhanjiang"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：一代猛虎甘兴霸_来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1yaibdj",
    "name": "语料·孙坚甘宁陆逊",
    "source": "全语料扫描自动登记（命中 1 篇） 《一代猛虎甘兴霸_来自大神率土之滨圈子》 https://ds.163.com/feed/625134b3849ee20001f5932b",
    "slots": [
      {
        "name": "孙坚",
        "heroIds": [
          "h33"
        ],
        "skills": [
          [
            "bubu_weiyin"
          ],
          [
            "yihuajiemu"
          ]
        ]
      },
      {
        "name": "甘宁",
        "heroIds": [
          "h34"
        ],
        "skills": [
          [
            "zhantie"
          ],
          [
            "pohun"
          ]
        ]
      },
      {
        "name": "陆逊",
        "heroIds": [
          "h478"
        ],
        "skills": [
          [
            "bugong"
          ],
          [
            "shengdong_jixi"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：一代猛虎甘兴霸_来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1lmwu7e",
    "name": "语料·吕蒙张宁李儒",
    "source": "全语料扫描自动登记（命中 1 篇） 《率土红颜卡包详解_来自大神率土之滨圈子》 https://m.ds.163.com/article/68aee2ae6eb2dd74f836bde1",
    "slots": [
      {
        "name": "张宁",
        "heroIds": [
          "h474"
        ],
        "skills": [
          [
            "zhongmou_buxie"
          ],
          [
            "heneishize"
          ]
        ]
      },
      {
        "name": "李儒",
        "heroIds": [
          "h604"
        ],
        "skills": [
          [
            "shenbing_tianjiang"
          ],
          [
            "dashang_sanjun"
          ]
        ]
      },
      {
        "name": "吕蒙",
        "heroIds": [
          "h35"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "daoxing_xianzu"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：率土红颜卡包详解_来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_0fmefz7",
    "name": "语料·妲己木鹿大王王允",
    "source": "全语料扫描自动登记（命中 1 篇） 《率土红颜卡包详解_来自大神率土之滨圈子》 https://m.ds.163.com/article/68aee2ae6eb2dd74f836bde1",
    "slots": [
      {
        "name": "木鹿大王",
        "heroIds": [
          "h452"
        ],
        "skills": [
          [
            "hunshui_moyu"
          ],
          [
            "gongqi_bubei"
          ]
        ]
      },
      {
        "name": "妲己",
        "heroIds": [
          "h372"
        ],
        "skills": [
          [
            "xingbing_zhiji"
          ],
          [
            "leishi_yingji"
          ]
        ]
      },
      {
        "name": "王允",
        "heroIds": [
          "h693"
        ],
        "skills": [
          [
            "sanshu_qimou"
          ],
          [
            "shenmou_yuanlv"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：率土红颜卡包详解_来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1x7c3wb",
    "name": "语料·卫瓘杜预黄月英",
    "source": "全语料扫描自动登记（命中 1 篇） 《率土红颜卡包详解_来自大神率土之滨圈子》 https://m.ds.163.com/article/68aee2ae6eb2dd74f836bde1",
    "slots": [
      {
        "name": "黄月英",
        "heroIds": [
          "h20"
        ],
        "skills": [
          [
            "shenbing_tianjiang"
          ],
          [
            "dashang_sanjun"
          ]
        ]
      },
      {
        "name": "杜预",
        "heroIds": [
          "h705"
        ],
        "skills": [
          [
            "xianqu_tuji"
          ],
          [
            "chengsheng_zhuiji"
          ]
        ]
      },
      {
        "name": "卫瓘",
        "heroIds": [
          "h707"
        ],
        "skills": [
          [
            "kongcheng"
          ],
          [
            "fanji_zhence"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：率土红颜卡包详解_来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1evtw8m",
    "name": "语料·孙权李儒甄洛",
    "source": "全语料扫描自动登记（命中 1 篇） 《率土红颜卡包详解_来自大神率土之滨圈子》 https://m.ds.163.com/article/68aee2ae6eb2dd74f836bde1",
    "slots": [
      {
        "name": "甄洛",
        "heroIds": [
          "h15"
        ],
        "skills": [
          [
            "zhanbi_duanjin"
          ],
          [
            "panzhen_shanshou"
          ]
        ]
      },
      {
        "name": "孙权",
        "heroIds": [
          "h30"
        ],
        "skills": [
          [
            "shiji"
          ],
          [
            "hunshui_moyu"
          ]
        ]
      },
      {
        "name": "李儒",
        "heroIds": [
          "h604"
        ],
        "skills": [
          [
            "bugong"
          ],
          [
            "shenmou_yuanlv"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：率土红颜卡包详解_来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1pt9sed",
    "name": "语料·吕布吕蒙周瑜",
    "source": "全语料扫描自动登记（命中 1 篇） 《战果: 平局我方阵容大营:太史慈-吴-弓-方阵掩杀-先驱突击-疾击其后中军:吕蒙_来自大神率土之滨圈子》 https://ds.163.com/feed/617e45cdc3e1e5000100ae09",
    "slots": [
      {
        "name": "吕布",
        "heroIds": [
          "h479"
        ],
        "skills": [
          [
            "yiji_dangqian"
          ],
          [
            "jishi"
          ]
        ]
      },
      {
        "name": "吕蒙",
        "heroIds": [
          "h35"
        ],
        "skills": [
          [
            "heneishize"
          ],
          [
            "fanji_zhence"
          ]
        ]
      },
      {
        "name": "周瑜",
        "heroIds": [
          "h31"
        ],
        "skills": [
          [
            "shenbing_tianjiang"
          ],
          [
            "dashang_sanjun"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：战果: 平局我方阵容大营:太史慈-吴-弓-方阵掩杀-先驱突击-疾击其后中军:吕蒙_来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1oyzfpt",
    "name": "语料·吕布周瑜张机",
    "source": "全语料扫描自动登记（命中 1 篇） 《战果: 平局我方阵容大营:太史慈-吴-弓-方阵掩杀-先驱突击-疾击其后中军:吕蒙_来自大神率土之滨圈子》 https://ds.163.com/feed/617e45cdc3e1e5000100ae09",
    "slots": [
      {
        "name": "吕布",
        "heroIds": [
          "h479"
        ],
        "skills": [
          [
            "yiji_dangqian"
          ],
          [
            "jishi"
          ]
        ]
      },
      {
        "name": "张机",
        "heroIds": [
          "h526"
        ],
        "skills": [
          [
            "dingzujiangdong"
          ],
          [
            "sanjun_zhizhong"
          ]
        ]
      },
      {
        "name": "周瑜",
        "heroIds": [
          "h31"
        ],
        "skills": [
          [
            "shenbing_tianjiang"
          ],
          [
            "dashang_sanjun"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：战果: 平局我方阵容大营:太史慈-吴-弓-方阵掩杀-先驱突击-疾击其后中军:吕蒙_来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0d6m20n",
    "name": "语料·孙权张机曹操",
    "source": "全语料扫描自动登记（命中 1 篇） 《令无空悬加持，鬼吕有望再登物理队巅峰！2026终极配将攻略_来自大神率土之滨圈子》 https://ds.163.com/article/69ddec3a9a576940c5891b53",
    "slots": [
      {
        "name": "孙权",
        "heroIds": [
          "h30"
        ],
        "skills": [
          [
            "shiji"
          ],
          [
            "hunshui_moyu"
          ]
        ]
      },
      {
        "name": "张机",
        "heroIds": [
          "h526"
        ],
        "skills": [
          [
            "leishi_yingji"
          ],
          [
            "sanjun_zhizhong"
          ]
        ]
      },
      {
        "name": "曹操",
        "heroIds": [
          "h23"
        ],
        "skills": [
          [
            "shenbing_tianjiang"
          ],
          [
            "dashang_sanjun"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：令无空悬加持，鬼吕有望再登物理队巅峰！2026终极配将攻略_来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1g159dg",
    "name": "语料·张机曹操木鹿大王",
    "source": "全语料扫描自动登记（命中 1 篇） 《令无空悬加持，鬼吕有望再登物理队巅峰！2026终极配将攻略_来自大神率土之滨圈子》 https://ds.163.com/article/69ddec3a9a576940c5891b53",
    "slots": [
      {
        "name": "张机",
        "heroIds": [
          "h526"
        ],
        "skills": [
          [
            "leishi_yingji"
          ],
          [
            "sanjun_zhizhong"
          ]
        ]
      },
      {
        "name": "曹操",
        "heroIds": [
          "h23"
        ],
        "skills": [
          [
            "shenbing_tianjiang"
          ],
          [
            "dashang_sanjun"
          ]
        ]
      },
      {
        "name": "木鹿大王",
        "heroIds": [
          "h452"
        ],
        "skills": [
          [
            "jueshui_edi"
          ],
          [
            "hunshui_moyu"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：令无空悬加持，鬼吕有望再登物理队巅峰！2026终极配将攻略_来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1t8ortu",
    "name": "语料·荀彧郝昭郭嘉",
    "source": "全语料扫描自动登记（命中 1 篇） 《郝昭常见队伍整理 _来自大神率土之滨圈子》 https://ds.163.com/article/61ab535d3408360001c4bdde",
    "slots": [
      {
        "name": "荀彧",
        "heroIds": [
          "h794"
        ],
        "skills": [
          [
            "shenmou_yuanlv"
          ],
          [
            "xichu_haizhang"
          ]
        ]
      },
      {
        "name": "郭嘉",
        "heroIds": [
          "h476"
        ],
        "skills": [
          [
            "xingbing_zhiji"
          ],
          [
            "sanjun_zhizhong"
          ]
        ]
      },
      {
        "name": "郝昭",
        "heroIds": [
          "h475"
        ],
        "skills": [
          [
            "jueshui_edi"
          ],
          [
            "libing_mousheng"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：郝昭常见队伍整理 _来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1cta3kc",
    "name": "语料·曹操诸葛亮郝昭",
    "source": "全语料扫描自动登记（命中 1 篇） 《郝昭常见队伍整理 _来自大神率土之滨圈子》 https://ds.163.com/article/61ab535d3408360001c4bdde",
    "slots": [
      {
        "name": "诸葛亮",
        "heroIds": [
          "h496"
        ],
        "skills": [
          [
            "heneishize"
          ],
          [
            "zhongmou_buxie"
          ]
        ]
      },
      {
        "name": "郝昭",
        "heroIds": [
          "h475"
        ],
        "skills": [
          [
            "jueshui_edi"
          ],
          [
            "libing_mousheng"
          ]
        ]
      },
      {
        "name": "曹操",
        "heroIds": [
          "h23"
        ],
        "skills": [
          [
            "xingbing_zhiji"
          ],
          [
            "wuxin_lianzhan"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：郝昭常见队伍整理 _来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_112umm7",
    "name": "语料·张春华荀彧郝昭",
    "source": "全语料扫描自动登记（命中 1 篇） 《郝昭常见队伍整理 _来自大神率土之滨圈子》 https://ds.163.com/article/61ab535d3408360001c4bdde",
    "slots": [
      {
        "name": "荀彧",
        "heroIds": [
          "h794"
        ],
        "skills": [
          [
            "shenmou_yuanlv"
          ],
          [
            "xichu_haizhang"
          ]
        ]
      },
      {
        "name": "张春华",
        "heroIds": [
          "h29"
        ],
        "skills": [
          [
            "sanjun_zhizhong"
          ],
          [
            "jueshui_edi"
          ]
        ]
      },
      {
        "name": "郝昭",
        "heroIds": [
          "h475"
        ],
        "skills": [
          [
            "hunshui_moyu"
          ],
          [
            "xingbing_zhiji"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：郝昭常见队伍整理 _来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0vayyme",
    "name": "语料·张机荀彧郝昭",
    "source": "全语料扫描自动登记（命中 1 篇） 《郝昭常见队伍整理 _来自大神率土之滨圈子》 https://ds.163.com/article/61ab535d3408360001c4bdde",
    "slots": [
      {
        "name": "荀彧",
        "heroIds": [
          "h794"
        ],
        "skills": [
          [
            "bugong"
          ],
          [
            "shimian_maifu"
          ]
        ]
      },
      {
        "name": "张机",
        "heroIds": [
          "h526"
        ],
        "skills": [
          [
            "chongzheng_qigu"
          ],
          [
            "sanjun_zhizhong"
          ]
        ]
      },
      {
        "name": "郝昭",
        "heroIds": [
          "h475"
        ],
        "skills": [
          [
            "hunshui_moyu"
          ],
          [
            "anfu_junxin"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：郝昭常见队伍整理 _来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1horo9j",
    "name": "语料·关银屏张机郝昭",
    "source": "全语料扫描自动登记（命中 1 篇） 《郝昭常见队伍整理 _来自大神率土之滨圈子》 https://ds.163.com/article/61ab535d3408360001c4bdde",
    "slots": [
      {
        "name": "关银屏",
        "heroIds": [
          "h72"
        ],
        "skills": [
          [
            "jishi"
          ],
          [
            "yiji_dangqian"
          ]
        ]
      },
      {
        "name": "张机",
        "heroIds": [
          "h526"
        ],
        "skills": [
          [
            "chongzheng_qigu"
          ],
          [
            "sanjun_zhizhong"
          ]
        ]
      },
      {
        "name": "郝昭",
        "heroIds": [
          "h475"
        ],
        "skills": [
          [
            "hunshui_moyu"
          ],
          [
            "anfu_junxin"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：郝昭常见队伍整理 _来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1a5j8t6",
    "name": "语料·周泰郝昭陆抗",
    "source": "全语料扫描自动登记（命中 1 篇） 《郝昭常见队伍整理 _来自大神率土之滨圈子》 https://ds.163.com/article/61ab535d3408360001c4bdde",
    "slots": [
      {
        "name": "陆抗",
        "heroIds": [
          "h574"
        ],
        "skills": [
          [
            "chongzheng_qigu"
          ],
          [
            "biqi_fengmang"
          ]
        ]
      },
      {
        "name": "郝昭",
        "heroIds": [
          "h475"
        ],
        "skills": [
          [
            "libing_mousheng"
          ],
          [
            "yaoshu"
          ]
        ]
      },
      {
        "name": "周泰",
        "heroIds": [
          "h589"
        ],
        "skills": [
          [
            "leishi_yingji"
          ],
          [
            "taoyuanjieyi"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：郝昭常见队伍整理 _来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1boh5cx",
    "name": "语料·刘备郝昭陆抗",
    "source": "全语料扫描自动登记（命中 1 篇） 《郝昭常见队伍整理 _来自大神率土之滨圈子》 https://ds.163.com/article/61ab535d3408360001c4bdde",
    "slots": [
      {
        "name": "陆抗",
        "heroIds": [
          "h574"
        ],
        "skills": [
          [
            "chongzheng_qigu"
          ],
          [
            "biqi_fengmang"
          ]
        ]
      },
      {
        "name": "郝昭",
        "heroIds": [
          "h475"
        ],
        "skills": [
          [
            "libing_mousheng"
          ],
          [
            "yaoshu"
          ]
        ]
      },
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "fanjian"
          ],
          [
            "fanji_zhence"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：郝昭常见队伍整理 _来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0le8kzx",
    "name": "语料·兀突骨刘备郝昭",
    "source": "全语料扫描自动登记（命中 1 篇） 《郝昭常见队伍整理 _来自大神率土之滨圈子》 https://ds.163.com/article/61ab535d3408360001c4bdde",
    "slots": [
      {
        "name": "刘备",
        "heroIds": [
          "h16"
        ],
        "skills": [
          [
            "chongzheng_qigu"
          ],
          [
            "sanjun_zhizhong"
          ]
        ]
      },
      {
        "name": "郝昭",
        "heroIds": [
          "h475"
        ],
        "skills": [
          [
            "yaoshu"
          ],
          [
            "jueshui_edi"
          ]
        ],
        "traits": [
          "草木皆兵"
        ]
      },
      {
        "name": "兀突骨",
        "heroIds": [
          "h519"
        ],
        "skills": [
          [
            "shanji"
          ],
          [
            "leishi_yingji"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：郝昭常见队伍整理 _来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_18l93c7",
    "name": "语料·兀突骨木鹿大王郝昭",
    "source": "全语料扫描自动登记（命中 1 篇） 《郝昭常见队伍整理 _来自大神率土之滨圈子》 https://ds.163.com/article/61ab535d3408360001c4bdde",
    "slots": [
      {
        "name": "木鹿大王",
        "heroIds": [
          "h452"
        ],
        "skills": [
          [
            "sanjun_zhizhong"
          ],
          [
            "heneishize"
          ]
        ]
      },
      {
        "name": "郝昭",
        "heroIds": [
          "h475"
        ],
        "skills": [
          [
            "jueshui_edi"
          ],
          [
            "yaoshu"
          ]
        ]
      },
      {
        "name": "兀突骨",
        "heroIds": [
          "h519"
        ],
        "skills": [
          [
            "shanji"
          ],
          [
            "leishi_yingji"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：郝昭常见队伍整理 _来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0nhd4lg",
    "name": "语料·木鹿大王赵云郝昭",
    "source": "全语料扫描自动登记（命中 1 篇） 《郝昭常见队伍整理 _来自大神率土之滨圈子》 https://ds.163.com/article/61ab535d3408360001c4bdde",
    "slots": [
      {
        "name": "木鹿大王",
        "heroIds": [
          "h452"
        ],
        "skills": [
          [
            "sanjun_zhizhong"
          ],
          [
            "heneishize"
          ]
        ]
      },
      {
        "name": "郝昭",
        "heroIds": [
          "h475"
        ],
        "skills": [
          [
            "jueshui_edi"
          ],
          [
            "yaoshu"
          ]
        ]
      },
      {
        "name": "赵云",
        "heroIds": [
          "h21"
        ],
        "skills": [
          [
            "jianzu_budai"
          ],
          [
            "leishi_yingji"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：郝昭常见队伍整理 _来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_08yle91",
    "name": "语料·张机赵云郝昭",
    "source": "全语料扫描自动登记（命中 1 篇） 《郝昭常见队伍整理 _来自大神率土之滨圈子》 https://ds.163.com/article/61ab535d3408360001c4bdde",
    "slots": [
      {
        "name": "张机",
        "heroIds": [
          "h526"
        ],
        "skills": [
          [
            "sanjun_zhizhong"
          ],
          [
            "dingzujiangdong"
          ]
        ]
      },
      {
        "name": "郝昭",
        "heroIds": [
          "h475"
        ],
        "skills": [
          [
            "jueshui_edi"
          ],
          [
            "libing_mousheng"
          ]
        ]
      },
      {
        "name": "赵云",
        "heroIds": [
          "h21"
        ],
        "skills": [
          [
            "jianzu_budai"
          ],
          [
            "leishi_yingji"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：郝昭常见队伍整理 _来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0wy8eri",
    "name": "语料·张机甄洛郝昭",
    "source": "全语料扫描自动登记（命中 1 篇） 《郝昭常见队伍整理 _来自大神率土之滨圈子》 https://ds.163.com/article/61ab535d3408360001c4bdde",
    "slots": [
      {
        "name": "张机",
        "heroIds": [
          "h526"
        ],
        "skills": [
          [
            "sanjun_zhizhong"
          ],
          [
            "dingzujiangdong"
          ]
        ]
      },
      {
        "name": "郝昭",
        "heroIds": [
          "h475"
        ],
        "skills": [
          [
            "jueshui_edi"
          ],
          [
            "libing_mousheng"
          ]
        ]
      },
      {
        "name": "甄洛",
        "heroIds": [
          "h15"
        ],
        "skills": [
          [
            "biqi_fengmang"
          ],
          [
            "yanfen_jizhen"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：郝昭常见队伍整理 _来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0mfjiyk",
    "name": "语料·关银屏甄洛郝昭",
    "source": "全语料扫描自动登记（命中 1 篇） 《郝昭常见队伍整理 _来自大神率土之滨圈子》 https://ds.163.com/article/61ab535d3408360001c4bdde",
    "slots": [
      {
        "name": "关银屏",
        "heroIds": [
          "h72"
        ],
        "skills": [
          [
            "jishi"
          ],
          [
            "yuzhan_yuyong"
          ]
        ]
      },
      {
        "name": "甄洛",
        "heroIds": [
          "h15"
        ],
        "skills": [
          [
            "biqi_fengmang"
          ],
          [
            "sanjun_zhizhong"
          ]
        ]
      },
      {
        "name": "郝昭",
        "heroIds": [
          "h475"
        ],
        "skills": [
          [
            "hunshui_moyu"
          ],
          [
            "yaoshu"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：郝昭常见队伍整理 _来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0j4wp8z",
    "name": "语料·关银屏郝昭郭嘉",
    "source": "全语料扫描自动登记（命中 1 篇） 《郝昭常见队伍整理 _来自大神率土之滨圈子》 https://ds.163.com/article/61ab535d3408360001c4bdde",
    "slots": [
      {
        "name": "关银屏",
        "heroIds": [
          "h72"
        ],
        "skills": [
          [
            "jishi"
          ],
          [
            "yuzhan_yuyong"
          ]
        ]
      },
      {
        "name": "郝昭",
        "heroIds": [
          "h475"
        ],
        "skills": [
          [
            "hunshui_moyu"
          ],
          [
            "yanfen_jizhen"
          ]
        ]
      },
      {
        "name": "郭嘉",
        "heroIds": [
          "h476"
        ],
        "skills": [
          [
            "danqijiuzhu"
          ],
          [
            "biqi_fengmang"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：郝昭常见队伍整理 _来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_1gud15u",
    "name": "语料·贾诩郝昭郭嘉",
    "source": "全语料扫描自动登记（命中 1 篇） 《郝昭常见队伍整理 _来自大神率土之滨圈子》 https://ds.163.com/article/61ab535d3408360001c4bdde",
    "slots": [
      {
        "name": "贾诩",
        "heroIds": [
          "h618"
        ],
        "skills": [
          [
            "yuanjun_mice"
          ],
          [
            "yangjing_xurui"
          ]
        ]
      },
      {
        "name": "郝昭",
        "heroIds": [
          "h475"
        ],
        "skills": [
          [
            "hunshui_moyu"
          ],
          [
            "yanfen_jizhen"
          ]
        ]
      },
      {
        "name": "郭嘉",
        "heroIds": [
          "h476"
        ],
        "skills": [
          [
            "danqijiuzhu"
          ],
          [
            "biqi_fengmang"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：郝昭常见队伍整理 _来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0mzn4n3",
    "name": "语料·张春华贾诩郝昭",
    "source": "全语料扫描自动登记（命中 1 篇） 《郝昭常见队伍整理 _来自大神率土之滨圈子》 https://ds.163.com/article/61ab535d3408360001c4bdde",
    "slots": [
      {
        "name": "贾诩",
        "heroIds": [
          "h618"
        ],
        "skills": [
          [
            "yuanjun_mice"
          ],
          [
            "yangjing_xurui"
          ]
        ]
      },
      {
        "name": "张春华",
        "heroIds": [
          "h29"
        ],
        "skills": [
          [
            "xingbing_zhiji"
          ],
          [
            "sanjun_zhizhong"
          ]
        ]
      },
      {
        "name": "郝昭",
        "heroIds": [
          "h475"
        ],
        "skills": [
          [
            "hunshui_moyu"
          ],
          [
            "yanfen_jizhen"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：郝昭常见队伍整理 _来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0vcersf",
    "name": "语料·华雄孙权赵云",
    "source": "全语料扫描自动登记（命中 1 篇） 《双输出的变种流氓队_来自大神率土之滨圈子》 https://ds.163.com/article/67af36484f0aeb28645765c8",
    "slots": [
      {
        "name": "赵云",
        "heroIds": [
          "h21"
        ],
        "skills": [
          [
            "yiji_dangqian"
          ],
          [
            "yuzhan_yuyong"
          ]
        ]
      },
      {
        "name": "华雄",
        "heroIds": [
          "h647"
        ],
        "skills": [
          [
            "xingbing_zhiji"
          ],
          [
            "fanji_zhence"
          ]
        ],
        "traits": [
          "将出西关"
        ]
      },
      {
        "name": "孙权",
        "heroIds": [
          "h30"
        ],
        "skills": [
          [
            "leishi_yingji"
          ],
          [
            "dangyangqiao"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：双输出的变种流氓队_来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0kqif7i",
    "name": "语料·孙权张飞曹彰",
    "source": "全语料扫描自动登记（命中 1 篇） 《率土之滨规避体系崩盘：2026年环境下孙权的生存危机_来自大神率土之滨圈子》 https://m.ds.163.com/article/6a4cc3b625ab7e5b95df394f",
    "slots": [
      {
        "name": "孙权",
        "heroIds": [
          "h30"
        ],
        "skills": [
          [
            "zhanbi_duanjin"
          ],
          [
            "jixian_yuanjin"
          ]
        ]
      },
      {
        "name": "张飞",
        "heroIds": [
          "h22"
        ],
        "skills": [
          [
            "shengbing_qiuzhan"
          ],
          [
            "jishi"
          ]
        ]
      },
      {
        "name": "曹彰",
        "heroIds": [
          "h683"
        ],
        "skills": [
          [
            "yiji_dangqian"
          ],
          [
            "lingwu_kongxuan"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：率土之滨规避体系崩盘：2026年环境下孙权的生存危机_来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1acsi63",
    "name": "语料·张飞曹彰甘宁",
    "source": "全语料扫描自动登记（命中 1 篇） 《率土之滨规避体系崩盘：2026年环境下孙权的生存危机_来自大神率土之滨圈子》 https://m.ds.163.com/article/6a4cc3b625ab7e5b95df394f",
    "slots": [
      {
        "name": "张飞",
        "heroIds": [
          "h22"
        ],
        "skills": [
          [
            "shengbing_qiuzhan"
          ],
          [
            "jishi"
          ]
        ]
      },
      {
        "name": "曹彰",
        "heroIds": [
          "h683"
        ],
        "skills": [
          [
            "yiji_dangqian"
          ],
          [
            "lingwu_kongxuan"
          ]
        ]
      },
      {
        "name": "甘宁",
        "heroIds": [
          "h34"
        ],
        "skills": [
          [
            "jifeng_ershi"
          ],
          [
            "sishuiguan"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：率土之滨规避体系崩盘：2026年环境下孙权的生存危机_来自大神率土之滨圈子",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_0q14vch",
    "name": "语料·张角朱儁灵帝",
    "source": "全语料扫描自动登记（命中 1 篇） 《【武将志】张角——来自底层的呐喊》 https://m.ds.163.com/article/63ebb03fc5a32500015aeef2",
    "slots": [
      {
        "name": "张角",
        "heroIds": [
          "h8"
        ],
        "skills": [
          [
            "shenbing_tianjiang"
          ],
          [
            "dashang_sanjun"
          ]
        ]
      },
      {
        "name": "灵帝",
        "heroIds": [
          "h101"
        ],
        "skills": [
          [
            "daoxing_xianzu"
          ],
          [
            "jianruo_gongmei"
          ]
        ],
        "troop": "弩兵"
      },
      {
        "name": "朱儁",
        "heroIds": [
          "h553"
        ],
        "skills": [
          [
            "zhanbi_duanjin"
          ],
          [
            "qishe"
          ]
        ],
        "troop": "弩兵"
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：【武将志】张角——来自底层的呐喊",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1gcl73a",
    "name": "语料·华雄徐晃曹操",
    "source": "全语料扫描自动登记（命中 1 篇） 《版本更新——浅谈新武将张昭、华雄》 https://m.ds.163.com/article/5d821a6973b0516ccc31aded",
    "slots": [
      {
        "name": "华雄",
        "heroIds": [
          "h647"
        ],
        "skills": [
          [
            "yiji_dangqian"
          ],
          [
            "sishuiguan"
          ]
        ]
      },
      {
        "name": "徐晃",
        "heroIds": [
          "h645"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "quanjun_tuji"
          ]
        ]
      },
      {
        "name": "曹操",
        "heroIds": [
          "h23"
        ],
        "skills": [
          [
            "yifudangguan"
          ],
          [
            "danqijiuzhu"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：版本更新——浅谈新武将张昭、华雄",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1n9m0w6",
    "name": "语料·吕蒙张昭陆逊",
    "source": "全语料扫描自动登记（命中 1 篇） 《版本更新——浅谈新武将张昭、华雄》 https://m.ds.163.com/article/5d821a6973b0516ccc31aded",
    "slots": [
      {
        "name": "陆逊",
        "heroIds": [
          "h478"
        ],
        "skills": [
          [
            "zhongmou_buxie"
          ],
          [
            "shenmou_yuanlv"
          ]
        ]
      },
      {
        "name": "吕蒙",
        "heroIds": [
          "h35"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "jueshui_edi"
          ]
        ]
      },
      {
        "name": "张昭",
        "heroIds": [
          "h648"
        ],
        "skills": [
          [
            "shiji"
          ],
          [
            "hunshui_moyu"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：版本更新——浅谈新武将张昭、华雄",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_018ljit",
    "name": "语料·张昭张机陈宫",
    "source": "全语料扫描自动登记（命中 1 篇） 《版本更新——浅谈新武将张昭、华雄》 https://m.ds.163.com/article/5d821a6973b0516ccc31aded",
    "slots": [
      {
        "name": "陈宫",
        "heroIds": [
          "h443"
        ],
        "skills": [
          [
            "shenmou_yuanlv"
          ],
          [
            "fengsheng_heli"
          ]
        ]
      },
      {
        "name": "张机",
        "heroIds": [
          "h526"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "bugong"
          ]
        ]
      },
      {
        "name": "张昭",
        "heroIds": [
          "h648"
        ],
        "skills": [
          [
            "shiji"
          ],
          [
            "hunshui_moyu"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：版本更新——浅谈新武将张昭、华雄",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1yd3xwl",
    "name": "语料·张机张辽徐晃",
    "source": "全语料扫描自动登记（命中 1 篇） 《版本更新——浅谈新武将张昭、华雄》 https://m.ds.163.com/article/5d821a6973b0516ccc31aded",
    "slots": [
      {
        "name": "张辽",
        "heroIds": [
          "h27"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "gongqi_bubei"
          ]
        ]
      },
      {
        "name": "徐晃",
        "heroIds": [
          "h645"
        ],
        "skills": [
          [
            "yifudangguan"
          ],
          [
            "danqijiuzhu"
          ]
        ],
        "points": "全谋"
      },
      {
        "name": "张机",
        "heroIds": [
          "h526"
        ],
        "skills": [
          [
            "qiongzui_mengda"
          ],
          [
            "dingzujiangdong"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：版本更新——浅谈新武将张昭、华雄",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1u9b41l",
    "name": "语料·张机徐晃马超",
    "source": "全语料扫描自动登记（命中 1 篇） 《版本更新——浅谈新武将张昭、华雄》 https://m.ds.163.com/article/5d821a6973b0516ccc31aded",
    "slots": [
      {
        "name": "徐晃",
        "heroIds": [
          "h645"
        ],
        "skills": [
          [
            "yifudangguan"
          ],
          [
            "danqijiuzhu"
          ]
        ],
        "points": "全谋"
      },
      {
        "name": "张机",
        "heroIds": [
          "h526"
        ],
        "skills": [
          [
            "qiongzui_mengda"
          ],
          [
            "dingzujiangdong"
          ]
        ]
      },
      {
        "name": "马超",
        "heroIds": [
          "h13"
        ],
        "skills": [
          [
            "leishi_yingji"
          ],
          [
            "huima"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：版本更新——浅谈新武将张昭、华雄",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1xc8i1h",
    "name": "语料·徐晃曹操马云禄",
    "source": "全语料扫描自动登记（命中 1 篇） 《版本更新——浅谈新武将张昭、华雄》 https://m.ds.163.com/article/5d821a6973b0516ccc31aded",
    "slots": [
      {
        "name": "马云禄",
        "heroIds": [
          "h19"
        ],
        "skills": [
          [
            "yiji_dangqian"
          ],
          [
            "jiji_qihou"
          ]
        ]
      },
      {
        "name": "曹操",
        "heroIds": [
          "h23"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "quanjun_tuji"
          ]
        ]
      },
      {
        "name": "徐晃",
        "heroIds": [
          "h645"
        ],
        "skills": [
          [
            "yifudangguan"
          ],
          [
            "danqijiuzhu"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：版本更新——浅谈新武将张昭、华雄",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_1n9ewiw",
    "name": "语料·吕蒙张昭灵帝",
    "source": "全语料扫描自动登记（命中 1 篇） https://m.ds.163.com/article/5f77f77d12b80d1833315c0b",
    "slots": [
      {
        "name": "灵帝",
        "heroIds": [
          "h101"
        ],
        "skills": [
          [
            "daoxing_xianzu"
          ],
          [
            "jianruo_gongmei"
          ]
        ],
        "points": "全谋",
        "troop": "弩兵"
      },
      {
        "name": "吕蒙",
        "heroIds": [
          "h35"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "jueshui_edi"
          ]
        ],
        "points": "全谋"
      },
      {
        "name": "张昭",
        "heroIds": [
          "h648"
        ],
        "skills": [
          [
            "dashang_sanjun"
          ],
          [
            "shenbing_tianjiang"
          ]
        ],
        "points": "全谋"
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注"
    ]
  },
  {
    "id": "cs_0m5thqt",
    "name": "语料·关羽曹植黄忠",
    "source": "全语料扫描自动登记（命中 1 篇） 《【武将志】黄忠——时代变迁中的传奇老将》 https://m.ds.163.com/article/63efd4d73408360001b51090",
    "slots": [
      {
        "name": "关羽",
        "heroIds": [
          "h451"
        ],
        "skills": [
          [
            "mouding_houdong"
          ],
          [
            "quanjun_tuji"
          ]
        ]
      },
      {
        "name": "黄忠",
        "heroIds": [
          "h442"
        ],
        "skills": [
          [
            "leishi_yingji"
          ],
          [
            "danqijiuzhu"
          ]
        ]
      },
      {
        "name": "曹植",
        "heroIds": [
          "h672"
        ],
        "skills": [
          [
            "henge"
          ],
          [
            "biqi_fengmang"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：【武将志】黄忠——时代变迁中的传奇老将",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_0hgsisa",
    "name": "语料·庞德曹操黄忠",
    "source": "全语料扫描自动登记（命中 1 篇） 《全新爆头武将【xp黄忠】全新典藏战法【定军山】全面解析》 https://m.ds.163.com/article/695cf5d89855357202a5efc3",
    "slots": [
      {
        "name": "黄忠",
        "heroIds": [
          "h442"
        ],
        "skills": [
          [
            "shiwu_xudong"
          ],
          [
            "chengsheng_zhuiji"
          ]
        ]
      },
      {
        "name": "庞德",
        "heroIds": [
          "h586"
        ],
        "skills": [
          [
            "gongqi_bubei"
          ],
          [
            "hunshui_moyu"
          ]
        ]
      },
      {
        "name": "曹操",
        "heroIds": [
          "h23"
        ],
        "skills": [
          [
            "danqijiuzhu"
          ],
          [
            "chue_wujin"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：全新爆头武将【xp黄忠】全新典藏战法【定军山】全面解析",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_09z28la",
    "name": "语料·张机魏延黄忠",
    "source": "全语料扫描自动登记（命中 1 篇） 《新武将xp.黄忠简单解析与可行性队伍搭配》 https://m.ds.163.com/article/695d29fb4be5b726bbc821e5",
    "slots": [
      {
        "name": "黄忠",
        "heroIds": [
          "h442"
        ],
        "skills": [
          [
            "xianqu_tuji"
          ],
          [
            "shiwu_xudong"
          ]
        ]
      },
      {
        "name": "张机",
        "heroIds": [
          "h526"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "sanjun_zhizhong"
          ]
        ]
      },
      {
        "name": "魏延",
        "heroIds": [
          "h649"
        ],
        "skills": [
          [
            "leishi_yingji"
          ],
          [
            "yaoshu"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：新武将xp.黄忠简单解析与可行性队伍搭配",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_0tlxznu",
    "name": "语料·夏侯惇曹操黄忠",
    "source": "全语料扫描自动登记（命中 1 篇） 《新武将xp.黄忠简单解析与可行性队伍搭配》 https://m.ds.163.com/article/695d29fb4be5b726bbc821e5",
    "slots": [
      {
        "name": "黄忠",
        "heroIds": [
          "h442"
        ],
        "skills": [
          [
            "xiansheng_duoren"
          ],
          [
            "shiwu_xudong"
          ]
        ]
      },
      {
        "name": "曹操",
        "heroIds": [
          "h23"
        ],
        "skills": [
          [
            "chue_wujin"
          ],
          [
            "dingjunshan"
          ]
        ]
      },
      {
        "name": "夏侯惇",
        "heroIds": [
          "h449"
        ],
        "skills": [
          [
            "baizhan_wuqie"
          ],
          [
            "yifudangguan"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：新武将xp.黄忠简单解析与可行性队伍搭配",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  },
  {
    "id": "cs_12bauq2",
    "name": "语料·吕蒙太史慈张辽",
    "source": "全语料扫描自动登记（命中 1 篇） https://m.ds.163.com/article/624c12963967730001a3427a",
    "slots": [
      {
        "name": "太史慈",
        "heroIds": [
          "h90"
        ],
        "skills": [
          [
            "shiwu_xudong"
          ],
          [
            "jiji_qihou"
          ]
        ]
      },
      {
        "name": "吕蒙",
        "heroIds": [
          "h35"
        ],
        "skills": [
          [
            "fanji_zhence"
          ],
          [
            "daoxing_xianzu"
          ]
        ]
      },
      {
        "name": "张辽",
        "heroIds": [
          "h27"
        ],
        "skills": [
          [
            "shenbing_tianjiang"
          ],
          [
            "dashang_sanjun"
          ]
        ]
      }
    ],
    "notes": [
      "单篇原文逐格写全（仅 1 篇命中，未获第二篇互证）：",
      "自动登记口径：三格战法均为原文「武将名同行」严格归属；兵种/特性/宝物/陈寿原文未逐格给出 → 留空，交给引擎 L2"
    ],
    "inferred": [
      "体系归属按 systemRules from 表自动判定，非攻略原文标注",
      "槽位顺序沿用原文行序（原文未逐格标注大营/中军/前锋）"
    ]
  }
];
