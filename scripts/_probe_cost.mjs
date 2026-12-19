/**
 * 分析 152 个未实现战法的**实现成本**：
 * 按描述的机制数量分层，看有多少是「单效果简单战法」可批量实现。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const heroes = JSON.parse(fs.readFileSync(path.join(root, 'web/data/heroes.json'), 'utf8'));
const src = fs.readFileSync(path.join(root, 'src/data/skills.ts'), 'utf8')
  .split(String.fromCharCode(13)).join('');

const nameToId = new Map();
{
  const m = src.match(/export const SKILL_REGISTRY[^=]*=\s*\{/);
  const start = m.index + m[0].length;
  const end = src.indexOf('\n};', start);
  const body = src.slice(start, end > 0 ? end : undefined);
  const re = /^\s{2}([A-Za-z_0-9]+):\s*\{\n([\s\S]*?)\n {2}\},/gm;
  let mm;
  while ((mm = re.exec(body)) !== null) {
    const nm = mm[2].match(/name:\s*'([^']+)'/);
    if (nm) nameToId.set(nm[1], mm[1]);
  }
}

const empty = heroes.filter((h) => !h.mainSkillId);
const missing = empty.filter((h) => h.mainSkillName && !nameToId.has(h.mainSkillName));

/** 机制线索：统计每个描述里出现的机制类词汇数量 */
const MECH = [
  '伤害提高', '伤害降低', '恢复', '攻击距离', '速度', '先手', '洞察', '规避',
  '混乱', '怯战', '犹豫', '暴走', '围困', '无法恢复兵力', '无法发动',
  '反击', '援护', '分兵', '策略攻击', '普通攻击', '嘲讽', '解除',
  '休整', '士气', '每回合', '持续', '触发',
];

const tiers = { simple: [], mid: [], complex: [] };
for (const h of missing) {
  const d = h.skillDesc || '';
  const hits = MECH.filter((k) => d.includes(k));
  const len = d.length;
  let tier;
  if (hits.length <= 2 && len <= 60) tier = 'simple';
  else if (hits.length <= 4 && len <= 130) tier = 'mid';
  else tier = 'complex';
  tiers[tier].push({ h, hits, len, d });
}

console.log('未实现战法（低星武将）共 %d 个\n', missing.length);
console.log('=== 实现成本分层 ===');
console.log('  简单（≤2 机制、描述 ≤60 字）: %d', tiers.simple.length);
console.log('  中等（≤4 机制、描述 ≤130 字）: %d', tiers.mid.length);
console.log('  复杂:                          %d', tiers.complex.length);
console.log('');

console.log('=== 简单层样本（可批量实现）===');
for (const { h, hits, d } of tiers.simple.slice(0, 22)) {
  console.log('  ' + h.mainSkillName + '（' + h.name + '）机制=' + hits.join('/'));
  console.log('     ' + d.slice(0, 96));
}
console.log('');

console.log('=== 中等层样本 ===');
for (const { h, hits, d } of tiers.mid.slice(0, 8)) {
  console.log('  ' + h.mainSkillName + '（' + h.name + '）机制=' + hits.join('/'));
  console.log('     ' + d.slice(0, 100));
}

// 已实现战法的复杂度参照
console.log('');
console.log('=== 参照：已实现战法的字段结构（挑一个单效果的）===');
const one = src.match(/^\s{2}(kuidi):\s*\{\n([\s\S]*?)\n {2}\},/m);
if (one) console.log(one[2].split('\n').map((l) => '  ' + l).join('\n'));
