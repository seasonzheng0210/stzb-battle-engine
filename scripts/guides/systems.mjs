/**
 * 体系沉淀：从 674 篇语料里提炼每个阵容体系的知识卡
 * ---------------------------------------------------------------------------
 * 用户 2026-07-27 深夜：「体系做下沉淀 武将攻略也做下攻略」。
 *
 * 每个体系产出：
 *   · 提及文章数 / 核心武将（top）/ 核心战法（top）
 *   · 代表队伍（关联 lineup_shortlist 里的同将组合）
 *   · 机制描述（含体系词且含武将/战法名的**原文句子**，不做生成）
 *
 * 体系词表：以《萌新入门·率土队伍名号注解》（大神 66604710）的谱系为骨架，
 * 补充语料高频词。**别名归一**：流氓队→流氓、瓒刀→公孙瓒刀等。
 *
 * 跑法：node scripts/guides/systems.mjs
 * 产出：web/data/guides/systems.json + docs/体系沉淀.md
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const DIR = path.join(ROOT, 'web/data/guides');

// ── 语料 ──
const corpus = [];
const gw = JSON.parse(fs.readFileSync(path.join(DIR, 'articles.json'), 'utf8')).articles;
for (const [url, a] of Object.entries(gw)) {
  // 历史官网条目 key 就是完整 URL；kb:fetch 新入库的移动端战报页 key 是裸 id
  //（如 25108_675652），拿 key 当 URL 会产出非法 evidence。一律以 a.url 为准。
  if (a.status === 'ok') corpus.push({ src: '官网', url: a.url || url, title: a.title, text: a.text });
}
const ds = JSON.parse(fs.readFileSync(path.join(DIR, 'ds_articles.json'), 'utf8')).articles;
for (const [id, a] of Object.entries(ds)) {
  if (a.status === 'ok') corpus.push({ src: '大神', url: a.url ?? `https://m.ds.163.com/article/${id}`, title: a.title, text: a.text });
}

// ── 词表 ──
const heroes = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/data/heroes.json'), 'utf8'));
const heroList = Array.isArray(heroes) ? heroes : (heroes.heroes ?? []);
const HERO_NAMES = [...new Set(heroList.map((h) => h.name))].sort((a, b) => b.length - a.length);
const skillsSrc = fs.readFileSync(path.join(ROOT, 'src/data/skills.ts'), 'utf8');
const SKILL_NAMES = [...new Set([...skillsSrc.matchAll(/^\s*name: '([^']+)',/gm)].map((m) => m[1]))];

/** 体系 → 展示名 + 别名（正文里的变体写法都算命中）+ 定义将（体系由他们构成，语料《队伍名号注解》有谱系依据） */
const SYSTEMS = [
  { name: '流氓', alias: ['流氓队', '流氓吕', '流氓乔', '流氓变种'], core: ['孙权', '张机'] },
  { name: '法刀', alias: ['法刀队', '灵帝法刀', '王异法刀', '张宁法刀', '袁绍刀', '狗刀', '鬼神刀', '太刀', '杜预刀', '甘宁法刀'], core: ['吕蒙', '灵帝', '王异', '周瑜', '袁绍'] },
  { name: '菜刀', alias: ['菜刀队', '大菜刀', '王异菜刀', '小鸟刀', '瓒刀', '白嫖瓒刀', '绣春刀', '指甲刀', '豹纹刀'], core: ['马超', '张辽', '曹纯', '文鸯', '公孙瓒'] },
  { name: '肉刀', alias: ['肉刀队'], core: ['张机', '魏延', '马超'] },
  { name: '肉步', alias: ['肉步队', '蜀步', '钢板肉步', '汉董肉步', '垒实蜀步', '始计蜀步'], core: ['刘备', '周泰', '汉董卓', '黄月英', '赵云'] },
  { name: '魏智', alias: ['魏智队', '久战魏智', '程昱魏智', '贾诩魏智'], core: ['荀彧', '贾诩', '郭嘉', '程昱'] },
  { name: '蜀骑', alias: ['蜀骑队', '合纵蜀骑', '兵无蜀骑', '攻其蜀骑', '马谡蜀骑'], core: ['马岱', '关羽', '张绣', '徐庶'] },
  { name: '吴弓', alias: ['吴弓队', '大汉弓'], core: ['甘宁', '太史慈', '孙尚香', '陆抗'] },
  { name: '都督', alias: ['都督队', '大嘟嘟'], core: ['周瑜', '陆逊', '吕蒙'] },
  { name: '神赏', alias: ['神赏体系', '神兵大赏', '大赏神兵', '神兵天降体系'], core: ['曹操', '周瑜', '吕蒙', '张宁'] },
  { name: '垒实', alias: ['垒实体系', '垒石迎击体系'], core: ['张机', '严颜', '陆抗'] },
  { name: '形兵', alias: ['形兵队', '形兵流派', '形兵之极'], core: ['孙策', '陆逊'] },
  { name: '开荒', alias: ['开荒队', '开荒阵容', '开荒转型'], core: ['甄洛', '张机', '黄月英', '乐进', '大乔'] },
  { name: '黑科技', alias: ['黑科技队'], core: [] },
  { name: '网红队', alias: ['砍王', '网红'], core: ['吕布', '张机', '孙权'] },
  { name: '爷爷队', alias: ['望风爷爷队'], core: ['陆抗', '张机', '皇甫嵩'] },
  { name: '大张张', alias: ['大张张队'], core: ['大乔', '张机', '张春华'] },
  { name: '斩龙刀', alias: ['斩龙刀队'], core: ['祝融夫人', '华雄', '甄洛'] },
  { name: '撸铁', alias: ['撸铁队'], core: ['荀彧', '张机', '郝昭'] },
  { name: '五虎', alias: ['五虎上将', '五虎队'], core: ['关羽', '张飞', '赵云', '马超', '黄忠'] },
  { name: '战磐', alias: ['战磐体系', '战必磐阵'], core: ['马岱', '张绣', '关羽'] },
  { name: '白嫖', alias: ['白嫖队', '白嫖武勋'], core: ['马超', '公孙瓒', '张辽', '孟获', '周泰'] },
  { name: '三马', alias: ['三马队'], core: ['司马懿', '司马师', '司马昭', '司马炎'] },
  { name: '桃圆', alias: ['桃园队', '桃园结义体系'], core: ['刘备', '关羽', '张飞'] },
  // 2026-11-12 补：太监队是 8 个可执行体系里**唯一没有体系卡**的（verify:rules 无法校验它）。
  // 语料依据：《萌新入门·率土队伍名号注解》「有十常侍这张卡的队伍都叫太监队」+《有关于大汉弓太监队的个人解读》。
  { name: '太监队', alias: ['太监', '十常侍队', '大汉弓太监队'], core: ['十常侍', '灵帝'] },
  // ── 2026 年度主五口径：按「战法体系 / 功能位」分格，不再只按队伍名 ──
  // 用户 2026-11-14「B 不仅要11月的数据 2026年的数据都要」；统计见 scripts/guides/annual2026.mjs。
  // 这两条是 2026 全年五大格里原本没有体系卡的：垒实/战磐/神赏 已有卡，百战/攻其 缺。
  { name: '百战', alias: ['百战体系', '百战无怯', '百战队', '铁王八', '螃蟹队', '王八队'], core: ['典韦', '夏侯惇', '乐进'] },
  { name: '攻其', alias: ['攻其体系', '攻其不备体系', '攻其不备'], core: ['曹纯', '张辽', '文鸯'] },
];

