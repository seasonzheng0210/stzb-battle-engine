/**
 * 知识库样本预览（`npm run kb:sample`）—— 把「语料到底长什么样」原样打出来：
 * 体系卡 / 队伍卡 / 武将卡 / 战法卡 / 原文，各取一条真实记录。
 */
import { readFileSync } from 'node:fs';

const j = JSON.parse(readFileSync('web/data/guides/cards.json', 'utf8')) as { cards: any[] };
const arts = JSON.parse(readFileSync('web/data/guides/articles.json', 'utf8')) as { articles: Record<string, any> };
const ds = JSON.parse(readFileSync('web/data/guides/ds_articles.json', 'utf8')) as { articles: Record<string, any> };

const pick = (type: string, name?: string): any =>
  (name && j.cards.find((c) => c.type === type && String(c.name).includes(name))) || j.cards.find((c) => c.type === type);

const count = (t: string): number => j.cards.filter((c) => c.type === t).length;
console.log(`卡片总数 ${j.cards.length}：` + ['system', 'hero', 'lineup', 'skill', 'mechanic', 'scene'].map((t) => `${t} ${count(t)}`).join(' / '));
console.log(`原文：官网 ${Object.keys(arts.articles).length} 篇 + 大神 ${Object.keys(ds.articles).length} 篇\n`);

const show = (label: string, c: any, maxText = 700): void => {
  if (!c) return;
  console.log('═'.repeat(76));
  console.log(`【${label}】${c.name}　(${c.id})`);
  console.log('═'.repeat(76));
  const f = c.fields ?? {};
  for (const k of Object.keys(f)) {
    const v = f[k];
    const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
    console.log(`  ${k}: ${s.length > 220 ? s.slice(0, 220) + '…' : s}`);
  }
  if (c.text) console.log(`  正文: ${String(c.text).slice(0, maxText).replace(/\s+/g, ' ')}`);
  if (c.evidence?.length) {
    console.log('  出处:');
    for (const e of c.evidence.slice(0, 2)) console.log(`    · [${e.source}] ${e.title}　${e.url}`);
  }
  console.log();
};

show('体系卡', pick('system', '魏智'));
show('队伍卡', pick('lineup', '贾诩魏智'));
show('武将卡', pick('hero', '甄洛'), 420);
show('战法卡', pick('skill', '重整旗鼓'), 420);

// 原文样本
const one = Object.values(arts.articles).find((a: any) => /郝昭/.test(String(a.title) + String(a.text)));
const oneDs = Object.values(ds.articles).find((a: any) => /魏智/.test(String(a.title) + String(a.text)));
for (const [label, a] of [['官网原文', one], ['大神原文', oneDs]] as const) {
  if (!a) continue;
  console.log('═'.repeat(76));
  console.log(`【${label}】${a.title}　(${a.url})`);
  console.log('═'.repeat(76));
  console.log(String(a.text).replace(/\s+/g, ' ').slice(0, 900) + '…\n');
}
