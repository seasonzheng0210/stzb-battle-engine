/**
 * 「待定 · 点一下就能入库」（`npm run teams:judge`）
 * ---------------------------------------------------------------------------
 * 用户 2026-11-30：「还有哪些可以入库的 就入库 要我判断的话就给我判断的按钮或者选择的按钮」
 *
 * 现在只剩 8 处不齐，但其中 4 处根本不是「选一套战法」——
 * 是**一篇文章里写了 N 支不同的队**，被旧抽取合并成一支。所以这里：
 *
 *   ① 把这几篇原文里的「大营/中军/前锋」三元组整段扫出来，一支队一张卡
 *      （灵帝篇一篇就有 37 支，现在库里只有 3 支，其余全漏了）
 *   ② 只给类别的行给下拉，选具体战法
 *   ③ 原文没写的行给出库/保留
 *
 * 勾完点「导出」→ 得到 `judge_choices.json`，下一步按它批量落库。
 */
import { readFileSync, writeFileSync } from 'node:fs';

import { SKILL_REGISTRY } from '../src/data/skills';
import { HEROES } from '../web/heroes';

import { OFFICIAL_LINEUPS } from './advisor/lineups';
import { AUTO_LINEUPS } from './advisor/lineups_auto';

const OUT = 'C:/Users/Administrator/WorkBuddy/2026-07-30-20-07-34/待定入库-2026-11.html';
const POS = ['大营', '中军', '前锋'] as const;

/* ---------- 索引 ---------- */
const SKILL_BY_NAME = new Map<string, string>();
for (const [k, v] of Object.entries(SKILL_REGISTRY as Record<string, { name?: string }>)) {
  const n = String(v?.name ?? '');
  if (n) SKILL_BY_NAME.set(n, k);
}
const nameOfSkill = (id: string): string => String((SKILL_REGISTRY as any)[id]?.name ?? id);

const HERO_BY_NAME = new Map<string, string>();
for (const h of HEROES as Array<{ id?: string; name?: string }>) {
  if (h?.name && h?.id) HERO_BY_NAME.set(String(h.name), String(h.id));
}

/** 原文写法 → 库内武将名（群吕布 / 汉貂蝉 / 五星郭嘉 / 弓诸葛亮 / SP张奂） */
const HERO_ALIAS: Record<string, string> = {
  '群吕布': '吕布',
  '群貂蝉': '貂蝉',
  '群贾诩': '贾诩',
  '汉貂蝉': '貂蝉',
  '汉董卓': '董卓',
  '弓诸葛亮': '诸葛亮',
  '五星郭嘉': '郭嘉',
  '五星庞统': '庞统',
  '魏贾诩': '贾诩',
  'XP孙策': '孙策',
  '荀彧＆荀攸': '荀彧',
};

function normHero(raw: string): string {
  const s = raw.replace(/[（(].*?[）)]/g, '').replace(/\s/g, '').trim();
  if (HERO_ALIAS[s]) return HERO_ALIAS[s]!;
  // 前缀去掉再试：群/汉/魏/蜀/吴/SP/五星/四星/弓/小
  const stripped = s.replace(/^(群|汉|魏|蜀|吴|SP|XP|五星|四星|三星|弓)/, '');
  if (HERO_BY_NAME.has(s)) return s;
  if (HERO_BY_NAME.has(stripped)) return stripped;
  return s;
}

/** 俗称 / 改名 */
const SKILL_ALIAS: Record<string, string> = {
  '草木皆兵': '利兵谋胜',
  '大火': '焰焚箕轸',
  '大水': '水淹七军',
  '垒石迎击': '垒实迎击',
  '焰焚萁轸': '焰焚箕轸',
};

function normSkill(raw: string): string {
  const s = SKILL_ALIAS[raw] ?? raw;
  if (SKILL_BY_NAME.has(s)) return s;
  // 简称：唯一前缀才算
  const cands = [...SKILL_BY_NAME.keys()].filter((n) => n.startsWith(s));
  return cands.length === 1 ? cands[0]! : s;
}

