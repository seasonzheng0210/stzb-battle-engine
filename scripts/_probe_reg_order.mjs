/**
 * 查注册表结构：新战法插在哪、按什么顺序。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'src/data/skills.ts'), 'utf8')
  .split(String.fromCharCode(13)).join('');

const m = src.match(/export const SKILL_REGISTRY[^=]*=\s*\{/);
const start = m.index + m[0].length;
const end = src.indexOf('\n};', start);
const body = src.slice(start, end);

const re = /^\s{2}([A-Za-z_0-9]+):\s*\{\n([\s\S]*?)\n {2}\},/gm;
const list = [];
let mm;
while ((mm = re.exec(body)) !== null) {
  const nm = mm[2].match(/name:\s*'([^']+)'/);
  list.push([mm[1], nm ? nm[1] : '?']);
}
console.log('注册表条目数:', list.length);
console.log('');

// 看是不是按拼音排（取首字）
const firsts = list.map(([, n]) => n[0] || '');
const sorted = [...firsts].sort();
console.log('是否按首字排序:', JSON.stringify(firsts) === JSON.stringify(sorted) ? '是' : '否');
console.log('');

const targets = ['北疆白马', '斧钺之利', '乱离中宫', '斫方善辞', '孤城死守', '国士', '苦肉计'];
for (const t of targets) {
  const i = list.findIndex((x) => x[1] === t);
  if (i >= 0) {
    console.log('  ' + t + ' → id=' + list[i][0] + ' 位置#' + i +
      '  邻居: ' + list.slice(Math.max(0, i - 1), i + 2).map((x) => x[0]).join(','));
  }
}

console.log('');
console.log('=== 前 8 个 / 后 8 个 ===');
console.log('  ' + list.slice(0, 8).map((x) => x[0]).join(', '));
console.log('  ...');
console.log('  ' + list.slice(-8).map((x) => x[0]).join(', '));

// 找 b 开头的段落位置（北疆白马 beijiangbaima）
console.log('');
console.log('=== 拼音 b 段前后 ===');
for (let i = 0; i < list.length; i++) {
  if (list[i][0].startsWith('beijiang') || list[i][0].startsWith('beidong')) {
    console.log('  #' + i + ' ' + list.slice(Math.max(0, i - 2), i + 3).map((x) => x[0] + '(' + x[1] + ')').join(', '));
    break;
  }
}
