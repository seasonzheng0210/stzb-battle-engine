/**
 * 候选表 → lineups.ts 条目（生成草稿 + 追加进源文件）
 * ---------------------------------------------------------------------------
 * 用户规则（2026-10-27）：**「如果战法不一样，那队伍就不需要去重」**。
 * 去重只对「三将 + 战法 id 全部相同」生效 —— 同一批武将的不同战法配置
 * 是不同变种，全部保留。
 *
 * 转换规则：
 *   · 站位：抽取顺序（前锋→中军→大营 或 主将→副将）→ lineups 的**大营→中军→前锋**
 *   · 战法：每格先去掉**自带主战法**（mainSkillName），剩下的取前 2 个当学习战法
 *   · heroIds：同名多版本全部列上（与现有 h10/h479 风格一致）
 *   · id：`guide_<序号>`；name 优先从标题里找体系词（流氓/法刀/肉步…）
 *
 * 跑法：node scripts/guides/convert.mjs            # 只生成草稿
 *       node scripts/guides/convert.mjs --apply    # 同时追加进 lineups.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { OFFICIAL_LINEUPS, type OfficialLineup } from '../advisor/lineups';

/**
 * 本地类型（脚本原来全是隐式 any —— `scripts/` 以前不在 tsconfig 的 include 里，
 * 2026-10-29 才纳入类型检查，这里把用到的形状补齐）。
 */
interface HeroRec {
  id: string;
  name: string;
  rarity?: string;
  mainSkillName?: string;
}

/** 攻略候选表里的一条（共现记录） */
interface BestRecord {
  heroes: string[];
  positions?: (string | null)[];
  skills?: string[][];
  title?: string;
  lines?: string[];
  grade?: string;
}

interface Row {
  name: string;
  position: string;
  skills: string[];
}

interface LineupSlotDraft {
  name: string;
  heroIds: string[];
  skills: string[][];
}

interface LineupEntry {
  id: string;
  name: string;
  system: string;
  source: string;
  slots: LineupSlotDraft[];
  notes: string[];
  _heroKey: string;
  _skillKey: string;
  _title: string;
  _grade: string;
  _dupAgainstExisting?: boolean;
}

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const DIR = path.join(ROOT, 'web/data/guides');
const APPLY = process.argv.includes('--apply');

const shortlist = JSON.parse(fs.readFileSync(path.join(DIR, 'lineup_shortlist.json'), 'utf8'));

const heroes = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/data/heroes.json'), 'utf8'));
const heroList = Array.isArray(heroes) ? heroes : (heroes.heroes ?? []);
const HERO_BY_NAME = new Map<string, HeroRec>(heroList.map((h: HeroRec) => [h.name, h]));
const HERO_NAMES_5 = new Map(); // name → [5星 id...]
for (const h of heroList) {
  if (String(h.rarity ?? '').startsWith('5')) {
    const arr = HERO_NAMES_5.get(h.name) ?? [];
    arr.push(h.id);
    HERO_NAMES_5.set(h.name, arr);
  }
}

// skills.ts：`id: 'xxx', name: 'yyy'`（id 在前）→ name → id
const skillsSrc = fs.readFileSync(path.join(ROOT, 'src/data/skills.ts'), 'utf8');
const SKILL_ID_BY_NAME = new Map();
for (const m of skillsSrc.matchAll(/id:\s*'([^']+)',\s*\n\s*name:\s*'([^']+)'/g)) {
  SKILL_ID_BY_NAME.set(m[2], m[1]);
}

const SYSTEM_WORDS = ['流氓', '法刀', '菜刀', '肉步', '蜀步', '魏智', '蜀骑', '吴弓', '开荒', '黑科技', '神赏', '垒实', '形兵', '大张张', '撸铁', '瓒刀', '斩龙刀', '网红队', '爷爷队', '钢板'];

