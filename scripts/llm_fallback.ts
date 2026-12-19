/**
 * LLM 补链通道（`--llm-fallback` 时由 plan_agent 调用）
 * ---------------------------------------------------------------------------
 * 职责边界（用户 2026-11-12 口径「LLM 和知识库相互联动」的落地）：
 *   语料写了下替链 → 确定性命中（matchHero / from 顺序），LLM 不参与；
 *   语料**没写**下替链 → LLM 才出场：从 box 白名单里推替补 + 给理由，
 *   然后全部过确定性关卡（兵种/距离/冲突闸 + 引擎实测）——打不过现方案就不采纳。
 *
 * 通道：WorkBuddy 桌面端在本机开的 VLM 入口（环境变量三件套），与
 * `scripts/vite-plugin-local-llm.ts` 同源。CLI（tsx）作为 WorkBuddy 子进程直接继承。
 *
 * 铁律：LLM 只产「想法」（推荐哪个将 + 理由），**不产数字**——
 *       推荐必须过 plan_system --force 真跑评分，打不过现方案就不采纳。
 */
import { readFileSync } from 'node:fs';

const wbUrl = (): string => process.env.WORKBUDDY_VLM_CHAT_URL?.trim() ?? '';
const wbToken = (): string => process.env.WORKBUDDY_VLM_AUTH_TOKEN?.trim() ?? '';
const wbContext = (): string => process.env.WORKBUDDY_VLM_CONTEXT?.trim() ?? '';
const wbModel = (): string => process.env.WORKBUDDY_VLM_MODEL?.trim() || 'kinfra-office-agent';

/** 三件套齐了才可用（url + token + context，缺一个就 401） */
export function llmAvailable(): boolean {
  return !!(wbUrl() && wbToken() && wbContext());
}

export function llmChannelLabel(): string {
  return `WorkBuddy 内置模型（${wbModel()}）`;
}

/** 把上游 SSE 正文聚合成纯文本（跳过 heartbeat / [DONE] / 坏行） */
function aggregateSse(text: string): string {
  let content = '';
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line.startsWith('data:')) continue;
    const data = line.slice(5).trim();
    if (!data || data === '[DONE]') continue;
    try {
      const j = JSON.parse(data) as { choices?: Array<{ delta?: { content?: string } }> };
      content += j.choices?.[0]?.delta?.content ?? '';
    } catch {
      /* 坏行跳过 */
    }
  }
  return content;
}

/** 把 ```json 围栏剥掉，抠出第一个 {...} */
function extractJson(text: string): unknown | null {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(text);
  const body = fenced ? fenced[1] : text;
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(body.slice(start, end + 1));
  } catch {
    return null;
  }
}

export interface LlmChatOpts {
  timeoutMs?: number;
}

/** 单轮补全：失败/超时返回 null（调用方降级为「这轮没有 LLM」，绝不抛错打断主流程） */
export async function llmChat(system: string, user: string, opts: LlmChatOpts = {}): Promise<string | null> {
  if (!llmAvailable()) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 120_000);
  try {
    // 上游只支持流式 → 强制 stream:true，由这里聚合
    const res = await fetch(wbUrl(), {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-workbuddy-mcp-context': wbContext(),
        authorization: `Bearer ${wbToken()}`,
      },
      body: JSON.stringify({
        model: wbModel(),
        stream: true,
        temperature: 0,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
      signal: ctrl.signal,
    });
    if (!res.ok || !res.body) return null;
    const text = await res.text();
    return aggregateSse(text) || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** 解析 LLM 回复里的 JSON（容错：围栏 / 前后杂文字） */
export function llmJson<T>(text: string | null): T | null {
  if (!text) return null;
  return extractJson(text) as T | null;
}

/** 读一个文本文件（给提示词引用语料证据用） */
export function readText(p: string): string {
  try {
    return readFileSync(p, 'utf8');
  } catch {
    return '';
  }
}
