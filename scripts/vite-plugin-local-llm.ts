/**
 * Vite 插件：`/api/llm` —— **模型通道的服务端代理**
 * ---------------------------------------------------------------------------
 * 两个 provider，前端只看 `configured`，不关心背后是谁：
 *
 *  ① **`workbuddy`（默认通道，零配置）** —— WorkBuddy 桌面端在本机开了一个 VLM 入口
 *     （`WORKBUDDY_VLM_CHAT_URL`，实测 `http://127.0.0.1:13136/skills/vlm/chat`，模型
 *     `kinfra-office-agent`），鉴权靠同进程环境里的
 *     `WORKBUDDY_VLM_AUTH_TOKEN` + `WORKBUDDY_VLM_CONTEXT`（`x-workbuddy-mcp-context` 头）。
 *     ⇒ 用户在 WorkBuddy 里 `npm run web`，**不用填任何 key 就能识图**。
 *     ⚠️ 这两个值**只在服务端使用**，绝不下发浏览器；从普通终端起 vite 时环境里没有，自动回退。
 *
 *  ② `local` —— 用户自己机器上的 llama.cpp / ollama / LM Studio（OpenAI 兼容），
 *     需要 `web/data/local-llm.json` 写 `{"enabled": true}` 或设 `STZB_LOCAL_LLM_URL` 才启用。
 *
 * 为什么必须有这一层：浏览器直连会撞 CORS/Origin，而且把 token 放进前端等于把钥匙挂在门上。
 *
 * 接口：
 *   GET  /api/llm/status            → { configured, provider, endpoint, model, models:[{id,vision}], probed:[…] }
 *   POST /api/llm/chat              → 转发 /v1/chat/completions（stream 时原样透传 SSE）
 *
 * ⚠️ WorkBuddy 那个上游**只支持流式**（非流式直接回 400 `Non-stream chat request is currently
 *    not supported`），所以对上游一律带 `stream:true`；前端要非流式时由这里把 SSE 聚合成
 *    一个标准 `chat.completion` 返回 —— `recognizeBox` 走的正是非流式的 `once()`。
 */
import type { Plugin } from 'vite';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';

/** 默认探测顺序：8080 = llama.cpp server 默认端口，11434 = ollama，1234 = LM Studio */
export const DEFAULT_ENDPOINTS = [
  'http://127.0.0.1:8080',
  'http://127.0.0.1:11434',
  'http://127.0.0.1:1234',
];

/** 单个端点探测超时（毫秒）—— 本机服务，1.2s 足够 */
const PROBE_TIMEOUT_MS = 1200;
/** 状态缓存时长（毫秒）—— 避免每次配将都重探一遍 */
const STATUS_TTL_MS = 10_000;

export interface LocalModelInfo {
  id: string;
  /** 是否支持图片输入（截图识图需要） */
  vision: boolean;
}

export interface LocalLlmStatus {
  configured: boolean;
  /** 背后是谁：`workbuddy` = 桌面端内置 VLM（零配置）；`local` = 用户自己的推理服务 */
  provider?: 'workbuddy' | 'local';
  endpoint: string;
  model: string;
  models: LocalModelInfo[];
  /** 逐个候选的探测结果（给前端「为什么没配上」用） */
  probed: { url: string; ok: boolean; error?: string }[];
  error?: string;
}

// ── WorkBuddy 内置 VLM（默认通道） ─────────────────────────────────────────
/*
 * 桌面端把入口和凭据放在进程环境里，vite 是它的子进程所以直接继承：
 *   WORKBUDDY_VLM_CHAT_URL     http://127.0.0.1:13136/skills/vlm/chat
 *   WORKBUDDY_VLM_MODEL        kinfra-office-agent
 *   WORKBUDDY_VLM_AUTH_TOKEN   Authorization: Bearer <token>
 *   WORKBUDDY_VLM_CONTEXT      x-workbuddy-mcp-context: <session jwt>
 *
 * 这组值**只在服务端用**。前端的 `/api/llm/status` 只回 `provider/model/vision`。
 * 从普通终端（没有 WorkBuddy 环境）起 vite 时缺这三个值 → 自动回退到 `local` 分支。
 */
const wbUrl = (): string => process.env.WORKBUDDY_VLM_CHAT_URL?.trim() ?? '';
const wbToken = (): string => process.env.WORKBUDDY_VLM_AUTH_TOKEN?.trim() ?? '';
const wbContext = (): string => process.env.WORKBUDDY_VLM_CONTEXT?.trim() ?? '';
const wbModel = (): string => process.env.WORKBUDDY_VLM_MODEL?.trim() || 'kinfra-office-agent';

/** 三件套齐了才算可用（url + token + context，缺一个就 401） */
export function workbuddyReady(): boolean {
  return !!(wbUrl() && wbToken() && wbContext());
}