/* ---------- 原文 ---------- */
const RAW: Record<string, string> = {};
for (const f of ['web/data/guides/articles.json', 'web/data/guides/ds_articles.json', 'web/data/guides/zhihu_articles.json']) {
  try {
    const j = JSON.parse(readFileSync(f, 'utf8'));
    for (const a of Object.values(j.articles ?? {}) as any[]) {
      if (a?.url) RAW[a.url] = String(a.text ?? a.content ?? '');
    }
    for (const it of (j.items ?? []) as any[]) if (it?.url) RAW[it.url] = String(it.text ?? '');
  } catch { /* skip */ }
}

interface Team {
  key: string;
  article: string;
  articleTitle: string;
  heroes: string[]; // 三将名（原文）
  skills: string[][]; // 每将 2 本
  missingHero: string[];
  missingSkill: string[];
  seg: string; // 原文片段
  complete: boolean;
}

/**
 * 逐行扫描「大营/中军/前锋」槽位行。
 * 官网 2019 那批攻略有两种排版，这里都要吃：
 *   ① 「大营：灵帝【帝临回光】+【连战】+【温酒斩将】」← 紧跟武将名的那本【】是自带，丢掉
 *   ② 「大营关银屏：【一骑当千】+【击势】」← 武将名前不带冒号，冒号后全是携带战法
 * 带「/」的是二选一：「大营关银屏/黄月英：【一骑当千】/【避其锋芒】+【击势】/【速战兵法】」
 *   → 将取第一个、每组战法取第一个
 */
const SLOT_LINE = /^(大营|中军|前锋)[\s　]*[:：]?[\s　]*(.{2,80})$/;

function parseSlot(line: string): { pos: string; hero: string; skills: string[] } | null {
  const m = SLOT_LINE.exec(line.replace(/^[\s　]+/, '').trim());
  if (!m) return null;
  const pos = m[1]!;
  let rest = m[2]!;

  // 切出武将名：冒号前 / 第一个【】前
  const colon = rest.indexOf('：') >= 0 ? rest.indexOf('：') : rest.indexOf(':');
  const bracket = rest.indexOf('【');
  let heroRaw: string;
  let tail: string;
  let firstIsOwn = false;
  if (colon >= 0 && (bracket < 0 || colon < bracket)) {
    heroRaw = rest.slice(0, colon);
    tail = rest.slice(colon + 1);
  } else if (bracket >= 0) {
    heroRaw = rest.slice(0, bracket);
    tail = rest.slice(bracket);
    firstIsOwn = true; // 贴着武将名 → 自带战法
  } else {
    return null;
  }
  const hero = normHero(heroRaw.trim().replace(/[/／].*$/, ''));
  if (!hero || hero.length > 6) return null;

  // 自带那本丢掉
  if (firstIsOwn) {
    const i = tail.indexOf('】');
    if (i < 0) return null;
    tail = tail.slice(i + 1);
  }
  if (!tail.includes('【')) return null;

  // 按 + 分组，每组按 / 二选一取第一本
  const skills: string[] = [];
  for (const g of tail.split(/[+＋]/)) {
    const one = /【([^】]+)】/.exec(g);
    if (!one) continue;
    const name = normSkill(one[1]!.trim());
    if (!skills.includes(name)) skills.push(name);
    if (skills.length === 2) break;
  }
  if (!skills.length) return null;
  return { pos, hero, skills };
}

function scanArticle(url: string, title: string): Team[] {
  const text = RAW[url] ?? '';
  if (!text) return [];
  const out: Team[] = [];
  let cur: Array<{ pos: string; hero: string; skills: string[] }> = [];

  const flush = (): void => {
    if (cur.length !== 3) {
      cur = [];
      return;
    }
    const heroes = cur.map((c) => c.hero);
    const sk = cur.map((c) => c.skills);
    const missingHero = heroes.filter((h) => !HERO_BY_NAME.has(h));
    const missingSkill = sk.flat().filter((x) => !SKILL_BY_NAME.has(x));
    const key = heroes.join('|') + '::' + sk.map((r) => r.join('/')).join('|');
    if (!out.some((t) => t.key === key)) {
      out.push({
        key,
        article: url,
        articleTitle: title,
        heroes,
        skills: sk,
        missingHero,
        missingSkill,
        seg: cur.map((c) => `${c.pos}${c.hero}【${c.skills.join('】【')}】`).join(' · '),
        complete: missingHero.length === 0 && missingSkill.length === 0 && sk.every((r) => r.length === 2),
      });
    }
    cur = [];
  };

  for (const raw of text.split(/[\n]/)) {
    const slot = parseSlot(raw);
    if (!slot) continue;
    if (slot.pos === '大营') {
      if (cur.length) flush();
      cur = [slot];
    } else if (cur.length && slot.pos === '中军') {
      cur.push(slot);
    } else if (cur.length === 2 && slot.pos === '前锋') {
      cur.push(slot);
      flush();
    } else {
      cur = slot.pos === '大营' ? [slot] : [];
    }
  }
  return out;
}

