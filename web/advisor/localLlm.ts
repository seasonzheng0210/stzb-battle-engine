/**
 * 本机推理服务通道（免密钥）
 * ---------------------------------------------------------------------------
 * 浏览器 **不直连** 本机推理服务 —— 走 Vite 服务端的 `/api/llm`（见
 * `scripts/vite-plugin-local-llm.ts`）：端点探测、端口、模型全在服务端决定，
 * 前端只发同源请求，既没有 CORS/Origin 问题，也不需要用户填任何 key。
 *
 * 与 `createBrowserTransport` 平级：都实现 `AdvisorTransport`，所以
 * `scripts/advisor/llm.ts`（配将）和 `web/advisor/vision.ts`（识图）换一下
 * 传进来的 transport 就能用，不用改任何调用方。
 *
 * 服务没起来 → `fetchLocalLlmStatus().configured === false`，调用方照常降级。
 */
import {
  AdvisorError,
  assembleToolCalls,
  parseSSELine,
  toApiMessages,
  type AdvisorTransport,
  type ChatRequest,
  type StreamEvent,
  type ToolCallDelta,
} from './transport';

export interface LocalModelInfo {
  id: string;
  vision: boolean;
}

export interface LocalLlmStatus {
  configured: boolean;
  /** 通道类型：'workbuddy' = WorkBuddy 内置 VLM（零配置），其余为本机 llama.cpp/ollama 类 */
  provider?: string;
  endpoint: string;
  model: string;
  models: LocalModelInfo[];
  probed: { url: string; ok: boolean; error?: string }[];
  error?: string;
}

export const LOCAL_LLM_UNAVAILABLE: LocalLlmStatus = {
  configured: false,
  endpoint: '',
  model: '',
  models: [],
  probed: [],
  error: '本地通道不可用（可能跑在纯静态站点上，没有 /api/llm）',
};

/**
 * 问服务端：本机有没有可用的推理服务。
 * **任何失败都返回 `configured:false`** —— 这是「降级」，不是错误，不该打断配将。
 */
export async function fetchLocalLlmStatus(opts: { timeoutMs?: number; refresh?: boolean } = {}): Promise<LocalLlmStatus> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 3000);
  try {
    const res = await fetch(`/api/llm/status${opts.refresh ? '?refresh=1' : ''}`, { signal: ctrl.signal });
    if (!res.ok) return LOCAL_LLM_UNAVAILABLE;
    const j = (await res.json()) as LocalLlmStatus;
    return j && typeof j === 'object' ? j : LOCAL_LLM_UNAVAILABLE;
  } catch {
    return LOCAL_LLM_UNAVAILABLE;
  } finally {
    clearTimeout(timer);
  }
}

export interface LocalTransportOptions {
  /** 指定模型；不给就用服务端探测到的第一个 */
  model?: string;
}

/** 本机通道的传输层实现（流式 + 一次性补全） */
export function createLocalTransport(opts: LocalTransportOptions = {}): AdvisorTransport {
  const url = '/api/llm/chat';

  async function post(req: ChatRequest, stream: boolean, signal?: AbortSignal): Promise<Response> {
    let res: Response;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ...(opts.model ? { model: opts.model } : {}),
          messages: toApiMessages(req.messages),
          ...(req.tools.length
            ? {
                tools: req.tools.map((t) => ({
                  type: 'function',
                  function: { name: t.name, description: t.description, parameters: t.schema },
                })),
              }
            : {}),
          stream,
          ...(stream ? { stream_options: { include_usage: true } } : {}),
          ...(req.temperature === undefined ? {} : { temperature: req.temperature }),
        }),
        ...(signal ? { signal } : {}),
      });
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') throw e;
      throw new AdvisorError('network', `本地通道请求失败：${(e as Error)?.message ?? String(e)}`);
    }
    if (res.status === 503) {
      const j = (await res.json().catch(() => ({}))) as { message?: string };
      throw new AdvisorError('network', j.message || '本机没探测到可用的推理服务');
    }
    if (!res.ok) {
      const detail = (await res.text().catch(() => '')).slice(0, 300).replace(/\s+/g, ' ').trim();
      throw new AdvisorError('network', `本地通道返回 ${res.status}${detail ? `：${detail}` : ''}`);
    }
    return res;
  }

  return {
    async *chat(req, signal): AsyncIterable<StreamEvent> {
      const res = await post(req, true, signal);
      const reader = res.body?.getReader();
      if (!reader) throw new AdvisorError('format', '本地通道响应没有可读流');
      const dec = new TextDecoder();
      const deltas: ToolCallDelta[] = [];
      let buf = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split('\n');
        buf = lines.pop() ?? '';
        for (const line of lines) {
          const chunk = parseSSELine(line) as {
            choices?: Array<{ delta?: { content?: string; reasoning_content?: string; tool_calls?: ToolCallDelta[] } }>;
            usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
          } | null;
          if (!chunk) continue;
          const delta = chunk.choices?.[0]?.delta;
          if (typeof delta?.reasoning_content === 'string' && delta.reasoning_content)
            yield { type: 'reasoning', delta: delta.reasoning_content };
          if (typeof delta?.content === 'string' && delta.content) yield { type: 'text', delta: delta.content };
          if (Array.isArray(delta?.tool_calls)) deltas.push(...delta.tool_calls);
          if (chunk.usage)
            yield {
              type: 'usage',
              usage: {
                promptTokens: chunk.usage.prompt_tokens ?? 0,
                completionTokens: chunk.usage.completion_tokens ?? 0,
                totalTokens: chunk.usage.total_tokens ?? 0,
              },
            };
        }
      }
      if (deltas.length) yield { type: 'tool_calls', calls: assembleToolCalls(deltas) };
      yield { type: 'done' };
    },

    async once(req, signal) {
      const res = await post(req, false, signal);
      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string; reasoning_content?: string } }>;
      };
      const text = json?.choices?.[0]?.message?.content;
      if (typeof text !== 'string') throw new AdvisorError('format', '本地通道返回里没有 choices[0].message.content');
      return text;
    },
  };
}

/** 这个状态里挑一个能用的模型（给了偏好就优先偏好） */
export function pickLocalModel(s: LocalLlmStatus, prefer?: string): string | undefined {
  if (!s.configured) return undefined;
  if (prefer && s.models.some((m) => m.id === prefer)) return prefer;
  return s.model || s.models[0]?.id;
}

/**
 * **识图/结构化抽取专用**的模型选择。
 * WorkBuddy 内置通道默认的 `kinfra-office-agent` 在多图识图这种复杂任务上会把
 * 内部工具规划流（extract actions / 逐页 confidence 诊断）吐进正文——不是识图 JSON。
 * 该通道接受任意 model 名直通，所以识图一律指定大模型 `deepseek-v4.1-flash`。
 * 其他通道照旧（本机模型没有这个毛病，也没有别的可选）。
 */
export function pickVisionModel(s: LocalLlmStatus): string {
  if (s.provider === 'workbuddy') return 'deepseek-v4.1-flash';
  return pickLocalModel(s) ?? '';
}

/** 本地通道里有没有能看图的模型（截图识图要用） */
export function hasVisionModel(s: LocalLlmStatus): boolean {
  return s.configured && s.models.some((m) => m.vision);
}
