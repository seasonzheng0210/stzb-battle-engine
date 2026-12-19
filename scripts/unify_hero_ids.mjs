/**
 * 库 id 统一替换器（语义 id / 错 id → 官方统一 id）
 * ---------------------------------------------------------------------------
 * 映射来自 web/data/hero_versions.json 的 aliasToUnifiedId + byLibId 反查出的错 id。
 * 只替换「引号内的整 token」（"old" / 'old'），避免误伤变量名/注释里的裸词。
 *
 * 用法：node scripts/unify_hero_ids.mjs [--apply]
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, extname } from 'node:path';

const APPLY = process.argv.includes('--apply');
const v = JSON.parse(readFileSync('web/data/hero_versions.json', 'utf8'));
const LIB = JSON.parse(readFileSync('web/data/heroes.json', 'utf8'));
const libIds = new Set(LIB.map((c) => String(c.id)));

// old → new
const pairs = [];
for (const [oldId, newId] of Object.entries(v.aliasToUnifiedId ?? {})) pairs.push([oldId, newId]);
// 错 id：机械映射 ≠ 属性反查（如 h804 → h804）
for (const m of v.mapping ?? []) {
  if (!m.officialHeroId) continue;
  if (m.conflicts?.some((x) => String(x).startsWith('id 错'))) {
    const s = String(m.officialHeroId);
    const newId = s.startsWith('100') ? 'h' + String(Number(s.slice(3))) : 'h' + s;
    pairs.push([m.libId, newId]);
  }
}
pairs.sort((a, b) => b[0].length - a[0].length); // 长 token 优先

console.log('== 替换映射 ==');
for (const [o, n] of pairs) {
  const clash = libIds.has(n) && n !== o;
  console.log(` ${o} → ${n}${clash ? '  ⚠ 目标 id 已被占用！' : ''}${libIds.has(o) ? '' : '  （库中无此 id）'}`);
}
if (pairs.some(([o, n]) => libIds.has(n) && n !== o)) {
  console.log('\n❌ 存在目标 id 冲突，中止');
  process.exit(1);
}

// 收集候选文件（纯 Node 遍历，跳过依赖/产物/备份）
const exts = new Set(['.ts', '.mts', '.mjs', '.js', '.json', '.py', '.md', '.html', '.css']);
const excludes = ['node_modules', '.git', 'dist', '_out_cbg', '_out_agent', '.bak', 'package-lock', 'coverage', '_archive'];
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

const report = [];
let total = 0;
for (const f of files) {
  let src;
  try {
    src = readFileSync(f, 'utf8');
  } catch {
    continue;
  }
  let out = src;
  const hits = {};
  for (const [o, n] of pairs) {
    const re = new RegExp(`(["'])${o.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\1`, 'g');
    const cnt = (out.match(re) ?? []).length;
    if (cnt) {
      hits[o] = cnt;
      out = out.replace(re, `$1${n}$1`);
    }
  }
  const n = Object.values(hits).reduce((a, b) => a + b, 0);
  if (n) {
    report.push({ file: f, n, hits });
    total += n;
    // md 是历史记录/文档，不自动改（另行人工刷新）
    if (APPLY && !f.endsWith('.md')) writeFileSync(f, out);
  }
}

console.log(`\n== 命中 ${report.length} 个文件 / ${total} 处 ==`);
const byPair = {};
for (const r of report) for (const [k, c] of Object.entries(r.hits)) byPair[k] = (byPair[k] ?? 0) + c;
console.log('按旧 id 统计:', JSON.stringify(byPair));
console.log('\n前 25 个文件:');
for (const r of report.slice(0, 25)) console.log(` ${r.file} (${r.n}) ${JSON.stringify(r.hits)}`);
if (report.length > 25) console.log(` …另有 ${report.length - 25} 个文件`);

// 未加引号的裸 token 残留（需人工确认）
console.log('\n== 裸 token 残留检查（未加引号，可能不该改）==');
const bareRe = new Map(pairs.map(([o]) => [o, new RegExp(`(^|[^"'A-Za-z0-9_])${o.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^"'A-Za-z0-9_]|$)`)]));
for (const f of files) {
  let src;
  try {
    src = readFileSync(f, 'utf8');
  } catch {
    continue;
  }
  const lines = src.split('\n');
  lines.forEach((ln, i) => {
    for (const [o, re] of bareRe) {
      if (re.test(ln)) console.log(` ${o} | ${f}:${i + 1} | ${ln.trim().slice(0, 140)}`);
    }
  });
}

if (APPLY) {
  // 改名后把旧 id 写回 aliases，保证旧数据/外部引用仍可解析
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
  console.log(`\n✅ 已写盘；heroes.json 补 aliases ${n} 张`);
} else {
  console.log('\n[dry] 未写盘（加 --apply 生效）');
}
