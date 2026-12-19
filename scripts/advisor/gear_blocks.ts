/**
 * ⚠️ 由 npm run teams:gear:blocks（scripts/fill_gear_blocks.mts）生成，别手改。
 * 分块式配置（大营·X / 兵种：Y / 属性：Z / 宝物：W）逐块抽取，只补空字段。
 */
import type { GearAuto } from './gear_auto';

export const GEAR_BLOCKS: Record<string, GearAuto> = {
 "guilv_liumang_zhenluo#0": {
  "troop": "轻弓兵",
  "traits": [
   "地利",
   "齐射"
  ],
  "points": "全攻",
  "treasure": {
   "name": "彤素",
   "affix": "英勇"
  }
 },
 "guilv_liumang_zhenluo#1": {
  "troop": "弩兵",
  "traits": [
   "地利",
   "迂回"
  ],
  "points": "全谋",
  "treasure": {
   "name": "比翼济世"
  }
 },
 "guilv_liumang_zhenluo#2": {
  "troop": "轻弓兵",
  "traits": [
   "地利",
   "迂回"
  ],
  "points": "全速度",
  "treasure": {
   "name": "大将"
  }
 },
 "taijian_zhangjiao#1": {
  "troop": "选择"
 },
 "taijian_zhangjiao#2": {
  "troop": "选择"
 },
 "fadao_yuanshao#0": {
  "troop": "转换细节"
 },
 "cs_1tqmjea#0": {
  "troop": "宝物以及加点"
 },
 "cs_1tqmjea#1": {
  "troop": "宝物以及加点"
 },
 "cs_1tqmjea#2": {
  "troop": "宝物以及加点"
 }
};
