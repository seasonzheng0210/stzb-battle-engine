/**
 * 武将赛季版本（2026-12-05 用户定）：同名多版武将用赛季前缀区分（普通 / XP / S2 / SP / S3）。
 *
 * 权威来源（2026-12-16 改为官方字段）：`web/data/heroes.json` 的 `season` 字段
 * （官方源 N/XP/S2/S3/SP，全库 395 卡西每卡都有值：N 310 / XP 30 / S2 20 / S3 14 / SP 21）。
 * 原手工表只覆盖五星星级部分（漏了 h807 司马懿 / h794 荀彧 / h787 程昱 等裸名 XP 卡，
 * 以及 h557 张梁 / h585 曹仁 / h553 朱儁 / h562 张宝 等裸名 SP 卡），现改为按 id 查表。
 *
 * 手工补标（官方字段为 N，但经公告原文核过属赛季兑换）：h2 十常侍 = S3。
 *
 * 查证过不是赛季版的易混条目：汉曹操(h804·举义诛暴，官网 100804 普通新将)、
 * 群貂蝉(h337·白楼独舞，官网 100337 普通卡池)。
 * 赛季口径只用于 UI 展示，匹配/锚定链路一律用库内原名。
 */

export type HeroSeason = '普通' | 'XP' | 'S2' | 'SP' | 'S3';

/** id → 赛季（仅非普通卡；源：`web/data/heroes.json` 的 `season` 字段） */
const OFFICIAL_SEASON: Record<string, HeroSeason> = {
  "h653": 'XP',
  "h495": 'S3',
  "h102001": 'SP',
  "h784": 'XP',
  "h808": 'XP',
  "h807": 'XP',
  "h479": 'S2',
  "h794": 'XP',
  "h102002": 'SP',
  "h102014": 'SP',
  "h534": 'SP',
  "h788": 'XP',
  "h675": 'XP',
  "h691": 'XP',
  "h806": 'XP',
  "h815": 'XP',
  "h802": 'XP',
  "h787": 'XP',
  "h684": 'XP',
  "h800": 'XP',
  "h791": 'XP',
  "h810": 'XP',
  "h477": 'S2',
  "h557": 'SP',
  "h585": 'SP',
  "h498": 'S3',
  "h553": 'SP',
  "h709": 'XP',
  "h480": 'S2',
  "h496": 'S3',
  "h476": 'S2',
  "h478": 'S2',
  "h799": 'XP',
  "h102004": 'SP',
  "h102003": 'SP',
  "h102012": 'SP',
  "h102015": 'SP',
  "h102016": 'SP',
  "h102011": 'SP',
  "h795": 'XP',
  "h652": 'XP',
  "h792": 'XP',
  "h562": 'SP',
  "h497": 'S3',
  "h708": 'XP',
  "h102017": 'SP',
  "h102005": 'SP',
  "h352": 'S2',
  "h359": 'XP',
  "h420": 'S2',
  "h481": 'S2',
  "h482": 'S2',
  "h483": 'S2',
  "h484": 'S2',
  "h499": 'S3',
  "h500": 'S3',
  "h501": 'S3',
  "h502": 'S3',
  "h503": 'S3',
  "h504": 'S3',
  "h505": 'S3',
  "h506": 'S3',
  "h507": 'S3',
  "h508": 'S3',
  "h527": 'XP',
  "h528": 'XP',
  "h529": 'XP',
  "h530": 'XP',
  "h531": 'XP',
  "h532": 'XP',
  "h102006": 'SP',
  "h102007": 'SP',
  "h102008": 'SP',
  "h102009": 'SP',
  "h102010": 'SP',
  "h60": 'S2',
  "h71": 'S2',
  "h314": 'XP',
  "h342": 'S2',
  "h343": 'S2',
  "h344": 'S2',
  "h345": 'S2',
  "h346": 'S2',
  "h347": 'S2',
  "h348": 'S2',
  // 手工补标（官方 season=N，但 S3 活动兑换）
  h2: 'S3',
};

export function seasonOf(id: string, name: string): HeroSeason {
  const off = OFFICIAL_SEASON[id];
  if (off) return off;
  // 兜底：id 不在表时按库内名自带的 XP / SP 前缀识别
  if (/^XP/i.test(name)) return 'XP';
  if (/^SP/i.test(name)) return 'SP';
  return '普通';
}

/**
 * 玩家视角显示名：非普通版本统一加「赛季·」前缀。
 * XP/SP 的库内名自带前缀（XP周瑜），剥掉重拼保证格式统一（XP·周瑜 / SP·袁术 / S2·吕布）。
 * 只用于 UI 展示；匹配/锚定链路一律用库内原名，别把带前缀的名字喂给匹配。
 */
export function heroDisplayName(id: string, name: string): string {
  const season = seasonOf(id, name);
  if (season === '普通') return name;
  return `${season}·${name.replace(/^(XP|SP)/i, '')}`;
}
