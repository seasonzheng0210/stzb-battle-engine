/**
 * 给引擎加新状态 `no_recover`（无法恢复兵力，孙坚·遗志用）。
 *
 * 需要在 4 个联合类型里注册（与既有 `siege` 同位置）：
 *   types.ts:94    StatusType（可读集合，供外部引用）
 *   types.ts:2412  StatusType（运行时联合）
 *   types.ts:2524  ActiveStatus（带 remaining 的运行时形态）
 *   types.ts:910   CreateStatus（施加形态）—— 已在 main 分支手工加好
 *
 * 跑法：node scripts/_add_no_recover_status.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const T = path.join(root, 'src/engine/types.ts');
const A = path.join(root, 'src/engine/action.ts');

let src = fs.readFileSync(T, 'utf8').split(String.fromCharCode(13)).join('');

function already() {
  return (src.match(/'no_recover'/g) || []).length;
}

console.log('注册前 no_recover 出现次数:', already());

// ① types.ts:94  —— StatusType 可读集合（注释行）
if (!/\| 'siege' \/\/ 围困：无法回复兵力/.test(src)) {
  console.log('! 找不到 ① 的锚点');
} else {
  src = src.replace(
    /\| 'siege' \/\/ 围困：无法回复兵力/,
    "| 'siege' // 围困：无法回复兵力\n  | 'no_recover' // 无法恢复兵力（孙坚·遗志：自身丧失恢复能力）",
  );
  console.log('① StatusType 可读集合 — 已加');
}

// ② types.ts:2412 —— 运行时 StatusType 联合
if (!/^\s*\| 'siege'$/m.test(src)) {
  console.log('! 找不到 ② 的锚点');
} else {
  src = src.replace(/^\s*\| 'siege'$/m, "  | 'siege'\n  | 'no_recover'");
  console.log('② 运行时 StatusType — 已加');
}

// ③ types.ts:2524 —— ActiveStatus
if (!/\| \{ type: 'siege'; remaining: number; appliedRound: number; sourceSkillType: SkillType; sourceSkillId: string \}/.test(src)) {
  console.log('! 找不到 ③ 的锚点');
} else {
  src = src.replace(
    /\| \{ type: 'siege'; remaining: number; appliedRound: number; sourceSkillType: SkillType; sourceSkillId: string \}/,
    "| { type: 'siege'; remaining: number; appliedRound: number; sourceSkillType: SkillType; sourceSkillId: string }\n"
    + "  | { type: 'no_recover'; remaining: number; appliedRound: number; sourceSkillType: SkillType; sourceSkillId: string }",
  );
  console.log('③ ActiveStatus — 已加');
}

fs.writeFileSync(T, src, 'utf8');
console.log('注册后 no_recover 出现次数:', (src.match(/'no_recover'/g) || []).length);

// ④ action.ts 的中文名映射
let act = fs.readFileSync(A, 'utf8').split(String.fromCharCode(13)).join('');
if (!/case 'siege': return '围困';/.test(act)) {
  console.log('! 找不到 ④ 的锚点（中文名映射）');
} else {
  act = act.replace(
    /case 'siege': return '围困';/,
    "case 'siege': return '围困';\n    case 'no_recover': return '无法恢复兵力';",
  );
  fs.writeFileSync(A, act, 'utf8');
  console.log('④ 中文名映射 — 已加');
}
console.log('完成。');
