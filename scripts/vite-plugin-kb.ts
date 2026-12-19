/**
 * Vite 插件：`/api/kb` —— 攻略实体卡检索（P2）
 * ---------------------------------------------------------------------------
 * 与 `/api/knowledge`（rate-rag，Python）的区别：
 *   · `/api/knowledge` 检索的是**战法/赛季文档**（玩家常问的机制细节）
 *   · `/api/kb` 检索的是**攻略沉淀卡**（体系 24 / 武将 137 / 队伍 87 / 战法 282 /
 *     机制 mechanic / 剧本 scene）—— 后两类由知乎 GLavcc 攻略蒸馏而来，见
 *     `docs/攻略知识体系大纲.md`；其中 mechanic 卡带 `authority: engine-first`，
 *     规则真值取自引擎 `statusCatalog.ts`，与攻略说法冲突时以引擎为准
 *     —— 每张卡自带原文证据（标题 + URL + 原句），回答能点回去核对
 *
 * 为什么走服务端：卡库 1.4 MB，浏览器全量下载 + 建索引会拖慢首屏；
 * 检索本身是纯 JS（零依赖 BM25），服务端跑一次不到 20ms。
 *
 * 行为：
 *   GET /api/kb?q=<问题>&top=N&type=hero,skill
 *   → { hits: [...], source: 'cards' | 'missing' | 'empty' }
 *
 * 降级：cards.json 还没生成（没跑过 `npm run kb:build`）→ 返回空数组，
 * 前端明说「还没建卡库」，**不静默伪造**。
 */
import type { Plugin } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { KnowledgeBase, type KbDb, type KbResult } from './guides/kb_search.mjs';

const CARDS = (root = process.cwd()) => path.join(root, 'web/data/guides/cards.json');

let cached: { kb: KnowledgeBase; mtimeMs: number } | null = null;

function getKb(): KnowledgeBase | null {
  const p = CARDS();
  if (!fs.existsSync(p)) return null;
  const mtimeMs = fs.statSync(p).mtimeMs;
  if (cached && cached.mtimeMs === mtimeMs) return cached.kb;
  const db = JSON.parse(fs.readFileSync(p, 'utf8')) as KbDb;
  cached = { kb: new KnowledgeBase(db), mtimeMs };
  return cached.kb;
}

function serve(req: any, res: any): void {
  const url = new URL(req.url ?? '', 'http://localhost');
  const q = (url.searchParams.get('q') ?? '').trim();
  const top = Number(url.searchParams.get('top') ?? 5) || 5;
  const types = (url.searchParams.get('type') ?? '').split(',').filter(Boolean);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (!q) {
    res.end(JSON.stringify({ hits: [], source: 'empty' }));
    return;
  }
  const kb = getKb();
  if (!kb) {
    res.end(JSON.stringify({ hits: [], source: 'missing', hint: '先跑 npm run kb:build 生成 cards.json' }));
    return;
  }
  const r = kb.search(q, { top, types }) as KbResult;
  res.end(
    JSON.stringify({
      source: 'cards',
      query: r.query,
      normalized: r.normalized,
      aliasApplied: r.aliasApplied,
      matched: r.matched,
      total: r.total,
      hits: r.hits.map(({ card, score }) => ({
        id: card.id,
        type: card.type,
        name: card.name,
        aliases: card.aliases,
        score,
        text: card.text,
        fields: card.fields,
        evidence: card.evidence,
      })),
    }),
  );
}

export function kbApiPlugin(): Plugin {
  return {
    name: 'stzb-kb-api',
    configureServer(server) {
      server.middlewares.use('/api/kb', serve);
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/kb', serve);
    },
  };
}
