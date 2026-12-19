/**
 * 插入 G 简单层第 2 批战法到 src/data/skills.ts（SKILL_REGISTRY 末尾、百家词条之前）。
 *
 * 第 2 批 7 个（全部可用现有引擎原语实现，不需新原语）：
 *   花中秀（花鬘）      对敌军单体攻击 255% + 攻击/谋略降 45%（受攻击）
 *   龙骧虎步（何进）    准备 1 回合 + 对敌军群体猛击 200% + 自身攻防+20 持续 2 回合
 *   叛羌急袭（俄何烧戈）对敌军群体攻击 225% + 下一回合自身犹豫
 *   疫箭拦江（朵思大王）准备 1 回合 + 敌军群体动摇 130% + 恐慌 130%（受谋略）持续 2 回合
 *   月偃蛮平（关索）    对敌军单体攻击 190% + 犹豫 2~3 回合
 *   勇而无算（文钦）    对敌军群体攻击 200% + 自身受谋略伤害提高 50% 持续 1 回合
 *   赈穷救急（张邈）    恢复友军单体 160%（受谋略）+ 其下次攻击伤害提高 20%
 *
 * 数值均取自官方包内表 `tb_cfg_skill_detail_40000.bin`，换算
 *   基值@80 = f13 + 0.4×f12 ；成长率 = f12/200
 *
 * 跑法：node scripts/_add_simple_batch2.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const SK = path.join(root, 'src/data/skills.ts');

const BLOCK = `
  /**
   * —— 缺口 G 简单层 · 第 2 批（2026-10-24）——
   *
   * 数值取自官方包内表 \`tb_cfg_skill_detail_40000.bin\`（skill_id 见各条注释），
   * 换算：基值@80 = f13 + 0.4×f12；成长率 = f12/200。
   */

  /** 花中秀（花鬘 h520 · 4星 · 群）：对敌军单体发动攻击（伤害率 255.0%），
   *  并使其攻击、谋略降低 45.0%（受攻击属性影响），持续 2 回合。
   *  官方：skill_id 200760，effect 301（攻击伤害）/ 201（攻击属性降低）/ 203（谋略属性降低）；
   *  detail 20076001 const=255 → 伤害率 255%（固定）；
   *  detail 20076002/03 intel=50000000 const=25000000 → base80 = 45000000 → ÷1000000 = 45%，
   *  growth = 250000（受攻击缩放，÷1000000 → 0.25/点）。 */
  huazhong_xiu: {
    id: 'huazhong_xiu',
    name: '花中秀',
    type: 'active',
    prepare: false,
    range: 5,
    triggerRate: 1,
    targetMode: 'random_single',
    targetSide: 'enemy',
    tags: ['damage', 'debuff_attack', 'debuff_strategy'],
    output: [
      { kind: 'physical_damage', rate: 255 },
      {
        kind: 'inflict_status',
        status: { type: 'attack_buff', amount: -45, percent: true, duration: 2, attackScaled: true, growthRate: 0.25 },
      },
      {
        kind: 'inflict_status',
        status: { type: 'strategy_buff', amount: -45, percent: true, duration: 2, attackScaled: true, growthRate: 0.25 },
      },
    ],
  },

  /** 龙骧虎步（何进 h570 · 4星 · 魏）：准备 1 回合，对敌军群体发动一次猛击（伤害率 200.0%），
   *  并使自身攻击、防御属性提升 20.0，持续 2 回合。
   *  官方：skill_id 200250，effect 301（攻击伤害）/ 101（攻击属性提高）/ 102（防御属性提高）；
   *  detail 20025001 const=200 → 伤害率 200%（固定）；
   *  detail 20025012/13 const=2000 → 属性 +20 点（÷100，固定值）。 */
  longxiang_hubu: {
    id: 'longxiang_hubu',
    name: '龙骧虎步',
    type: 'active',
    prepare: true,
    range: 5,
    triggerRate: 1,
    targetMode: 'all',
    targetSide: 'enemy',
    tags: ['damage', 'buff_attack', 'buff_defense'],
    output: [
      { kind: 'physical_damage', rate: 200 },
      { kind: 'inflict_status', target: 'self', status: { type: 'attack_buff', amount: 20, duration: 2 } },
      { kind: 'inflict_status', target: 'self', status: { type: 'defense_buff', amount: 20, duration: 2 } },
    ],
  },

  /** 叛羌急袭（俄何烧戈 h637 · 4星 · 群）：对敌军群体发动一次攻击（伤害率 225.0%），
   *  下一回合内，自身将会陷入犹豫状态。
   *  官方：skill_id 200905，effect 301（攻击伤害）/ 902（自身下一回合犹豫）；
   *  detail 20090501 const=225 → 伤害率 225%（固定）。
   *
   * 犹豫用 \`duration: 2\`：战法在**自己行动时**发动 → 状态覆盖自己**下一个**行动回合
   *  （引擎 duration 语义：行动中施加 → duration 2 = 覆盖目标下一个行动回合）。 */
  panqiang_jixi: {
    id: 'panqiang_jixi',
    name: '叛羌急袭',
    type: 'active',
    prepare: false,
    range: 5,
    triggerRate: 1,
    targetMode: 'all',
    targetSide: 'enemy',
    tags: ['damage', 'hesitation'],
    output: [
      { kind: 'physical_damage', rate: 225 },
      { kind: 'inflict_status', target: 'self', status: { type: 'hesitation', duration: 2 } },
    ],
  },

  /** 疫箭拦江（朵思大王 h640 · 4星 · 群）：1 回合准备，使敌军群体陷入动摇（伤害率 130.0%）
   *  和恐慌状态（伤害率 130.0%，受谋略属性影响），持续 2 回合。
   *  官方：skill_id 200908，effect 303（动摇）/ 304（恐慌）；
   *  detail 20090801 const=130 → 动摇 130%（固定，物理 DoT）；
   *  detail 20090802 intel=175 const=60 → base80 = 60 + 0.4×175 = 130 ✅，growth = 0.875（受谋略）。 */
  yijian_lanjiang: {
    id: 'yijian_lanjiang',
    name: '疫箭拦江',
    type: 'active',
    prepare: true,
    range: 5,
    triggerRate: 1,
    targetMode: 'all',
    targetSide: 'enemy',
    tags: ['unrest', 'panic'],
    output: [
      { kind: 'inflict_status', status: { type: 'unrest', duration: 2, rate: 130 } },
      { kind: 'inflict_status', status: { type: 'panic', duration: 2, rate: 130, growthRate: 0.875 } },
    ],
  },

  /** 月偃蛮平（关索 h642 · 4星 · 蜀）：对敌军单体发动一次攻击（伤害率 190.0%），
   *  并使其陷入犹豫状态，持续 2 回合-3 回合。
   *  官方：skill_id 200910，effect 301（攻击伤害）/ 502（犹豫，2 条同参行 → 2~3 回合）；
   *  detail 20091001 const=190 → 伤害率 190%（固定）。 */
  yueyan_manping: {
    id: 'yueyan_manping',
    name: '月偃蛮平',
    type: 'active',
    prepare: false,
    range: 5,
    triggerRate: 1,
    targetMode: 'random_single',
    targetSide: 'enemy',
    tags: ['damage', 'hesitation'],
    output: [
      { kind: 'physical_damage', rate: 190 },
      { kind: 'inflict_status', status: { type: 'hesitation', duration: 2 } },
    ],
  },

  /** 勇而无算（文钦 h643 · 4星 · 魏）：对敌军群体发动一次攻击（伤害率 200.0%），
   *  同时使自身受到的谋略攻击伤害提高 50.0%，持续 1 回合。
   *  官方：skill_id 200911，effect 301（攻击伤害）/ 523（受到策略伤害提高）；
   *  detail 20091101 const=200 → 伤害率 200%（固定）；
   *  detail 20091112 const=50 → 易伤 50%（固定，direction='taken' + damageType='strategy'）。 */
  yonger_wusuan: {
    id: 'yonger_wusuan',
    name: '勇而无算',
    type: 'active',
    prepare: false,
    range: 5,
    triggerRate: 1,
    targetMode: 'all',
    targetSide: 'enemy',
    tags: ['damage', 'damage_boost'],
    output: [
      { kind: 'physical_damage', rate: 200 },
      {
        kind: 'inflict_status',
        target: 'self',
        status: { type: 'damage_boost', rate: 0.5, duration: 1, direction: 'taken', damageType: 'strategy' },
      },
    ],
  },

  /** 赈穷救急（张邈 h694 · 4星 · 魏）：恢复友军单体一定兵力（恢复率 160.0%，受谋略属性影响），
   *  并使其下 1 次攻击造成的伤害提高 20.0%。
   *  官方：skill_id 200969，effect 401（急救恢复）/ 531（造成策略攻击伤害提高）；
   *  detail 20096901 intel=250 const=60 → base80 = 60 + 0.4×250 = 160 ✅，growth = 250/200 = 1.25；
   *  detail 20096902 const=20 → 增伤 20%（固定）。
   *
   * 恢复与增伤作用于**同一目标** → 用 \`heal.attachStatus\`（先例：知人待士 / 幽兰洛神）。 */
  zhengqiong_jiuji: {
    id: 'zhengqiong_jiuji',
    name: '赈穷救急',
    type: 'active',
    prepare: false,
    range: 5,
    triggerRate: 1,
    targetMode: 'random_single',
    targetSide: 'ally',
    tags: ['heal', 'damage_boost'],
    output: [
      {
        kind: 'heal',
        rate: 160,
        strategyScaled: true,
        growthRate: 1.25,
        targetSide: 'ally',
        targetMode: 'random_single',
        excludeSelf: true,
        // 该目标下一次攻击造成的伤害提高 20%（一次性，charges 1）
        attachStatus: { type: 'damage_boost', rate: 0.2, duration: 999, direction: 'caused', charges: 1 },
      },
    ],
  },
`;

let src = fs.readFileSync(SK, 'utf8').split(String.fromCharCode(13)).join('');
const anchor = "\n  // 百家词条（21 条，见 src/data/baijia.ts；与普通战法同池，不做副将专属装配）";
if (!src.includes(anchor)) {
  console.error('! 找不到插入锚点');
  process.exit(1);
}
if (src.includes('huazhong_xiu:')) {
  console.log('· 已存在（幂等跳过）');
  process.exit(0);
}
src = src.replace(anchor, '\n' + BLOCK + anchor);
fs.writeFileSync(SK, src, 'utf8');
console.log('✓ 已插入 7 个战法');