export function workbuddyStatus(): LocalLlmStatus {
  const model = wbModel();
  return {
    configured: true,
    provider: 'workbuddy',
    endpoint: 'WorkBuddy 内置 VLM',
    model,
    models: [{ id: model, vision: true }],
    probed: [],
  };
}

/** 把上游 SSE 正文聚合成一个 OpenAI 非流式响应 */
export function aggregateSse(text: string, model: string): Record<string, unknown> {
  let content = '';
  let finish = 'stop';
  let usage: unknown = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line.startsWith('data:')) continue; // `: heartbeat` 之类直接跳过
    const data = line.slice(5).trim();
    if (!data || data === '[DONE]') continue;
    try {
      const j = JSON.parse(data) as {
        choices?: Array<{ delta?: { content?: string }; finish_reason?: string }>;
        usage?: unknown;
      };
      content += j.choices?.[0]?.delta?.content ?? '';
      if (j.choices?.[0]?.finish_reason) finish = j.choices[0].finish_reason;
      if (j.usage) usage = j.usage;
    } catch {
      /* 坏行跳过，别因为一行把整轮结果丢了 */
    }
  }
  return {
    object: 'chat.completion',
    model,
    choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: finish }],
    ...(usage ? { usage } : {}),
  };
}

interface LocalLlmConfig {
  /**
   * 是否启用本地通道。**默认关闭**（缺省 = 关）。
   * 2026-10-27 用户决定改用云端自填 key，本地通道先关着；要用就设 `"enabled": true`。
   */
  enabled?: boolean;
  endpoint?: string;
  model?: string;
  /** 显式指定支持识图（模型 id 认不出来时由用户拍板） */
  vision?: boolean;
  /** 额外候选端点（会插到默认列表前面） */
  endpoints?: string[];
  /**
   * 关掉「思考模式」（默认 true = 关）。
   * Qwen3 这类模型默认会先吐一大段 reasoning 再给答案 —— 我们要的是**结构化 JSON**，
   * 思考过程既拖慢（本地 8B 上能翻几倍）又容易把 `content` 挤空，所以默认关掉。
   */
  disableThinking?: boolean;
}

/** 模型 id 看着像多模态的（llama.cpp 的模型元信息里没有这个字段，只能按名字认） */
const VISION_HINT = /vl|vision|llava|minicpm|internvl|gemma-?3|qwen2\.5-?vl|qwen3-?vl/i;

export function looksLikeVisionModel(id: string): boolean {
  return VISION_HINT.test(id);
}

// ── 配置读取 ──────────────────────────────────────────────────────────────

/** 本机配置文件路径（不提交，见 .gitignore） */
function configPath(root: string): string {
  return path.join(root, 'web', 'data', 'local-llm.json');
}

function readConfig(root: string): LocalLlmConfig {
  const p = configPath(root);
  if (!existsSync(p)) return {};
  try {
    const j = JSON.parse(readFileSync(p, 'utf8')) as LocalLlmConfig;
    return j && typeof j === 'object' ? j : {};
  } catch {
    return {};
  }
}

/**
 * 候选端点列表：环境变量 > 配置文件 > 默认值
 *
 * ★ **配置文件显式写了端点时，不再回退到默认端口**（2026-10-29）。
 *
 * 为什么改（原来是无条件把 `DEFAULT_ENDPOINTS` 追加在后面，实测踩到）：
 *   测试 `tests/local_llm_plugin.test.ts` 用「一个没人监听的端口 + enabled:true」
 *   断言 `configured === false`。可**开发机/CI 上 8080 常常有东西在听**
 *   （本机沙箱：一个模型代理；用户机上可能是 llama.cpp / ollama / 别的服务）——
 *   于是默认端口探测成功，`configured` 变 true，**测试红，而且红得毫无道理**：
 *   用户明明说「只连 59991」，却被判成「本地有可用模型」。
 *
 *   语义上也该这样：**显式指定 = 我只信我指定的那一个**。
 *   回退默认端口是「没写端点时」的便利行为，不该覆盖显式配置。
 *   （`STZB_LOCAL_LLM_URL` 环境变量本来就是这个语义，配置现在对齐它。）
 */
function candidateEndpoints(cfg: LocalLlmConfig): string[] {
  const envUrl = process.env.STZB_LOCAL_LLM_URL?.trim();
  if (envUrl) return [envUrl.replace(/\/+$/, '')];
  const out: string[] = [];
  if (cfg.endpoint) out.push(cfg.endpoint.replace(/\/+$/, ''));
  for (const e of cfg.endpoints ?? []) out.push(e.replace(/\/+$/, ''));
  // 显式写了端点 → 只探这些；没写 → 才用默认端口列表兜底
  if (out.length) return out;
  for (const e of DEFAULT_ENDPOINTS) if (!out.includes(e)) out.push(e);
  return out;
}