/** 命中统计辅助 */
function countName(text, word) {
  return text.split(word).length - 1;
}

// ── shortlist（代表队伍）──
const shortlist = JSON.parse(fs.readFileSync(path.join(DIR, 'lineup_shortlist.json'), 'utf8')).teams;

const results = [];
for (const sys of SYSTEMS) {
  const words = [sys.name, ...sys.alias];
  const inDoc = corpus.filter((d) => words.some((w) => d.text.includes(w) || (d.title ?? '').includes(w)));
  if (inDoc.length < 2) continue; // 至少 2 篇才算成体系

  // 核心武将 / 战法（只统计该体系文章）
  const heroN = new Map();
  const skillN = new Map();
  const snippets = [];
  for (const d of inDoc) {
    for (const hn of HERO_NAMES) {
      if (hn.length < 2) continue;
      if (d.text.includes(hn)) heroN.set(hn, (heroN.get(hn) ?? 0) + 1);
    }
    for (const sn of SKILL_NAMES) {
      if (sn.length < 2) continue;
      if (d.text.includes(sn)) skillN.set(sn, (skillN.get(sn) ?? 0) + 1);
    }
    if (snippets.length < 5) {
      // 抽「含体系词且含武将名或战法名」的句子做机制描述
      for (const seg of d.text.split(/[\n。！？]/)) {
        const s = seg.trim();
        if (s.length < 15 || s.length > 150) continue;
        if (!words.some((w) => s.includes(w))) continue;
        const hasHero = HERO_NAMES.some((hn) => hn.length >= 2 && s.includes(hn));
        const hasSkill = SKILL_NAMES.some((sn) => sn.length >= 2 && s.includes(sn));
        if (hasHero || hasSkill) {
          snippets.push({ title: d.title, url: d.url, snippet: s });
          break;
        }
      }
    }
  }
  // 别名单条文章里高频将误判的（如「吕布」在所有文章都高频）→ 用 **lift 区分度**排序：
  // lift = (体系内出现率 / 全语料出现率)。曹操在所有体系都出现（lift≈1）会沉下去，
  // 孙权在流氓文章 80% 出现 vs 全语料 30%（lift≈2.7）会上浮 —— 这才是「体系核心」。
  const allRate = (name) => {
    const all = corpus.filter((d) => d.text.includes(name)).length;
    return all / Math.max(1, corpus.length);
  };
  const sysRate = (name) => {
    const n = inDoc.filter((d) => d.text.includes(name)).length;
    return { n, rate: n / Math.max(1, inDoc.length) };
  };
  const liftOf = (name) => {
    const { n, rate } = sysRate(name);
    const base = allRate(name);
    return { n, lift: base > 0 ? rate / base : 0 };
  };
  const minDocs = Math.max(3, Math.round(inDoc.length * 0.15));
  const liftAll = [...heroN.keys()]
    .map((name) => ({ name, ...liftOf(name) }))
    .filter((x) => x.n >= minDocs)
    .sort((a, b) => b.lift - a.lift);
  // 定义将置顶（lift 同样算出来展示），其余按区分度补位
  const coreNames = sys.core ?? [];
  const restLift = liftAll.filter((x) => !coreNames.includes(x.name));
  const topHeroes = [
    ...coreNames.filter((n) => heroN.has(n)).map((name) => ({ name, ...liftOf(name), defined: true })),
    ...restLift.slice(0, 8),
  ].slice(0, 10);
  const topSkills = [...skillN.keys()]
    .map((name) => ({ name, ...liftOf(name) }))
    .filter((x) => x.n >= minDocs)
    .sort((a, b) => b.lift - a.lift)
    .slice(0, 8);

  // 代表队伍：三将中含 ≥2 个定义将的 shortlist 条目（无定义将的体系退回 lift 前 20）
  const matchSet = coreNames.length >= 2 ? new Set(coreNames) : new Set(liftAll.slice(0, 20).map((x) => x.name));
  const teams = shortlist
    .filter((t) => t.heroes.length === 3 && t.heroes.filter((h) => matchSet.has(h)).length >= 2)
    .slice(0, 6)
    .map((t) => ({ heroes: t.heroes, count: t.count, best: t.best ? { grade: t.best.grade, skills: t.best.skills, positions: t.best.positions } : null }));

  results.push({
    system: sys.name,
    alias: sys.alias,
    docs: inDoc.length,
    topHeroes,
    topSkills,
    teams,
    descriptions: snippets,
  });
}

