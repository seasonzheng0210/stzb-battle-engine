/**
 * 攻略知识库检索 CLI（P1）
 * ---------------------------------------------------------------------------
 * 用法：
 *   node scripts/guides/kb_query.mjs "流氓队怎么组"
 *   node scripts/guides/kb_query.mjs "关羽带什么战法" --type=hero,skill
 *   node scripts/guides/kb_query.mjs "法刀" --json
 *   node scripts/guides/kb_query.mjs "张机" -n 3
 */
import { KnowledgeBase, loadKb } from './kb_search.mjs';

const args = process.argv.slice(2);
const flags = new Map();
const qParts = [];
for (const a of args) {
  if (a.startsWith('--')) {
    const [k, v] = a.slice(2).split('=');
    flags.set(k, v ?? '1');
  } else if (/^-[a-z]$/.test(a)) {
    flags.set(a.slice(1), '1');
  } else {
    qParts.push(a);
  }
}
const QUERY = qParts.join(' ').trim();
const TOPN = Number(flags.get('n') ?? 5);
const TYPES = (flags.get('type') ?? '').split(',').filter(Boolean);
const AS_JSON = flags.has('json');

if (!QUERY) {
  console.error('用法: node scripts/guides/kb_query.mjs "问题" [--type=hero,skill] [-n 5] [--json]');
  process.exit(1);
}

const kb = new KnowledgeBase(loadKb());
const r = kb.search(QUERY, { top: TOPN, types: TYPES });

const TYPE_ICON = { system: '体系', hero: '武将', lineup: '队伍', skill: '战法', mechanic: '机制', scene: '剧本' };

if (AS_JSON) {
  console.log(
    JSON.stringify(
      {
        query: r.query,
        normalized: r.normalized,
        aliasApplied: r.aliasApplied,
        matched: r.matched,
        total: r.total,
        hits: r.hits.map(({ card, score }) => ({
          id: card.id,
          type: card.type,
          name: card.name,
          score,
          text: card.text,
          fields: card.fields,
          evidence: card.evidence,
        })),
      },
      null,
      1,
    ),
  );
} else {
  console.log(`查询：${r.query}${r.aliasApplied.length ? `　（归一：${r.aliasApplied.join('，')}）` : ''}`);
  console.log(`命中 ${r.matched} / ${r.total} 张卡，top${r.hits.length}：`);
  console.log('');
  for (const [i, { card, score }] of r.hits.entries()) {
    console.log(`${i + 1}. [${TYPE_ICON[card.type]}] ${card.name}　${score.toFixed(2)}　(${card.id})`);
    console.log(`   ${card.text.slice(0, 300)}${card.text.length > 300 ? '…' : ''}`);
    for (const e of card.evidence.slice(0, 2)) {
      console.log(`   · 来源[${e.source}] ${e.title || '(无标题)'}`);
      console.log(`     ${e.snippet.slice(0, 120)}`);
      if (e.url) console.log(`     ${e.url}`);
    }
    console.log('');
  }
  if (!r.hits.length) console.log('（语料里没有，不编）');
}
