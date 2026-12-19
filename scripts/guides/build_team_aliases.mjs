/**
 * 队伍别名提取（从攻略原文找，不编）
 * ---------------------------------------------------------------------------
 * 用户 2026-12-03：「不再以体系命名，而是队伍别名。队伍别名从攻略里找，没有就空出来。」
 *
 * 两级证据：
 *  1. 《萌新入门·率土队伍名号注解》专篇：正文逐条写「别名：A+B+C / 代表队伍：A+B+C」
 *  2. 全语料保守模式：`别名：A+B+C`（同一行，≥2 将可解析，别名 2~8 字、非武将/战法/体系词）
 *
 * 输出：web/data/guides/team_aliases.json
 *   { aliases: [{ alias, heroes: [..], sources: [{title,url,date}] }] }
 *
 * 只抄原文组合；别名与三将的对应关系不做任何推断（同队多别名都保留）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DIR = path.join(ROOT, 'web/data/guides');

const heroes = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/data/heroes.json'), 'utf8'));
const heroList = Array.isArray(heroes) ? heroes : heroes.heroes;
const HERO_NAMES = [...new Set(heroList.map((h) => h.name))].sort((a, b) => b.length - a.length);
const HERO_SET = new Set(HERO_NAMES);

const sk = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/data/skill_desc.json'), 'utf8'));
const skillNames = new Set((Array.isArray(sk) ? sk : Object.values(sk)).map((s) => s.name));

// 体系词（含 systems.json 之外的常用说法）—— 这些是体系名，不算队伍别名
const SYSTEM_WORDS = new Set([
  '菜刀', '法刀', '肉步', '流氓', '攻其', '魏智', '形兵', '百战', '垒实', '神赏', '战磐',
  '蜀骑', '吴弓', '太监队', '斩龙刀', '肉刀', '五虎', '三马', '都督', '爷爷队', '大张张',
  '白嫖', '黑科技', '网红队', '撸铁', '开荒', '体系', '阵容', '队伍',
]);

const articles = [];
for (const f of ['articles.json', 'ds_articles.json']) {
  try {
    const j = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
    const a = Array.isArray(j.articles) ? j.articles : Object.values(j.articles ?? j);
    articles.push(...a);
  } catch { /* 缺文件跳过 */ }
}

/** 「A+B+C」→ 武将名数组（剥 S2/XP/四星/群汉魏蜀吴SP 前缀；任一不可解析返回 null） */
function parseTrio(raw) {
  const out = [];
  for (const part of raw.split('+')) {
    const s = part.trim().replace(/[（(].*?[）)]/g, '').replace(/\s/g, '');
    if (!s) return null;
    if (/^[四三]星/.test(s)) return null; // 四星/三星阵容：同名五星卡会被误配，整条不入
    if (HERO_SET.has(s)) { out.push(s); continue; }
    const stripped = s.replace(/^(S2|S3|XP|SP|五星|四星|三星|群|汉|魏|蜀|吴|弓|骑|步|盾)/g, '');
    if (HERO_SET.has(stripped)) { out.push(stripped); continue; }
    // 「徐庶/张绣」「其他武将」这类多选项/占位 → 判为不可解析（不猜）
    return null;
  }
  return out.length >= 2 && out.length <= 3 ? out : null;
}

// 结构标签词：不是队伍别名（抽字段名时误抓）
const LABEL_WORDS = new Set([
  '武将配置', '核心武将', '核心搭配', '核心', '配置', '搭配', '代表队伍', '以前代表队伍', '现在代表队伍',
  '队伍搭配', '阵容', '武将', '战法', '加点', '兵种', '宝物', '陈寿', '特性', '备注', '总结', '思路',
  '克制与被克制', '克制', '被克制', '战报', '打法', '强度', '排名', '梯队', '拆解', '解析', '推荐',
  '队伍推荐', '过渡', '过渡队伍', '守家', '驻守', '进攻',
  '阵容配置', '武将配置', '战法配置', '队伍配置', '配置参考', '参考配置', '推荐配置', '站位', '站位配置',
]);

