/**
 * id 统一第二遍：处理「引号内非独立 token」与「未加引号的对象键」
 * ---------------------------------------------------------------------------
 * 第一遍只替换独立引号 token（"old" / 'old'），漏了三类：
 *   ① 拼接字符串里的 id：recipes.json 的 lineupKey "h703+h102012+h806"
 *   ② 未加引号的对象键：web/heroes.ts 的 DEFAULT_POINT_STAT { h90: 'attack' }
 *   ③ 路径里的 id：/portraits/taishici.jpg（**不改**，文件确实叫这个名）
 * 本遍用「非标识符边界」正则替换 ①②；.md 不动；heroes.json 的 aliases 事后回填。
 *
 * 用法：node scripts/unify_hero_ids_pass2.mjs [--apply]
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, extname } from 'node:path';

const APPLY = process.argv.includes('--apply');
// ⚠ 不能从 hero_versions.json 取映射：第一遍已把它的键也替换了（新→新）。
// 真实映射来自 heroes.json 的 aliases（第一遍结束后回填的旧 id）。
const LIB = JSON.parse(readFileSync('web/data/heroes.json', 'utf8'));
const pairs = [];
for (const c of LIB) {
  for (const a of c.aliases ?? []) {
    if (String(a) !== String(c.id)) pairs.push([String(a), String(c.id)]);
  }
}
pairs.sort((a, b) => b[0].length - a[0].length);
console.log('映射:', pairs.map(([o, n]) => `${o}→${n}`).join('  '));

const exts = new Set(['.ts', '.mts', '.mjs', '.js', '.json', '.py', '.html', '.css']);
const excludes = ['node_modules', '.git', 'dist', '_out_cbg', '_out_agent', '.bak', 'package-lock', '_archive', '.workbuddy'];
const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    if (excludes.some((x) => name.includes(x))) continue;
    const full = join(dir, name);
    let st;
    try {
      st = statSync(full);
    } catch {
      continue;
    }
    if (st.isDirectory()) walk(full);
    else if (exts.has(extname(name))) files.push(relative('.', full).replace(/\\/g, '/'));
  }
};
walk('.');

const SKIP_PATH_ID = /\/portraits\//; // 头像文件名保持原样（磁盘上就叫这个名）
const report = [];
let total = 0;
for (const f of files) {
  let src;
  try {
    src = readFileSync(f, 'utf8');
  } catch {
    continue;
  }
  const lines = src.split('\n');
  let changed = 0;
  const hits = {};
  const out = lines.map((ln) => {
    if (SKIP_PATH_ID.test(ln) && /portrait|avatar/.test(ln)) return ln; // 路径行不动
    let cur = ln;
    for (const [o, n] of pairs) {
      const re = new RegExp(`(?<![A-Za-z0-9_])${o.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9_])`, 'g');
      const cnt = (cur.match(re) ?? []).length;
      if (cnt) {
        hits[o] = (hits[o] ?? 0) + cnt;
        changed += cnt;
        cur = cur.replace(re, n);
      }
    }
    return cur;
  });
  if (changed) {
    report.push({ file: f, n: changed, hits });
    total += changed;
    if (APPLY) writeFileSync(f, out.join('\n'));
  }
}

console.log(`\n== 第二遍命中 ${report.length} 个文件 / ${total} 处 ==`);
for (const r of report) console.log(` ${r.file} (${r.n}) ${JSON.stringify(r.hits)}`);

if (APPLY) {
  // 回填 heroes.json aliases（第二遍会把 aliases 里的旧 id 也替换掉）
  const lib = JSON.parse(readFileSync('web/data/heroes.json', 'utf8'));
  const oldByNew = Object.fromEntries(pairs.map(([o, n]) => [n, o]));
  let n = 0;
  for (const c of lib) {
    const old = oldByNew[String(c.id)];
    if (old) {
      c.aliases = [old];
      n++;
    }
  }
  writeFileSync('web/data/heroes.json', JSON.stringify(lib, null, 1));
  console.log(`\n✅ 已写盘；heroes.json aliases 回填 ${n} 张`);
} else {
  console.log('\n[dry] 未写盘（加 --apply 生效）');
}