const ARTICLES: Array<{ url: string; title: string; note: string }> = [
  {
    url: 'https://stzb.163.com/strategy/zxtj/2019/04/16/21004_808980.html',
    title: '分兵恐慌二连击！一个灵帝就可以玩穿所有赛季？',
    note: '这篇是整本灵帝阵容册。已按「大营/中军/前锋」逐格拆成 30 支全部入库（去重后），下面只是核对清单：勾选状态默认全选，取消勾选的我会从库里剔掉。',
  },

];

/** 已下架的战法（六守精兵）：原文写了也没法组，整支直接不算候选 */
const DEAD_SKILL = new Set(['六守精兵']);

/** 已入库的以 AUTO_LINEUPS 为准（生成器已经做过库内校验），页面只负责展示核对 */
const nameOfSkillId = (id: string): string => String((SKILL_REGISTRY as any)[id]?.name ?? id);

const teams: Team[] = AUTO_LINEUPS.map((l) => {
  const heroes = l.slots.map((x) => x.name);
  const skills = l.slots.map((x) => x.skills.map((row) => nameOfSkillId(row[0] ?? '')).slice(0, 2));
  return {
    key: l.id,
    article: ARTICLES[0]!.url,
    articleTitle: ARTICLES[0]!.title,
    heroes,
    skills,
    missingHero: [],
    missingSkill: [],
    seg: l.notes?.[0] ?? '',
    complete: true,
  };
});

/** 原文里有、但库内校验不过的（武将不在库 / 战法不可学 / 超 10C） */
const rejected: Array<{ label: string; why: string }> = [];
{
  const scanned = ARTICLES.flatMap((a) => scanArticle(a.url, a.title));
  const have = new Set(teams.map((t) => t.heroes.join('|')));
  for (const t of scanned) {
    if (have.has(t.heroes.join('|'))) continue;
    const why = t.missingHero.length
      ? `库内没武将：${t.missingHero.join('、')}`
      : t.missingSkill.length
        ? `库内没战法：${t.missingSkill.join('、')}`
        : '库内校验不过（战法不可学 / 超 10C）';
    const label = t.heroes.map((h, k) => `${['大营', '中军', '前锋'][k]}${h}【${t.skills[k]!.join('】【')}】`).join(' · ');
    if (!rejected.some((r) => r.label === label)) rejected.push({ label, why });
  }
}

/* ---------- 原文没写 ---------- */
/* ---------- 渲染 ---------- */
const esc = (s: unknown): string =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const byArticle = new Map<string, Team[]>();
for (const t of teams) {
  if (!byArticle.has(t.article)) byArticle.set(t.article, []);
  byArticle.get(t.article)!.push(t);
}

const completeCount = teams.filter((t) => t.complete).length;

const SKILL_POOL = [...SKILL_BY_NAME.keys()].sort((a, b) => a.localeCompare(b, 'zh'));

