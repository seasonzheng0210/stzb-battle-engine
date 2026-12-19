/**
 * 知识库检索验收（20 条手工问题集）
 * ---------------------------------------------------------------------------
 * 标准（docs/攻略知识库方案.md §6）：命中率(top3) ≥ 85%，top1 相关率 ≥ 70%。
 * 跑法：node scripts/guides/kb_eval.mjs [-v]
 */
import { KnowledgeBase, loadKb } from './kb_search.mjs';

const VERBOSE = process.argv.includes('-v') || process.argv.includes('--verbose');

/** expect：任一命中即算对（按 id 或 name 比对） */
const CASES = [
  { q: '流氓队怎么组', expect: ['system:流氓'] },
  { q: '法刀怎么组', expect: ['system:法刀'] },
  { q: '关羽带什么战法', expect: ['hero:关羽'] },
  { q: '张机常带什么战法', expect: ['hero:张机'] },
  { q: '始计给谁带', expect: ['skill:shiji'] },
  { q: '一骑当千是什么战法', expect: ['skill:yiji_dangqian'] },
  { q: '三曹阵容怎么配', expect: ['lineup:sancao'] },
  { q: '关妹怎么配队', expect: ['hero:关银屏'] },
  { q: '大狗厉害吗', expect: ['hero:荀彧'] },
  { q: '孙权跟谁搭', expect: ['hero:孙权'] },
  { q: '神兵天降效果', expect: ['skill:shenbing_tianjiang', 'skill:神兵天降'] },
  { q: '肉步怎么玩', expect: ['system:肉步'] },
  { q: '魏智队', expect: ['system:魏智'] },
  { q: '灵帝', expect: ['hero:灵帝'] },
  { q: '嘟嘟队是什么', expect: ['system:都督'] },
  { q: '攻其不备谁带', expect: ['skill:gongqi_bubei', 'skill:攻其不备'] },
  { q: '蜀骑怎么组', expect: ['system:蜀骑'] },
  { q: '谋定后动', expect: ['skill:mouding_houdong', 'skill:谋定后动'] },
  { q: '大乔带什么', expect: ['hero:大乔'] },
  { q: '浑水摸鱼给谁', expect: ['skill:hunshui_moyu', 'skill:浑水摸鱼'] },
];

/**
 * L0 机制 / L3 场景 组（2026-11-10 新增）
 * 与上面 20 条**分开统计** —— 原问题集的 100% 基线要保持可比，不能让新题改变老指标。
 * 这批考的是「问规则而不是问某个将/某支队伍」时，机制卡能不能压过实体卡。
 */
const MECH_CASES = [
  { q: '始计的洞察怎么才能触发', expect: ['mechanic:jizhan-insight'] },
  { q: '洞察和解除控制有什么区别', expect: ['mechanic:cleanse', 'mechanic:jizhan-insight'] },
  { q: '战法冲突怎么判定', expect: ['mechanic:skill-conflict'] },
  { q: '兵种特性的伤害加成和战法加成冲突吗', expect: ['mechanic:bonus-conflict', 'mechanic:troop-trait'] },
  { q: '指挥战法的判定顺序', expect: ['mechanic:command-skill'] },
  { q: '浑水摸鱼为什么控制两回合', expect: ['mechanic:hanshui-control'] },
  { q: '物理伤害和策略伤害有什么区别', expect: ['mechanic:attr-damage'] },
  { q: '队伍怎么才能活下去减伤怎么堆', expect: ['mechanic:survive'] },
  { q: '四大属性加点的机制', expect: ['mechanic:attr-damage'] },
  { q: '铁城雄兵剧本强征军怎么玩', expect: ['scene:tiecheng'] },
  { q: '英雄纵横剧本有什么特性', expect: ['scene:yingxiong-zongheng'] },
  { q: '洞察状态是什么', expect: ['mechanic:engine-减益', 'mechanic:engine-增益', 'mechanic:cleanse'] },
];

const kb = new KnowledgeBase(loadKb());

function runGroup(cases, label) {
  let hit3 = 0;
  let hit1 = 0;
  const fails = [];
  for (const c of cases) {
    const r = kb.search(c.q, { top: 3 });
    const ids = r.hits.map((h) => h.card.id);
    const names = r.hits.map((h) => h.card.name);
    const ok1 = c.expect.some((e) => ids[0] === e || names[0] === e);
    const ok3 = c.expect.some((e) => ids.includes(e) || names.includes(e));
    if (ok1) hit1++;
    if (ok3) hit3++;
    if (!ok3) fails.push({ q: c.q, expect: c.expect, got: ids });
    if (VERBOSE || !ok3) {
      console.log(`${ok1 ? '✓' : ok3 ? '~' : '✗'} ${c.q}`);
      console.log(`    top3: ${r.hits.map((h) => `[${h.card.type}]${h.card.name}(${h.score})`).join(' | ')}`);
      if (!ok3) console.log(`    期望: ${c.expect.join(' / ')}`);
    }
  }
  const n = cases.length;
  console.log('');
  console.log(`【${label}】命中率(top3)：${hit3}/${n} = ${((hit3 / n) * 100).toFixed(0)}%　top1 相关率：${hit1}/${n} = ${((hit1 / n) * 100).toFixed(0)}%`);
  if (fails.length) {
    console.log('  未命中：');
    for (const f of fails) console.log(`  · ${f.q} → 期望 ${f.expect.join('/')}，实得 ${f.got.join(' | ')}`);
  }
  return { hit3, hit1, n, fails };
}

const a = runGroup(CASES, '原 20 条（实体/体系）');
const b = runGroup(MECH_CASES, '新 12 条（L0 机制 / L3 场景）');
console.log('');
console.log(`原题组标准：命中 ≥85%、top1 ≥70% → ${a.hit3 / a.n >= 0.85 && a.hit1 / a.n >= 0.7 ? 'PASS' : 'FAIL'}`);
console.log(`机制组标准：命中 ≥85%、top1 ≥70% → ${b.hit3 / b.n >= 0.85 && b.hit1 / b.n >= 0.7 ? 'PASS' : 'FAIL'}`);
process.exit(
  a.hit3 / a.n >= 0.85 && a.hit1 / a.n >= 0.7 && b.hit3 / b.n >= 0.85 && b.hit1 / b.n >= 0.7 ? 0 : 1,
);