const GLOSSARY_ALIASES = new Set(); // 名号注解里出现过的别名（哪怕组合没解析出来）
const aliasMap = new Map(); // key: alias → { alias, heroSets: Set<string>, sources: [] }
function record(alias, heroSet, src, tier = 3) {
  let a = alias.replace(/^[「“"『]|[」”"』]$/g, '').trim();
  a = a.split(/或者|或/)[0].trim(); // 「吴弓或蜈蚣」→ 吴弓
  if (a.length < 2 || a.length > 10) return;
  if (LABEL_WORDS.has(a)) return;
  if (/(配置|站位|参考|推荐|攻略|解析|思路|打法|克制)$/.test(a)) return;
  if (/^[Tt]\d|^\d/.test(a)) return; // T1/T2 梯队标签
  if (/[与和的被是]/.test(a)) return; // 队名基本不含这些虚词（含的必是句子片段）
  if (HERO_SET.has(a) || skillNames.has(a)) return;
  if (SYSTEM_WORDS.has(a) || SYSTEM_WORDS.has(a.replace(/队$/, ''))) return;
  const key = heroSet.slice().sort().join('+');
  if (!aliasMap.has(a)) aliasMap.set(a, { alias: a, heroSets: new Map(), sources: [], bestTier: 9 });
  const rec = aliasMap.get(a);
  rec.heroSets.set(key, { heroes: heroSet.slice().sort(), tier });
  if (!rec.bestTier || tier < rec.bestTier) rec.bestTier = tier;
  if (!rec.sources.some((s) => s.url === src.url)) rec.sources.push(src);
}

const posRe = /^(早期|现在|S赛季|XP赛季|以前的|当前的)?(代表队伍|队伍搭配|代表阵容|如今代表队伍)[：:]\s*(.+)$/;

for (const a of articles) {
  const text = String(a.text ?? a.content ?? '').replace(/<[^>]+>/g, '\n');
  const src = { title: a.title ?? '', url: a.url ?? '', date: a.date ?? '' };
  const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  let pendingAlias = null; // 上一行是「N：别名」时，下一批「代表队伍：…」归属它
  const isGlossary = /名号注解/.test(src.title);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // ① 章节式：`3：钢板队` / `1. 螃蟹队`
    const head = /^\d+\s*[：:.、]\s*([\u4e00-\u9fa5A-Za-z0-9·]{2,10})$/.exec(line);
    if (head) {
      pendingAlias = head[1];
      if (isGlossary) GLOSSARY_ALIASES.add(head[1]);
      continue;
    }

    // ② 代表队伍行
    const m = posRe.exec(line);
    if (m) {
      const trio = parseTrio(m[3]);
      if (trio && pendingAlias) record(pendingAlias, trio, src, /名号注解/.test(src.title) ? 1 : 2);
      // 「现在代表队伍：」后可能换行跟组合（白嫖队写法）
      if (!trio) {
        for (let k = i + 1; k < Math.min(i + 3, lines.length); k++) {
          const t2 = parseTrio(lines[k].replace(/^[-·•]\s*/, ''));
          if (t2 && pendingAlias) record(pendingAlias, t2, src, /名号注解/.test(src.title) ? 1 : 2);
          else break;
        }
      }
      continue;
    }

    // ②b 标题后直接一行纯组合（如「瓒刀」下一行「公孙瓒+马超+张辽」）
    if (pendingAlias && /^[\u4e00-\u9fa5·A-Za-z0-9+/\s]{5,30}$/.test(line)) {
      const t3 = parseTrio(line.replace(/^[-·•]\s*/, ''));
      if (t3) { record(pendingAlias, t3, src, /名号注解/.test(src.title) ? 1 : 2); continue; }
    }

    // ③ 行内：`王异菜刀：王异+张辽+曹操/徐晃`（只取第一个选项分支）
    const inline = /^(?:[\u4e00-\u9fa5A-Za-z0-9·]{2,10})[：:]\s*((?:[^。；\n：:]{0,6}\+){1,2}[^。；\n：:]{2,8})$/.exec(line);
    if (inline) {
      const branch = inline[1].split('/')[0].trim();
      const trio = parseTrio(branch);
      const aliasName = line.split(/[：:]/)[0].trim();
      if (trio && aliasName && !/^\d/.test(aliasName)) record(aliasName, trio, src, /名号注解/.test(src.title) ? 1 : 2);
    }
  }
}