function guessSystem(title: string, lines: string[]): string {
  const text = `${title} ${lines.join(' ')}`;
  for (const w of SYSTEM_WORDS) if (text.includes(w)) return w;
  return '';
}

/** 主将/副将 → 大营/中军（攻略里两种叫法都有） */
const posRank = (p: string): number => (p === '大营' || p === '主将' ? 0 : p === '中军' || p === '副将' ? 1 : 2);

const draft: LineupEntry[] = [];
const skipped: Array<{ heroes: string[]; reason: string }> = [];

for (const t of shortlist.teams) {
  const b = t.best;
  if (!b || !b.heroes || b.heroes.length !== 3) {
    skipped.push({ heroes: t.heroes, reason: 'best 缺失或不足三将' });
    continue;
  }
  // 组装 slot：hero[i] + positions[i] + skills[i] 严格同下标
  const rows = b.heroes.map((name: string, i: number) => ({
    name,
    position: b.positions?.[i] ?? '',
    skills: b.skills?.[i] ?? [],
  }));
  // ★ 无任何战法的共现记录不转：lineups 的价值就在战法配置，
  //   空着入库只会让 L2 乱补（2026-10-27 实测第一版全成 `— | —`）
  if (!rows.some((r: Row) => r.skills.length)) {
    skipped.push({ heroes: b.heroes, reason: '共现记录无战法' });
    continue;
  }
  // 排成 大营→中军→前锋（无站位的按原顺序垫底排后）
  rows.sort((x: Row, y: Row) => posRank(x.position) - posRank(y.position));

  const slots = [];
  let valid = true;
  for (const row of rows) {
    const hero = HERO_BY_NAME.get(row.name);
    if (!hero) {
      valid = false;
      break;
    }
    const ids = HERO_NAMES_5.get(row.name) ?? [];
    if (!ids.length) {
      valid = false;
      break;
    }
    // 去掉**所有同名版本**的自带主战法（吕布三个版本主战法各不相同：
    // 天下无双/金吾飞将/辕门射戟，只排一个是漏），再取前 2 个当学习战法
    const mainNames = new Set(
      (HERO_NAMES_5.get(row.name) ?? [])
        .map((id: string) => heroList.find((h: HeroRec) => h.id === id)?.mainSkillName)
        .filter(Boolean),
    );
    const learned = row.skills.filter((s: string) => !mainNames.has(s)).slice(0, 2);
    const skillIds = learned.map((s: string) => SKILL_ID_BY_NAME.get(s)).filter(Boolean);
    slots.push({
      name: row.name,
      heroIds: ids,
      skills: [skillIds.slice(0, 1), skillIds.slice(1, 2)],
    });
  }
  if (!valid) {
    skipped.push({ heroes: b.heroes, reason: '库内查不到将或无 5 星版本' });
    continue;
  }

  const system = guessSystem(b.title ?? '', b.lines ?? []);
  draft.push({
    id: '',
    name: '',
    system: system || '攻略抽取',
    source: `${b.title ?? ''}（${t.docs} 篇提及）`,
    slots,
    notes: [ ...(b.lines ?? []).slice(0, 2), `出现 ${t.count} 次 / ${t.docs} 篇` ],
    _heroKey: slots.map((s) => [...s.heroIds].sort().join()).join('|'),
    _skillKey: slots.map((s) => s.skills.flat().sort().join()).join('|'),
    _title: b.title ?? '',
    _grade: b.grade,
  });
}

// ── 与现有队伍去重（含上一批 guide_*）：三将名 + 战法 id 全同才跳过 ──
const lineupKey = (l: OfficialLineup): string =>
  l.slots.map((s) => `${s.name}=${[...s.skills.flat()].sort().join('+')}`).sort().join('|');
const existingKeys = new Set(OFFICIAL_LINEUPS.map(lineupKey));
const lineupsSrc = fs.readFileSync(path.join(ROOT, 'scripts/advisor/lineups.ts'), 'utf8');