// ── 探测 ──────────────────────────────────────────────────────────────────

async function probeOne(base: string): Promise<{ ok: boolean; models: LocalModelInfo[]; error?: string }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), PROBE_TIMEOUT_MS);
  try {
    const res = await fetch(`${base}/v1/models`, { signal: ctrl.signal });
    if (!res.ok) return { ok: false, models: [], error: `HTTP ${res.status}` };
    const json = (await res.json()) as { data?: Array<{ id?: string }> };
    const models = (json.data ?? [])
      .map((m) => String(m.id ?? ''))
      .filter(Boolean)
      .map((id) => ({ id, vision: looksLikeVisionModel(id) }));
    return { ok: true, models };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, models: [], error: msg.slice(0, 80) };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 探测本机推理服务（导出是为了能被测试钉住「默认关闭」这个行为）。
 * `root` 是仓库根，用来找 `web/data/local-llm.json`。
 */
export async function probeLocalLlm(root: string): Promise<LocalLlmStatus> {
  const cfg = readConfig(root);
  /**
   * 优先级：**显式指定 > WorkBuddy 内置 > 默认端口探测**。
   * 显式指定 = `STZB_LOCAL_LLM_URL` 或配置里写了 `endpoint`（用户说「只连我这一台」就别偷偷换）。
   * 都没显式指定时才用 WorkBuddy 内置通道 —— 那是零配置的那个。
   */
  const localExplicit = !!process.env.STZB_LOCAL_LLM_URL?.trim() || !!cfg.endpoint?.trim();
  if (!localExplicit && workbuddyReady()) return workbuddyStatus();
  // **默认关闭**：不探测、不请求本机任何端口。
  // 想启用：`web/data/local-llm.json` 写 {"enabled": true}，或设 STZB_LOCAL_LLM_URL。
  if (!process.env.STZB_LOCAL_LLM_URL?.trim() && cfg.enabled !== true) {
    return {
      configured: false,
      endpoint: '',
      model: '',
      models: [],
      probed: [],
      error: '没有可用模型通道：WorkBuddy 内置 VLM 未启用（需要在 WorkBuddy 里启动本页），本机推理服务也没开（web/data/local-llm.json 设 {"enabled": true}）',
    };
  }
  const candidates = candidateEndpoints(cfg);
  const probed: LocalLlmStatus['probed'] = [];
  for (const url of candidates) {
    const r = await probeOne(url);
    probed.push({ url, ok: r.ok, ...(r.error ? { error: r.error } : {}) });
    if (!r.ok) continue;
    // 第一个通的就用它；模型优先级：配置 / 环境变量指定的 > 第一个
    const want = process.env.STZB_LOCAL_LLM_MODEL?.trim() || cfg.model?.trim();
    const models = r.models.map((m) => ({ ...m, vision: cfg.vision ?? m.vision }));
    const model = (want && models.some((m) => m.id === want) ? want : '') || models[0]?.id || want || '';
    return { configured: true, endpoint: url, model, models, probed };
  }
  return {
    configured: false,
    endpoint: '',
    model: '',
    models: [],
    probed,
    error: '本机没探测到可用的推理服务（llama.cpp / ollama / LM Studio）',
  };
}

// ── 插件 ──────────────────────────────────────────────────────────────────