/* ---------- 第四遍：段落级（引号「XX队」/「叫/称为 XX」+ 同段恰好 3 将） ---------- */
const QUOTED_ALIAS = /[「“"『]([\u4e00-\u9fa5A-Za-z0-9·]{2,8}(?:队|刀|弓|骑|步|盾))[」”"』]/g;
const CALLED_ALIAS = /(?:叫做|叫|称为|俗称|又名|称之为|号)([\u4e00-\u9fa5A-Za-z0-9·]{2,8}(?:队|刀|弓|骑|步|盾))/g;
// 起首虚词/指代：抽出来一定不是队名
const BAD_PREFIX = /^(什么|主要|二队|三队|里面|这个|那个|这队|那队|一支|一支队|标准|传统|新的|你的|我的)/;

for (const a of articles) {
  const text = String(a.text ?? a.content ?? '').replace(/<[^>]+>/g, '\n');
  const src = { title: a.title ?? '', url: a.url ?? '', date: a.date ?? '' };
  for (const para of text.split(/\n+/)) {
    const p = para.trim();
    if (p.length < 8 || p.length > 220) continue;
    const heroes = [];
    for (const h of HERO_NAMES) if (p.includes(h) && !heroes.includes(h)) heroes.push(h);
    if (heroes.length !== 3) continue; // 恰好 3 将：多将段落归属不明，直接跳过（宁缺不编）
    const trio = heroes.slice().sort();
    const cands = new Set();
    for (const m of p.matchAll(QUOTED_ALIAS)) cands.add(m[1]);
    for (const m of p.matchAll(CALLED_ALIAS)) cands.add(m[1]);
    for (const c of cands) {
      if (BAD_PREFIX.test(c)) continue;
      // 别名必须靠近 ≥2 个三将（±80 字窗），防「段落里恰好有别名但说的不是这队」
      const idxs = [];
      let from = 0;
      for (;;) {
        const at = p.indexOf(c, from);
        if (at < 0) break;
        idxs.push(at);
        from = at + 1;
      }
      const near = idxs.some((at) => {
        const win = p.slice(Math.max(0, at - 80), at + c.length + 80);
        return trio.filter((h) => win.includes(h)).length >= 2;
      });
      if (!near) continue;
      record(c, trio, src);
    }
  }
}

// 输出：只保留恰好 3 将的映射；同一别名若在名号注解里有权威定义（tier 1），
// 段落/正文挖到的不一致组合一律丢掉（宁缺不编）
const aliases = [];
for (const rec of aliasMap.values()) {
  for (const entry of rec.heroSets.values()) {
    const { heroes, tier } = entry;
    if (heroes.length !== 3) continue;
    if (rec.bestTier < tier) continue; // 有更高等级证据 → 低等级映射作废
    if (tier === 3 && GLOSSARY_ALIASES.has(rec.alias)) continue; // 名号注解认过这个别名，只认它的组合
    aliases.push({ alias: rec.alias, heroes, tier, sources: rec.sources.slice(0, 3) });
  }
}

const out = {
  generatedAt: new Date().toISOString(),
  note: '队伍别名 → 三将组合，全部来自攻略原文（名号注解专篇 + 全语料「别名：A+B+C」模式）；不做推断。',
  articleTotal: articles.length,
  aliasTotal: new Set(aliases.map((x) => x.alias)).size,
  aliases,
};
fs.writeFileSync(path.join(DIR, 'team_aliases.json'), JSON.stringify(out, null, 1), 'utf8');
console.log(`语料 ${articles.length} 篇 → 别名 ${out.aliasTotal} 个 / 映射 ${aliases.length} 条`);
for (const x of aliases.slice(0, 40)) console.log(`  ${x.alias} = ${x.heroes.join('+')}  (${x.sources[0]?.title?.slice(0, 20) ?? ''})`);