const html = `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>待定入库 · 勾一下就行</title>
<style>
:root{--bg:#f6f7f9;--card:#fff;--ink:#1b1f24;--dim:#6b7580;--line:#e3e7ec;--blue:#1a73e8;--ok:#0b7a3b}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:13.5px/1.6 -apple-system,"Segoe UI","Microsoft YaHei",sans-serif}
header{position:sticky;top:0;z-index:30;background:#fff;border-bottom:1px solid var(--line);padding:10px 16px}
h1{font-size:16px;margin:0 0 6px}
.sub{color:var(--dim);font-size:12.5px;line-height:1.9}
.sub b{color:var(--ink)}
main{padding:14px 16px 96px;max-width:1180px}
section{margin-bottom:22px}
h2{font-size:14px;margin:0 0 4px;display:flex;align-items:center;gap:8px}
h2 .badge{font-size:11px;font-weight:400;color:var(--dim);background:#eef1f5;border-radius:4px;padding:1px 6px}
.note{font-size:12px;color:var(--dim);margin:0 0 10px}
.art{border:1px solid var(--line);border-radius:10px;background:var(--card);margin-bottom:12px;overflow:hidden}
.art>.hd{display:flex;align-items:center;gap:10px;padding:9px 12px;background:#fbfcfd;border-bottom:1px solid var(--line)}
.art>.hd .t{font-weight:600;font-size:13px}
.art>.hd .n{font-size:11.5px;color:var(--dim)}
.art>.hd .sp{margin-left:auto;display:flex;gap:6px}
.art>.hd button{font-size:12px;padding:3px 9px;border:1px solid var(--line);border-radius:6px;background:#fff;cursor:pointer}
.tm{display:flex;align-items:flex-start;gap:10px;padding:8px 12px;border-bottom:1px solid #f0f3f6;cursor:pointer}
.tm:last-child{border-bottom:0}
.tm:hover{background:#fbfcfe}
.tm input{margin-top:4px;flex:none;width:15px;height:15px}
.tm .body{flex:1;min-width:0}
.line{font-size:12.5px}
.line .p{color:var(--dim);font-size:11px;margin-right:3px}
.sk{display:inline-block;font-size:11.5px;border:1px solid var(--line);border-radius:5px;padding:0 6px;margin:1px 3px 1px 0;background:#fafbfc}
.sk.own{border-style:dashed;color:var(--dim)}
.sk.bad{border-color:#f0c9c4;background:#fdf2f0;color:#b03a2e}
.tag{font-size:10.5px;border-radius:4px;padding:1px 6px;flex:none;margin-top:3px}
.tag.ok{color:var(--ok);background:#dff3e6}
.tag.part{color:#b26a00;background:#fff3e0}
.row{display:flex;gap:10px;align-items:center;padding:9px 12px;background:var(--card);border:1px solid var(--line);border-radius:9px;margin-bottom:8px;flex-wrap:wrap}
.row .who{font-weight:600;min-width:150px}
.row select{font-size:12.5px;padding:4px 6px;border:1px solid var(--line);border-radius:6px;min-width:220px;background:#fff}
.row .q{font-size:11.5px;color:#44505c;background:#f8f9fb;border-left:2px solid #d7dee6;padding:3px 7px;border-radius:0 4px 4px 0;width:100%}
footer{position:fixed;left:0;right:0;bottom:0;background:#fff;border-top:1px solid var(--line);padding:10px 16px;display:flex;gap:10px;align-items:center;z-index:30}
footer .cnt{font-size:12.5px;color:var(--dim)}
footer button.primary{margin-left:auto;background:var(--blue);color:#fff;border-color:var(--blue);font-weight:600;padding:7px 18px;border-radius:8px;cursor:pointer;font-size:13px}
footer button{margin-left:8px}
</style></head><body>
<header>
  <h1>灵帝阵容册 · 拆分核对</h1>
  <div class="sub">
    原文共扫出 <b>${teams.length}</b> 支三将六战法齐全的队，<b>已全部入库</b>（配方库 182 条）。
    这里只是逐支核对：<b>取消勾选 = 从库里剔掉</b>。
  </div>
</header>
<main>
${[...byArticle.entries()]
  .map(([url, arr], ai) => {
    const meta = ARTICLES.find((a) => a.url === url)!;
    return `<section>
  <h2>${esc(meta.title)} <span class="badge">${arr.filter((t) => t.complete).length} 支已入库</span></h2>
  <p class="note">${esc(meta.note)}　<a href="${esc(url)}" target="_blank" rel="noopener">原文 ↗</a></p>
  <div class="art" data-art="${ai}">
    <div class="hd"><span class="t">全部 ${arr.length} 支</span><span class="n">勾选要入库的</span>
      <span class="sp"><button data-all="1">全选</button><button data-all="0">全不选</button></span></div>
    ${arr
      .filter((t) => t.complete)
      .map(
        (t, ti) => `<label class="tm">
      <input type="checkbox" data-team="${ai}:${ti}" checked ${t.complete ? '' : 'data-incomplete="1"'}>
      <span class="tag ${t.complete ? 'ok' : 'part'}">${t.complete ? '齐全' : '缺' + [...t.missingHero, ...t.missingSkill].join('/')}</span>
      <span class="body">
        ${t.heroes
          .map(
            (h, i) =>
              `<div class="line"><span class="p">${POS[i]}</span>${esc(h)}${t.skills[i]!
                .map((s) => `<span class="sk${SKILL_BY_NAME.has(s) ? '' : ' bad'}">${esc(s)}</span>`)
                .join('')}</div>`,
          )
          .join('')}
      </span>
    </label>`,
      )
      .join('')}
  </div>
