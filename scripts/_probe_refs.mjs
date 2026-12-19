/**
 * 查 G 简单层第 1 批要用的原语在既有实现里的写法参考。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'src/data/skills.ts'), 'utf8')
  .split(String.fromCharCode(13)).join('');
const types = fs.readFileSync(path.join(root, 'src/engine/types.ts'), 'utf8');

const m = src.match(/export const SKILL_REGISTRY[^=]*=\s*\{/);
const body = src.slice(m.index + m[0].length, src.indexOf('\n};', m.index + m[0].length));
const re = /^\s{2}([A-Za-z_0-9]+):\s*\{\n([\s\S]*?)\n {2}\},/gm;

function findBy(pred, label, max = 2) {
  let mm;
  let n = 0;
  console.log('=== ' + label + ' ===');
  while ((mm = re.exec(body)) !== null && n < max) {
    if (pred(mm[2], mm[1])) {
      const nm = mm[2].match(/name:\s*'([^']+)'/);
      console.log('--- ' + mm[1] + ' (' + (nm ? nm[1] : '?') + ')');
      console.log(mm[2].split('\n').slice(0, 20).map((l) => '  ' + l).join('\n'));
      n++;
    }
  }
  if (!n) console.log('  (无匹配)');
  console.log('');
}

findBy((b) => b.includes("'rest'"), 'rest（休整）', 2);
findBy((b) => b.includes('no_attack'), 'no_attack（无法普通攻击）', 1);
findBy((b) => b.includes('onHurt') && b.includes("'heal'"), 'onHurt + heal（受击后恢复）', 2);
findBy((b) => b.includes('insight'), 'insight（洞察）', 1);
findBy((b) => b.includes("direction: 'caused'") && b.includes('damage_boost'), 'damage_boost caused（自身输出提高）', 2);
findBy((b) => b.includes("direction: 'taken'") && b.includes('damage_reduce'), 'damage_reduce taken（受到伤害降低）', 2);

console.log('=== remove_buffs（移除有益效果）定义 ===');
const rb = types.match(/\| \{ kind: 'remove_buffs'[\s\S]{0,400}/);
if (rb) console.log(rb[0].split('\n').slice(0, 10).map((l) => '  ' + l).join('\n'));
