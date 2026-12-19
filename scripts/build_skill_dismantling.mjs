/**
 * 生成 `web/data/skill_dismantling.json` —— 战法 id → 是否可拆解传承。
 *
 * 权威源：`scripts/skill_extra.json`（网易战法库）的 `dismantling` 字段。
 *   - `dismantling` 非空（列出可拆解的武将）→ **通用战法**（任何武将都能学）
 *   - `dismantling` 为空 → **武将专属主战法**（不可作为装配战法出现在背包）
 *
 * 为什么换掉原来的「数据推导」判据（见 docs/数据待查清单-2026-10-24.md §三）：
 *   原判据是「一个战法被 ≥2 个不同武将持有 → 不是专属主战法」。
 *   短板：**当库里只有一张卡持有某通用战法时判不出来**，
 *   只能靠手工名单兜底（狼烟/谨言/八纲 就是这么来的）。
 *   实测漏掉 175 条通用战法（其中 145 条「库里没人挂」，数据推导完全无能为力），
 *   导致这些战法被误判成专属主战法 → **从战法背包消失**，
 *   且放不进可学槽（`web/advisor/gate.ts` 会误报 `main_skill_in_slot`）。
 *
 * 映射链：SKILL_REGISTRY.id → 中文名 → `dismantling` 文案。
 *   官方库查不到的（如 `bagang` 八纲）不出现在本表 → 由 `web/heroes.ts`
 *   的手工名单兜底。
 *
 * 跑法：node scripts/build_skill_dismantling.mjs
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

/** 网易战法库（含 dismantling / studyDesc 字段） */
const extra = JSON.parse(readFileSync(join(root, 'scripts/skill_extra.json'), 'utf8'));
/** 中文名 → dismantling 文案 */
const byName = new Map();
for (const x of extra) {
  if (!x.name) continue;
  byName.set(x.name, String(x.dismantling ?? '').trim());
}

/** SKILL_REGISTRY：id → 中文名。
 *  ⚠️ 必须**只取 SKILL_REGISTRY 块内的条目** —— skills.ts 里还有别的对象
 *  （如兵种战法表 `bj_5500xx`），用宽松正则会把它们也抓进来，
 *  导致表里出现注册表里不存在的 id。
 */
const src = readFileSync(join(root, 'src/data/skills.ts'), 'utf8')
  .split(String.fromCharCode(13)).join('');   // Windows CRLF 会让 \n 正则失效
const idToName = new Map();
{
  const m = src.match(/export const SKILL_REGISTRY[^=]*=\s*\{/);
  if (!m) {
    console.error('! 找不到 SKILL_REGISTRY 定义');
    process.exit(1);
  }
  const start = m.index + m[0].length;
  const end = src.indexOf('\n};', start);
  const body = src.slice(start, end > 0 ? end : undefined);
  const re = /^\s{2}([A-Za-z_0-9]+):\s*\{\n([\s\S]*?)\n {2}\},/gm;
  let mm;
  while ((mm = re.exec(body)) !== null) {
    const nm = mm[2].match(/name:\s*'([^']+)'/);
    if (nm) idToName.set(mm[1], nm[1]);
  }
}

/** 百家战法（`src/data/baijia.ts` 从 `scripts/baijia_skill_extra.json` 导入）
 *  ⚠️ 这 21 条**不在 skills.ts 字面量里**，是运行时合进 SKILL_REGISTRY 的。
 *  必须一起处理，否则表会漏掉它们（测试守卫「总覆盖全部 SKILL_REGISTRY」会红）。
 *  它们同名（都是「奉持八戒」）不同 id，按 id 逐条映射。
 */
{
  const bjPath = join(root, 'scripts/baijia_skill_extra.json');
  if (existsSync(bjPath)) {
    const bj = JSON.parse(readFileSync(bjPath, 'utf8'));
    for (const [id, e] of Object.entries(bj)) {
      if (e && e.name) idToName.set(id, e.name);
    }
  }
}

const out = { generic: [], exclusive: [], unmapped: [] };
for (const [id, name] of idToName) {
  const d = byName.get(name);
  if (d === undefined) {
    // 官方战法库查不到这个战法 → 无法判定，交给手工名单兜底
    out.unmapped.push(id);
  } else if (d) {
    out.generic.push(id);
  } else {
    out.exclusive.push(id);
  }
}
out.generic.sort();
out.exclusive.sort();
out.unmapped.sort();

const payload = {
  _note: '由 scripts/build_skill_dismantling.mjs 生成，勿手改。'
    + '源：scripts/skill_extra.json 的 dismantling 字段（网易战法库）。'
    + 'generic=可拆解传承（通用可学习）；exclusive=专属主战法；unmapped=官方库查不到（需手工兜底）。',
  _source: 'scripts/skill_extra.json#dismantling',
  generic: out.generic,
  exclusive: out.exclusive,
  unmapped: out.unmapped,
};

writeFileSync(
  join(root, 'web/data/skill_dismantling.json'),
  JSON.stringify(payload, null, 1) + '\n',
  'utf8',
);

console.log('通用（可拆解）: %d', out.generic.length);
console.log('专属主战法:     %d', out.exclusive.length);
console.log('官方库查不到:   %d  %s', out.unmapped.length,
  out.unmapped.length ? '(' + out.unmapped.join(', ') + ')' : '');
console.log('→ web/data/skill_dismantling.json');