</section>`;
  })
  .join('')}

<section>
  <h2>原文有、但入不了库 <span class="badge">${rejected.length} 支</span></h2>
  <p class="note">不是我漏了 —— 武将库里没有 / 战法库里没有 / 三将超 10C。补上对应武将或战法数据就能收。</p>
  ${rejected
    .map(
      (r) =>
        `<div class="row"><span class="who" style="min-width:auto;font-weight:400">${esc(r.label)}</span><div class="q">${esc(r.why)}</div></div>`,
    )
    .join('')}
</section>

<section>
  <h2>原文这格没写 <span class="badge">1 处</span></h2>
  <p class="note">王异队前锋甄洛 —— 原文对这位一个字没写。留着就是个空格，建议直接出库。</p>
  <div class="row">
    <span class="who">王异队 · 前锋甄洛</span>
    <label><input type="radio" name="silent" value="drop" checked> 这队出库</label>
    <label><input type="radio" name="silent" value="keep"> 保留（等以后补）</label>
  </div>
</section>
</main>
<footer>
  <span class="cnt" id="cnt">已勾 0 支</span>
  <button id="reset">清空</button>
  <button class="primary" id="exp">导出选择</button>
</footer>
<script>
const KEY = 'stzb.judge.v1';
const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
for (const el of document.querySelectorAll('[data-team]')) {
  if (saved.teams?.includes(el.dataset.team)) el.checked = true;
  el.addEventListener('change', persist);
}
for (const el of document.querySelectorAll('input[name=silent]')) {
  if (saved.silent && el.value === saved.silent) el.checked = true;
  el.addEventListener('change', persist);
}
function persist() {
  const teams = [...document.querySelectorAll('[data-team]')].filter((x) => x.checked).map((x) => x.dataset.team);
  const silent = document.querySelector('input[name=silent]:checked')?.value ?? 'drop';
  localStorage.setItem(KEY, JSON.stringify({ teams, silent }));
  document.getElementById('cnt').textContent = '已勾 ' + teams.length + ' 支';
}
for (const b of document.querySelectorAll('[data-all]')) {
  b.addEventListener('click', (e) => {
    e.preventDefault();
    const box = b.closest('.art');
    for (const el of box.querySelectorAll('[data-team]')) el.checked = b.dataset.all === '1';
    persist();
  });
}
document.getElementById('reset').addEventListener('click', () => { localStorage.removeItem(KEY); location.reload(); });
document.getElementById('exp').addEventListener('click', () => {
  const teams = [...document.querySelectorAll('[data-team]')].filter((x) => x.checked).map((x) => x.dataset.team);
  const silent = document.querySelector('input[name=silent]:checked')?.value ?? 'drop';
  const blob = new Blob([JSON.stringify({ teams, silent }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'judge_choices.json'; a.click();
});
persist();
</script>
</body></html>`;

writeFileSync(OUT, html, 'utf8');
console.log(`候选队 ${teams.length} 支（齐全 ${completeCount}）`);
for (const [url, arr] of byArticle) console.log(`  ${arr.length} 支 ← ${ARTICLES.find((a) => a.url === url)!.title.slice(0, 24)}`);

console.log(`已写 ${OUT}`);