const final: LineupEntry[] = [];
for (const d of draft) {
  const k = lineupKey({ slots: d.slots } as unknown as OfficialLineup);
  if (existingKeys.has(k)) {
    skipped.push({ heroes: d.slots.map((s) => s.name), reason: '三将+战法与现有队伍完全一致' });
    continue;
  }
  existingKeys.add(k);
  final.push(d);
}

// 给草稿编号 + 命名
const maxGuide = Math.max(0, ...OFFICIAL_LINEUPS.filter((l) => l.id.startsWith('guide_')).map((l) => Number(l.id.slice(6))));
const finalNamed = final.map((d, i) => {
  const core = d.slots[0]?.name ?? ''; // 大营将
  const sys = d.system !== '攻略抽取' ? d.system : '';
  return {
    ...d,
    id: `guide_${String(maxGuide + i + 1).padStart(3, '0')}`,
    name: `${core}${sys ? `·${sys}` : '队'}`,
  };
});

const out = {
  generatedAt: new Date().toISOString(),
  rule: '战法不同不去重（三将+战法id 全同才算重复）',
  total: finalNamed.length,
  skipped,
  entries: finalNamed.map(({ _heroKey, _skillKey, _dupAgainstExisting, _title, _grade, ...rest }) => ({
    ...rest,
    fromTitle: _title,
    grade: _grade,
  })),
};
fs.writeFileSync(path.join(DIR, 'lineups_draft.json'), JSON.stringify(out, null, 1), 'utf8');

console.log(`草稿 ${finalNamed.length} 条（跳过 ${skipped.length} 条）`);
for (const d of finalNamed.slice(0, 8)) {
  console.log(`  ${d.id} ${d.name} [${d.system}]`);
  for (const s of d.slots) console.log(`     ${s.name}(${s.heroIds.join('/')}) → ${s.skills.map((x) => x.join('/') || '—').join(' | ')}`);
}

if (APPLY) {
  // 在 OFFICIAL_LINEUPS 数组的结尾 `];` 前插入
  const anchor = 'const OFFICIAL_LINEUPS';
  const start = lineupsSrc.indexOf(anchor);
  const end = lineupsSrc.indexOf('\n];', start);
  if (start < 0 || end < 0) throw new Error('找不到 OFFICIAL_LINEUPS 数组边界');
  const block = finalNamed
    .map((d: LineupEntry) => {
      const slots = d.slots
        .map((s: LineupSlotDraft) => `      { name: '${s.name}', heroIds: [${s.heroIds.map((x: string) => `'${x}'`).join(', ')}], skills: [${s.skills.map((x: string[]) => `[${x.map((y: string) => `'${y}'`).join(', ')}]`).join(', ')}] },`)
        .join('\n');
      const notes = d.notes.map((n: string) => `'${String(n).replace(/'/g, '’')}'`).join(', ');
      return `  {\n    id: '${d.id}',\n    name: '${d.name.replace(/'/g, '’')}',\n    system: '${d.system}',\n    source: '${String(d.source).replace(/'/g, '’')}',\n    slots: [\n${slots}\n    ],\n    notes: [${notes}],\n  },`;
    })
    .join('\n');
  const banner = `\n  // ── 以下 ${finalNamed.length} 支来自攻略语料自动抽取（2026-10-27，scripts/guides/convert.mjs --apply）──\n  // 规则：全五星 / 三将齐 / 出现≥2 次或 A 级 / 战法不同不去重；每条可在 web/data/guides/lineups_draft.json 找到证据\n`;
  const next = lineupsSrc.slice(0, end) + banner + block + lineupsSrc.slice(end);
  fs.writeFileSync(path.join(ROOT, 'scripts/advisor/lineups.ts'), next, 'utf8');
  console.log(`\n已追加 ${finalNamed.length} 支进 lineups.ts`);
} else {
  console.log('\n（dry-run：加 --apply 才会写进 lineups.ts）');
}
