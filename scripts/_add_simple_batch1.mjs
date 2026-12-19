/**
 * 插入 G 简单层第 1 批战法到 src/data/skills.ts（SKILL_REGISTRY 末尾、百家词条之前）。
 *
 * 第 1 批 6 个（全部可用现有引擎原语实现，不需新原语）：
 *   援军之策（少帝 3星）  第 5 回合起每回合恢复我军群体 76%（受谋略）
 *   身佑废皇（曹节 4星）  友军全体受到伤害与造成伤害都降 28%（受谋略），持续 2 回合
 *   斩将搴旗（丁奉 4星）  对敌军单体猛攻 325%，此后 1 回合无法普通攻击
 *   望族不息（蒯良＆蒯越）自身受策略攻击伤害后 90% 几率恢复 136%（受谋略）
 *   奇士薄寿（戏志才 4星）自身谋略+50、前 4 回合防御-50%、处于洞察
 *   固陵杀将（潘璋 4星）  自身攻击伤害+42%（受攻击）持续 1 回合 + 对敌军单体攻击 130%
 *
 * 数值均取自官方包内表 `tb_cfg_skill_detail_40000.bin`，换算
 *   基值@80 = f13 + 0.4×f12 ；成长率 = f12/200
 *
 * 跑法：node scripts/_add_simple_batch1.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const SK = path.join(root, 'src/data/skills.ts');

const BLOCK = `
  /**
   * —— 缺口 G 简单层 · 第 1 批（2026-10-24）——
   *
   * 低星武将的主战法未实现 → \`mainSkillId\` 留空（164 → 逐批回填）。
   * 这批 6 个**全部可用现有引擎原语实现**，不需新原语。
   * 数值取自官方包内表 \`tb_cfg_skill_detail_40000.bin\`（skill_id 见各条注释），
   * 换算：基值@80 = f13 + 0.4×f12；成长率 = f12/200。
   */

  /** 援军之策（少帝 h414 · 3星 · 群）：战斗开始后第 5 回合起，每回合恢复我军群体一定兵力
   *  （恢复率 76.0%，受谋略属性影响）。
   *  官方：skill_id 200185，effect 402（休整）；detail 20018501 intel=140 const=20
   *  → base80 = 20 + 0.4×140 = 76.0 ✅，growth = 140/200 = 0.7。 */
  yuanjun_zhice: {
    id: 'yuanjun_zhice',
    name: '援军之策',
    type: 'command',
    phase: 'prep',
    range: 5,
    triggerRate: 1,
    targetMode: 'all',
    targetSide: 'ally',
    retainAfterDeath: true,
    tags: ['heal', 'rest'],
    output: [
      { kind: 'inflict_status', status: { type: 'rest', rate: 76, growthRate: 0.7, duration: 999, startRound: 5, strategyScaled: true } },
    ],
  },

  /** 身佑废皇（曹节 h471 · 4星 · 魏）：使友军全体受到攻击的伤害以及发动攻击造成的伤害
   *  都降低 28.0%（受谋略属性影响），持续 2 回合。
   *  官方：skill_id 200631，effect 522（受到攻击伤害降低）/ 532（攻击伤害降低）；
   *  detail 20063101/02 intel=45 const=10 → base80 = 10 + 0.4×45 = 28.0 ✅，growth = 0.225。 */
  shenyou_feihuang: {
    id: 'shenyou_feihuang',
    name: '身佑废皇',
    type: 'command',
    phase: 'prep',
    range: 5,
    triggerRate: 1,
    targetMode: 'all',
    targetSide: 'ally',
    retainAfterDeath: true,
    tags: ['damage_reduce', 'damage_boost'],
    output: [
      // ① 友军全体受到攻击的伤害降低 28%（受谋略）
      {
        kind: 'inflict_status',
        targetSide: 'ally',
        targetMode: 'all',
        status: { type: 'damage_reduce', rate: 0.28, duration: 2, strategyScaled: true, growthRate: 0.225, damageType: 'physical' },
      },
      // ② 友军全体发动攻击造成的伤害降低 28%（受谋略）
      {
        kind: 'inflict_status',
        targetSide: 'ally',
        targetMode: 'all',
        status: { type: 'damage_boost', rate: -0.28, duration: 2, direction: 'caused', strategyScaled: true, growthRate: 0.225 },
      },
    ],
  },

  /** 斩将搴旗（丁奉 h481 · 4星 · 吴）：对敌军单体发动一次猛攻（伤害率 325.0%），
   *  但此后将无法进行普通攻击，持续 1 回合。
   *  官方：skill_id 200700，effect 301（攻击伤害）/ 952（无法普通攻击）；
   *  detail 20070012 const=325 → base80 = 325.0 ✅（固定值，无成长）。 */
  zhanzhan_qianqi: {
    id: 'zhanzhan_qianqi',
    name: '斩将搴旗',
    type: 'active',
    prepare: false,
    range: 5,
    triggerRate: 1,
    targetMode: 'random_single',
    targetSide: 'enemy',
    tags: ['damage', 'no_attack'],
    output: [
      // ① 对敌军单体发动一次猛攻（伤害率 325%）
      { kind: 'physical_damage', rate: 325 },
      // ② 此后 1 回合无法进行普通攻击
      { kind: 'inflict_status', target: 'self', status: { type: 'no_attack', duration: 1 } },
    ],
  },

  /** 望族不息（蒯良＆蒯越 h499 · 4星 · 群）：战斗中，当自身受到策略攻击的伤害后，
   *  有 90.0% 的几率能恢复一定兵力（恢复率 136.0%，受谋略属性影响）。
   *  官方：skill_id 200740，effect 100000401（急救）；detail 20074001 intel=200 const=56
   *  → base80 = 56 + 0.4×200 = 136.0 ✅，growth = 200/200 = 1.0。 */
  wangzu_bufu: {
    id: 'wangzu_bufu',
    name: '望族不息',
    type: 'passive',
    timing: 'battle_start',
    range: 5,
    triggerRate: 1,
    targetMode: 'self',
    tags: ['heal'],
    // 自身受到**策略攻击**的伤害后 → 90% 几率恢复 136%（受谋略）
    onHurt: {
      victim: 'self',
      rate: 0.9,
      damageKind: 'strategy',
      applyTo: 'victim',
      output: [{ kind: 'heal', rate: 136, strategyScaled: true, growthRate: 1.0, target: 'self' }],
    },
    output: [],
  },

  /** 奇士薄寿（戏志才 h503 · 4星 · 魏）：使自身谋略属性提高 50.0，
   *  战斗开始后前 4 回合，使自身防御属性降低 50.0%，并处于洞察状态。
   *  官方：skill_id 200744，effect 103（谋略属性提高）/ 202（防御属性降低）/ 511（洞察）；
   *  detail 20074402 const=5000 → 谋略 +50 点（÷100）；detail 20074401 const=50000000
   *  → 防御 -50%（百分比，÷1000000）。 */
  qishi_boshou: {
    id: 'qishi_boshou',
    name: '奇士薄寿',
    type: 'passive',
    timing: 'battle_start',
    range: 5,
    triggerRate: 1,
    targetMode: 'self',
    tags: ['buff_strategy', 'debuff_defense', 'insight'],
    output: [
      // ① 自身谋略属性提高 50 点（固定）
      { kind: 'inflict_status', target: 'self', status: { type: 'strategy_buff', amount: 50, duration: 999 } },
      // ② 战斗开始后前 4 回合：自身防御属性降低 50%
      { kind: 'inflict_status', target: 'self', status: { type: 'defense_buff', amount: -50, percent: true, duration: 4 } },
      // ③ 自身处于洞察状态（免疫混乱/怯战/暴走/犹豫）
      { kind: 'inflict_status', target: 'self', status: { type: 'insight', duration: 999 } },
    ],
  },

  /** 固陵杀将（潘璋 h504 · 4星 · 吴）：使自身进行攻击的伤害提高 42.0%（受攻击属性影响），
   *  持续 1 回合，并对敌军单体发动一次攻击（伤害率 130.0%）。
   *  官方：skill_id 200745，effect 531（造成策略攻击伤害提高）/ 301（攻击伤害）；
   *  detail 20074501 intel=30 const=30 → base80 = 30 + 0.4×30 = 42.0 ✅，growth = 30/200 = 0.15；
   *  detail 20074512 const=130 → 伤害率 130%（固定）。 */
  guling_shajiang: {
    id: 'guling_shajiang',
    name: '固陵杀将',
    type: 'active',
    prepare: false,
    range: 5,
    triggerRate: 1,
    targetMode: 'random_single',
    targetSide: 'enemy',
    tags: ['damage', 'damage_boost'],
    output: [
      // ① 自身进行攻击的伤害提高 42%（受攻击属性影响），持续 1 回合
      {
        kind: 'inflict_status',
        target: 'self',
        status: { type: 'damage_boost', rate: 0.42, duration: 1, direction: 'caused', attackScaled: true, growthRate: 0.15 },
      },
      // ② 对敌军单体发动一次攻击（伤害率 130%）
      { kind: 'physical_damage', rate: 130 },
    ],
  },
`;

let src = fs.readFileSync(SK, 'utf8').split(String.fromCharCode(13)).join('');
const anchor = "\n  // 百家词条（21 条，见 src/data/baijia.ts；与普通战法同池，不做副将专属装配）";
if (!src.includes(anchor)) {
  console.error('! 找不到插入锚点');
  process.exit(1);
}
if (src.includes('yuanjun_zhice:')) {
  console.log('· 已存在（幂等跳过）');
  process.exit(0);
}
src = src.replace(anchor, '\n' + BLOCK + anchor);
fs.writeFileSync(SK, src, 'utf8');
console.log('✓ 已插入 6 个战法');