results.sort((a, b) => b.docs - a.docs);
fs.writeFileSync(path.join(DIR, 'systems.json'), JSON.stringify({ generatedAt: new Date().toISOString(), total: results.length, systems: results }, null, 1), 'utf8');

// ── Markdown ──
let md = `# 阵容体系沉淀\n\n> 生成 ${new Date().toISOString()}　语料：官网 226 + 大神 ${Object.keys(ds).filter((k) => ds[k].status === 'ok').length} 篇\n`;
md += '> 全部条目来自语料原文统计与原文摘录，无生成式内容。数据版：`web/data/guides/systems.json`\n\n';
for (const r of results) {
  md += `## ${r.system}（${r.docs} 篇）\n\n`;
  md += `**别名**：${r.alias.join('、')}\n\n`;
  md += `**核心武将**（按区分度）：${r.topHeroes.slice(0, 6).map((h) => `${h.name}(lift ${h.lift.toFixed(1)}×，${h.n} 篇)`).join('、')}\n\n`;
  md += `**核心战法**（按区分度）：${r.topSkills.slice(0, 6).map((s) => `${s.name}(lift ${s.lift.toFixed(1)}×，${s.n} 篇)`).join('、')}\n\n`;
  if (r.teams.length) {
    md += '**代表队伍**（来自候选表）：\n\n';
    for (const t of r.teams) {
      md += `- ${t.heroes.join(' / ')}（${t.count} 次）${t.best ? '　' + t.best.skills.map((s) => s.join('+') || '—').join(' ｜ ') : ''}\n`;
    }
    md += '\n';
  }
  if (r.descriptions.length) {
    md += '**机制原文**：\n\n';
    for (const d of r.descriptions.slice(0, 3)) md += `> ${d.snippet}\n> —— [${(d.title ?? '').slice(0, 30)}](${d.url})\n\n`;
  }
  md += '---\n\n';
}
fs.writeFileSync(path.join(ROOT, 'docs/体系沉淀.md'), md, 'utf8');

console.log(`体系 ${results.length} 个：`);
for (const r of results.slice(0, 12)) console.log(`  ${r.system.padEnd(6)} ${String(r.docs).padStart(3)} 篇  核心将 ${r.topHeroes.slice(0, 3).map((h) => h.name).join('/')}`);
console.log('写入 systems.json + docs/体系沉淀.md');
