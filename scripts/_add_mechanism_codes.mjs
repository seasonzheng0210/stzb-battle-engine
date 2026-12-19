/**
 * 把新实现的战法挂进机制码表（`src/data/mechanisms.ts`）。
 *
 * 机制码来自官方 effect 位串（`stzb_capture/skill_effect_map_rows.json`）。
 * 归一规则：长码 `1000005xx` → 短码 `5xx`（与既有实现一致 ——
 * 九锡黄龙官方 effect 是 `101;100000513`，机制表里挂的是 `513: 1`）。
 *
 * 跑法：node scripts/_add_mechanism_codes.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const MECH = path.join(root, 'src/data/mechanisms.ts');
const EMAP = path.join(
  'C:/Users/Administrator/WorkBuddy/2026-07-30-20-07-34/stzb_capture/skill_effect_map_rows.json');

let src = fs.readFileSync(MECH, 'utf8').split(String.fromCharCode(13)).join('');
const emap = JSON.parse(fs.readFileSync(EMAP, 'utf8'));
const byName = new Map(emap.map((x) => [x.name, x]));

/** 新实现的战法：引擎 id → 中文名 */
const NEW = {
  beijiang_baima: '北疆白马',
  luoli_zhonggong: '乱离中宫',
  zhuofang_shanci: '斫方善辞',
  youlan_luoshen: '幽兰洛神',
  yizhi: '遗志',
  mingdian_buxiu: '酩酊不休',
  zhonglang_jincui: '中郎尽瘁',
  qige_piaoxiang: '绮阁飘香',
  // 缺口 G 简单层第 1 批（2026-10-24）
  yuanjun_zhice: '援军之策',
  shenyou_feihuang: '身佑废皇',
  zhanzhan_qianqi: '斩将搴旗',
  wangzu_bufu: '望族不息',
  qishi_boshou: '奇士薄寿',
  guling_shajiang: '固陵杀将',
  // 缺口 G 简单层第 2 批（2026-10-24）
  huazhong_xiu: '花中秀',
  longxiang_hubu: '龙骧虎步',
  panqiang_jixi: '叛羌急袭',
  yijian_lanjiang: '疫箭拦江',
  yueyan_manping: '月偃蛮平',
  yonger_wusuan: '勇而无算',
  zhengqiong_jiuji: '赈穷救急',
};

/** 机制字典里的合法码（用于过滤） */
const dictCodes = new Set(
  [...src.matchAll(/code:\s*(\d+)/g)].map((m) => Number(m[1])),
);

for (const [id, name] of Object.entries(NEW)) {
  const x = byName.get(name);
  if (!x) { console.log('  ' + id + ' 官方 effect map 无此战法，跳过'); continue; }
  const codes = [];
  for (let c of String(x.effect || '').split(';')) {
    c = c.trim();
    if (!c) continue;
    // 长码归一：`100000513` → `513`（与既有实现一致 ——
    // 九锡黄龙官方 effect 是 `101;100000513`，机制表里挂的是 `513: 1`）。
    // 判据：去掉 `1000000` 前缀后若命中字典里的码，就用短码。
    let n = Number(c);
    if (!Number.isFinite(n)) continue;
    if (!dictCodes.has(n)) {
      for (const pfx of ['1000000', '5000000', '100000', '500000']) {
        if (c.startsWith(pfx)) {
          const short = Number(c.slice(pfx.length));
          if (dictCodes.has(short)) { n = short; break; }
        }
      }
    }
    if (!dictCodes.has(n)) { console.log('  ' + id + ' 跳过字典外码 ' + c); continue; }
    codes.push(n);
  }
  const uniq = [...new Set(codes)].sort((a, b) => a - b);
  const entry = uniq.map((c) => c + ': 1').join(', ');

  // 已存在 → 跳过（脚本可重复运行）
  if (new RegExp('^  ' + id + ': \\{', 'm').test(src)) {
    console.log('    → 已存在，跳过');
    continue;
  }
  console.log('  ' + id + ' (' + name + ') ← ' + x.effect + '  →  {' + entry + ' }');

  // 插到按拼音排序的合适位置
  const lines = src.split('\n');
  const keyRe = new RegExp('^  ([a-z_0-9]+): \\{');
  let insertAt = -1;
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(keyRe);
    if (!m) continue;
    if (m[1] > id) { insertAt = i; break; }
    insertAt = i + 1;
  }
  lines.splice(insertAt, 0, '  ' + id + ': { ' + entry + ' },');
  fs.writeFileSync(MECH, lines.join('\n'), 'utf8');
  console.log('    → 已插入第 ' + (insertAt + 1) + ' 行');
  // 重新读（文件已变）
  var cur = fs.readFileSync(MECH, 'utf8').split(String.fromCharCode(13)).join('');
  src = cur;
}
console.log('完成。');
