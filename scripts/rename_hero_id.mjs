/**
 * 单个武将 id 改名（配套 aliases 回填）
 * ---------------------------------------------------------------------------
 * 场景：`h840` → `h840`（官方 100840 许褚）。改 id 必须全库同步，否则
 *       champions 表/二级兵种表/配方/语料各自指向不同卡。
 *
 * 用法：node scripts/rename_hero_id.mjs h840 h840 [--apply]
 */
import { readFileSync, writeFileSync, readdirSync, statSync, renameSync, existsSync } from 'node:fs';
import { join, relative, extname } from 'node:path';

const [OLD, NEW] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const APPLY = process.argv.includes('--apply');
if (!OLD || !NEW) {
  console.error('用法：node scripts/rename_hero_id.mjs OLD NEW [--apply]');
  process.exit(1);
}

const LIB = JSON.parse(readFileSync('web/data/heroes.json', 'utf8'));
if (!LIB.some((c) => String(c.id) === OLD)) {
  console.error(`卡库里没有 ${OLD}`);
  process.exit(1);
}
if (LIB.some((c) => String(c.id) === NEW)) {
  console.error(`目标 id ${NEW} 已被占用`);
  process.exit(1);
}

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

const re = new RegExp(`(?<![A-Za-z0-9_])${OLD}(?![A-Za-z0-9_])`, 'g');
const reQuoted = new RegExp(`(["'\`])${OLD}\\1`, 'g');
let filesHit = 0;
let total = 0;
for (const f of files) {
  let src;
  try {
    src = readFileSync(f, 'utf8');
  } catch {
    continue;
  }
  const lines = src.split('\n');
  let n = 0;
  const out = lines.map((ln) => {
    // 头像路径不动（磁盘文件名保持原样）
    if (f === 'web/data/portraits.json' && /portrait|avatar/.test(ln)) return ln;
    const c1 = (ln.match(re) ?? []).length;
    if (!c1) return ln;
    n += c1;
    return ln.replace(re, NEW);
  });
  if (n) {
    filesHit++;
    total += n;
    console.log(` ${f} (${n})`);
    if (APPLY) writeFileSync(f, out.join('\n'));
  }
}
console.log(`\n命中 ${filesHit} 个文件 / ${total} 处`);

if (APPLY) {
  // 头像文件改名（保持 assets 可解析）
  for (const suffix of ['.jpg', '_s.jpg']) {
    const from = join('public/portraits', OLD + suffix);
    const to = join('public/portraits', NEW + suffix);
    if (existsSync(from) && !existsSync(to)) {
      renameSync(from, to);
      console.log(`头像改名：${OLD}${suffix} → ${NEW}${suffix}`);
    }
  }
  // heroes.json：id 已由上面替换；补 aliases
  const lib = JSON.parse(readFileSync('web/data/heroes.json', 'utf8'));
  const c = lib.find((x) => String(x.id) === NEW);
  if (c) {
    c.aliases = [OLD];
    writeFileSync('web/data/heroes.json', JSON.stringify(lib, null, 1));
    console.log(`heroes.json：${NEW} 已补 aliases=[${OLD}]`);
  }
  // portraits.json 的图片路径按新文件名改写（键已换）
  const pj = JSON.parse(readFileSync('web/data/portraits.json', 'utf8'));
  let pn = 0;
  for (const v of Object.values(pj)) {
    for (const k of ['portrait', 'avatar']) {
      if (typeof v[k] === 'string' && v[k].includes(`/${OLD}`)) {
        v[k] = v[k].replace(`/${OLD}`, `/${NEW}`);
        pn++;
      }
    }
  }
  if (pn) {
    writeFileSync('web/data/portraits.json', JSON.stringify(pj, null, 1));
    console.log(`portraits.json：改写图片路径 ${pn} 处`);
  }
  console.log('\n✅ 已写盘');
} else {
  console.log('\n[dry] 未写盘（加 --apply 生效）');
}
