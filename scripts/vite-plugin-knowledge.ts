/**
 * Vite 插件：`/api/knowledge` —— 把 rate-rag 检索暴露给前端
 * ---------------------------------------------------------------------------
 * 为什么需要它：浏览器里不能 import `node:child_process`（vite build 会报
 * "not exported by __vite-browser-external"），而 rate-rag 是 Python 脚本。
 * 所以检索必须由**服务端**跑，前端只发 fetch。
 *
 * 行为：
 *   GET /api/knowledge?q=<检索式>&topk=N
 *   → { hits: KnowledgeHit[], source: 'rate-rag' | 'unavailable' }
 *
 * 降级：找不到 rate-rag 目录 / Python / 脚本执行失败 → 返回 `{ hits: [] }`，
 * 前端静默不显示知识区（**不影响配将主流程**）。
 */
import type { Plugin } from 'vite';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const RATE_RAG_DIR = process.env.RATE_RAG_DIR
  ?? path.join(os.homedir(), '.workbuddy', 'skills', 'rate-rag');
const RETRIEVE = path.join(RATE_RAG_DIR, 'scripts', 'retrieve.py');
const PY_CANDIDATES = [
  process.env.RATE_RAG_PYTHON,
  path.join(os.homedir(), '.workbuddy', 'binaries', 'python', 'envs', 'xhs-rag', 'Scripts', 'python.exe'),
  'python',
  'python3',
].filter(Boolean) as string[];

interface RawHit {
  score?: number;
  confidence?: string;
  meta?: { type?: string; name?: string; section?: string; source?: string };
  text?: string;
  /** 便捷字段（与 KnowledgeHit 对齐） */
  type?: string;
}

export function knowledgeApiPlugin(): Plugin {
  return {
    name: 'stzb-knowledge-api',
    configureServer(server) {
      server.middlewares.use('/api/knowledge', (req, res) => {
        const url = new URL(req.url ?? '', 'http://localhost');
        const q = url.searchParams.get('q') ?? '';
        const topk = Number(url.searchParams.get('topk') ?? 4) || 4;
        const wantType = url.searchParams.get('type') ?? '';
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        if (!q) {
          res.end(JSON.stringify({ hits: [], source: 'empty' }));
          return;
        }
        let hits = runRetrieve(q, topk);
        // 类型过滤（实测：BM25 词面匹配下 skill 的得分天然压过 guide，
        // 用 type=guide 单独捞一遍攻略）
        if (wantType) {
          const wider = runRetrieve(q, Math.max(topk * 3, 12));
          hits = wider.filter((h) => h.type === wantType).slice(0, topk);
        }
        res.end(JSON.stringify({ hits, source: hits.length ? 'rate-rag' : 'unavailable' }));
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/knowledge', (req, res) => {
        const url = new URL(req.url ?? '', 'http://localhost');
        const q = url.searchParams.get('q') ?? '';
        const topk = Number(url.searchParams.get('topk') ?? 4) || 4;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ hits: q ? runRetrieve(q, topk) : [], source: 'preview' }));
      });
    },
  };
}

function runRetrieve(q: string, topk: number): RawHit[] {
  if (!existsSync(RETRIEVE)) return [];
  for (const py of PY_CANDIDATES) {
    try {
      const r = spawnSync(py, [RETRIEVE, q, '--topk', String(topk)], {
        encoding: 'utf8',
        timeout: 25000,
        windowsHide: true,
        // ★ 兜底：本机 shell 有 PYTHONUTF8=1（所以手动复现不出来），
        //   但 vite 是**开机自启服务**、环境里没这两个变量 → Python 按 cp936
        //   输出中文，Node 按 utf8 解码 = 整片乱码（用户报的「攻略依据乱码」）。
        //   治本在 retrieve.py 里 reconfigure，这里再钉一层防止换脚本时复发。
        env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' },
      });
      if (r.status !== 0 || typeof r.stdout !== 'string') continue;
      const arr = JSON.parse(r.stdout) as RawHit[];
      return arr.map((x) => ({
        score: Number(x.score ?? 0),
        confidence: String(x.confidence ?? 'guess'),
        type: String(x.meta?.type ?? ''),
        name: String(x.meta?.name ?? ''),
        section: x.meta?.section ? String(x.meta.section) : undefined,
        source: x.meta?.source ? String(x.meta.source) : undefined,
        text: String(x.text ?? ''),
      }));
    } catch {
      continue;
    }
  }
  return [];
}