export function localLlmPlugin(root = process.cwd()): Plugin {
  let cached: { at: number; status: LocalLlmStatus } | null = null;

  async function status(force: boolean): Promise<LocalLlmStatus> {
    if (!force && cached && Date.now() - cached.at < STATUS_TTL_MS) return cached.status;
    const s = await probeLocalLlm(root);
    cached = { at: Date.now(), status: s };
    return s;
  }

  function readBody(req: import('node:http').IncomingMessage): Promise<string> {
    return new Promise((resolve, reject) => {
      let buf = '';
      req.on('data', (c) => {
        buf += c;
        if (buf.length > 8 * 1024 * 1024) reject(new Error('请求体过大'));
      });
      req.on('end', () => resolve(buf));
      req.on('error', reject);
    });
  }

  return {
    name: 'stzb-local-llm',
    configureServer(server) {
      // 启动时打一行，省得用户猜「到底走哪个通道」。**只打通道名和模型，绝不碰 token。**
      server.config.logger.info(
        workbuddyReady()
          ? `[stzb] 模型通道：WorkBuddy 内置 VLM（${wbModel()}，零配置，可识图）`
          : '[stzb] 模型通道：WorkBuddy 内置 VLM 不可用（不在 WorkBuddy 环境里 / 未开），回退到本机推理服务',
      );
      server.middlewares.use('/api/llm/status', (req, res) => {
        const url = new URL(req.url ?? '', 'http://localhost');
        void status(url.searchParams.get('refresh') === '1').then((s) => {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(s));
        });
      });
      server.middlewares.use('/api/llm/chat', async (req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'method-not-allowed' }));
          return;
        }
        const s = await status(false);
        if (!s.configured) {
          res.statusCode = 503;
          res.end(JSON.stringify({ error: 'no-local-llm', message: s.error ?? '' }));
          return;
        }
        let payload: Record<string, unknown>;
        try {
          payload = JSON.parse(await readBody(req)) as Record<string, unknown>;
        } catch {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: 'bad-json' }));
          return;
        }

        // ── provider: workbuddy ──（上游只吃流式，非流式请求由这里聚合）
        if (s.provider === 'workbuddy') {
          const model = (typeof payload.model === 'string' && payload.model) || wbModel();
          // ⚠️ 必须 stream:true —— 上游对非流式直接回 400
          const upstreamBody = { ...payload, model, stream: true, stream_options: { include_usage: true } };
          let up: Response;
          try {
            up = await fetch(wbUrl(), {
              method: 'POST',
              headers: {
                'content-type': 'application/json',
                'x-workbuddy-mcp-context': wbContext(),
                authorization: `Bearer ${wbToken()}`,
              },
              body: JSON.stringify(upstreamBody),
            });
          } catch (e) {
            res.statusCode = 502;
            res.end(JSON.stringify({ error: 'workbuddy-failed', message: (e as Error)?.message ?? String(e) }));
            return;
          }
          if (!up.ok || !up.body) {
            const detail = await up.text().catch(() => '');
            res.statusCode = up.status || 502;
            // 401 多半是 WorkBuddy 重启后 token 轮换：说清楚，别让用户以为是页面坏了
            res.end(
              detail ||
                JSON.stringify({ error: 'workbuddy-error', status: up.status, hint: up.status === 401 ? 'WorkBuddy 的会话凭据过期了，重启本页（或重启 npm run web）' : '' }),
            );
            return;
          }
          if (payload.stream) {
            res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache');
            res.statusCode = 200;
            Readable.fromWeb(up.body as never).pipe(res);
            return;
          }
          // 非流式：把 SSE 聚合成标准 chat.completion（recognizeBox 走的是这条）
          const text = await up.text();
          res.statusCode = 200;
          res.end(JSON.stringify(aggregateSse(text, model)));
          return;
        }

        // 端点 / 模型由**服务端**决定：浏览器既不碰地址也不碰端口，天然免密钥
        const cfg = readConfig(root);
        const baseBody = {
          ...payload,
          model: (typeof payload.model === 'string' && payload.model) || s.model,
        };
        // 关思考：llama.cpp 认 `chat_template_kwargs`；ollama 之类的兼容层不认会 400，
        // 所以先带、400 再剥掉重试一次（见下方 retry）。
        const withNoThinking =
          cfg.disableThinking === false
            ? baseBody
            : { ...baseBody, chat_template_kwargs: { ...((payload.chat_template_kwargs as object) ?? {}), enable_thinking: false } };

        const call = async (bodyObj: unknown): Promise<Response> =>
          fetch(`${s.endpoint}/v1/chat/completions`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', authorization: 'Bearer no-key' },
            body: JSON.stringify(bodyObj),
          });

        let upstream: Response;
        try {
          upstream = await call(withNoThinking);
          if (upstream.status === 400 && cfg.disableThinking !== false) {
            const probe = await upstream.text().catch(() => '');
            if (/chat_template_kwargs|enable_thinking|unknown|invalid/i.test(probe)) upstream = await call(baseBody);
            else {
              // 不是字段问题：把原文还回去，走下面的统一错误分支
              res.statusCode = 400;
              res.end(probe || JSON.stringify({ error: 'upstream-400' }));
              return;
            }
          }
        } catch (e) {
          res.statusCode = 502;
          res.end(JSON.stringify({ error: 'upstream-failed', message: (e as Error)?.message ?? String(e) }));
          return;
        }
        if (!upstream.ok || !upstream.body) {
          const detail = await upstream.text().catch(() => '');
          res.statusCode = upstream.status || 502;
          res.end(detail || JSON.stringify({ error: 'upstream-error', status: upstream.status }));
          return;
        }
        if (payload.stream) {
          res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache');
          res.statusCode = 200;
          Readable.fromWeb(upstream.body as never).pipe(res);
          return;
        }
        const text = await upstream.text();
        res.statusCode = 200;
        res.end(text);
      });
    },
    configurePreviewServer(server) {
      // 打包预览态同样可用（文档明令：preview 也要能跑）
      server.middlewares.use('/api/llm/status', (req, res) => {
        void status(false).then((s) => {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(s));
        });
      });
    },
  };
}
