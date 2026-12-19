/**
 * 修三个新战法测试文件的 TS 类型收窄问题。
 *
 * 问题：`SKILL_REGISTRY[id]` 的类型是联合类型 `Skill`，直接访问
 * `s.phase` / `s.output` / `o.status` 会报 TS2339。
 *
 * 修法：给每个战法加一个**具体类型**的断言常量（`as Extract<Skill, {type:'command'}>` 等），
 * 输出段用 `as Extract<SkillOutput, {kind:'inflict_status'}>` 收窄。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

// ── 1. lowstar_main_skills_batch1.test.ts ─────────────────────
{
  const p = path.join(root, 'tests/lowstar_main_skills_batch1.test.ts');
  let s = fs.readFileSync(p, 'utf8');

  s = s.replace(
    "import { SKILL_REGISTRY } from '../src/data/skills';",
    "import { SKILL_REGISTRY } from '../src/data/skills';\n"
    + "import type { Skill, SkillOutput } from '../src/engine/types';\n"
    + "\n"
    + "/** 指挥类战法（收窄联合类型，便于访问 phase / targetMode 等字段） */\n"
    + "type Cmd = Extract<Skill, { type: 'command' }>;\n"
    + "/** 施加状态段（status 可能是数组，这里统一取单个） */\n"
    + "type StatusOut = Extract<SkillOutput, { kind: 'inflict_status' }>;",
  );

  s = s.replace(
    "    const s = SKILL_REGISTRY.beijiang_baima;",
    "    const s = SKILL_REGISTRY.beijiang_baima as Cmd;",
  );
  s = s.replace(
    "    const s = SKILL_REGISTRY.luoli_zhonggong;",
    "    const s = SKILL_REGISTRY.luoli_zhonggong as Cmd;",
  );
  s = s.replace(
    "    const s = SKILL_REGISTRY.zhuofang_shanci;",
    "    const s = SKILL_REGISTRY.zhuofang_shanci as Cmd;",
  );

  // inflict_status 段的 status 收窄（status 可能是 CreateStatus | CreateStatus[]）
  s = s.replace(
    /const atk = s\.output\.find\(\s*\(o\) => o\.kind === 'inflict_status' && o\.status\?\.type === 'attack_buff',\s*\);/,
    "const atk = s.output.find(\n"
    + "        (o): o is StatusOut => o.kind === 'inflict_status'\n"
    + "          && !Array.isArray(o.status) && o.status.type === 'attack_buff',\n"
    + "      );",
  );
  s = s.replace(
    /const spd = s\.output\.find\(\s*\(o\) => o\.kind === 'inflict_status' && o\.status\?\.type === 'speed_buff',\s*\);/,
    "const spd = s.output.find(\n"
    + "        (o): o is StatusOut => o.kind === 'inflict_status'\n"
    + "          && !Array.isArray(o.status) && o.status.type === 'speed_buff',\n"
    + "      );",
  );
  s = s.replace(
    /const heal = s\.output\.find\(\(o\) => o\.kind === 'heal'\);/,
    "const heal = s.output.find((o): o is Extract<SkillOutput, { kind: 'heal' }> => o.kind === 'heal');",
  );

  fs.writeFileSync(p, s, 'utf8');
  console.log('✓ lowstar_main_skills_batch1.test.ts');
}

// ── 2. main_skill_youlan_luoshen.test.ts ──────────────────────
{
  const p = path.join(root, 'tests/main_skill_youlan_luoshen.test.ts');
  let s = fs.readFileSync(p, 'utf8');
  s = s.replace(
    "import { SKILL_REGISTRY } from '../src/data/skills';",
    "import { SKILL_REGISTRY } from '../src/data/skills';\n"
    + "import type { Skill, SkillOutput } from '../src/engine/types';\n"
    + "\n"
    + "type Active = Extract<Skill, { type: 'active' }>;\n"
    + "type HealOut = Extract<SkillOutput, { kind: 'heal' }>;",
  );
  s = s.replace(
    "  const s = SKILL_REGISTRY.youlan_luoshen;",
    "  const s = SKILL_REGISTRY.youlan_luoshen as Active;",
  );
  s = s.replace(
    "    const heal = s.output.find((o) => o.kind === 'heal');",
    "    const heal = s.output.find((o): o is HealOut => o.kind === 'heal');",
  );
  fs.writeFileSync(p, s, 'utf8');
  console.log('✓ main_skill_youlan_luoshen.test.ts');
}

// ── 3. main_skill_yizhi.test.ts ──────────────────────────────
{
  const p = path.join(root, 'tests/main_skill_yizhi.test.ts');
  let s = fs.readFileSync(p, 'utf8');
  s = s.replace(
    "import { SKILL_REGISTRY } from '../src/data/skills';",
    "import { SKILL_REGISTRY } from '../src/data/skills';\n"
    + "import type { Skill, SkillOutput } from '../src/engine/types';\n"
    + "\n"
    + "type Passive = Extract<Skill, { type: 'passive' }>;\n"
    + "type StatusOut = Extract<SkillOutput, { kind: 'inflict_status' }>;",
  );
  s = s.replace(
    "  const s = SKILL_REGISTRY.yizhi;",
    "  const s = SKILL_REGISTRY.yizhi as Passive;",
  );
  s = s.replace(
    "    const heal = rs?.output.find((o) => o.kind === 'heal');",
    "    const heal = rs?.output.find(\n"
    + "      (o): o is Extract<SkillOutput, { kind: 'heal' }> => o.kind === 'heal',\n"
    + "    );",
  );
  s = s.replace(
    /const counter = s\.output\.find\(\s*\(o\) => o\.kind === 'inflict_status' && o\.status\?\.type === 'counter',\s*\);/,
    "const counter = s.output.find(\n"
    + "      (o): o is StatusOut => o.kind === 'inflict_status'\n"
    + "        && !Array.isArray(o.status) && o.status.type === 'counter',\n"
    + "    );",
  );
  s = s.replace(
    /const noRec = s\.output\.find\(\s*\(o\) => o\.kind === 'inflict_status' && o\.status\?\.type === 'no_recover',\s*\);/,
    "const noRec = s.output.find(\n"
    + "      (o): o is StatusOut => o.kind === 'inflict_status'\n"
    + "        && !Array.isArray(o.status) && o.status.type === 'no_recover',\n"
    + "    );",
  );
  fs.writeFileSync(p, s, 'utf8');
  console.log('✓ main_skill_yizhi.test.ts');
}
