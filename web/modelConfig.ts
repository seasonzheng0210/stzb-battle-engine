/**
 * 大模型接入配置 · 预设表 + 连接测试（**纯逻辑，不碰 DOM / localStorage**）
 * ---------------------------------------------------------------------------
 * 从 `web/settings.ts` 抽出来的原因：设置弹窗那坨代码在模块顶层读 localStorage，
 * 在 node 里 import 就炸，纯逻辑没法单测。这里只依赖 `fetch`，可以直接测。
 *
 * 两件事：
 *   ① `MODEL_PRESETS` —— 常见 OpenAI 兼容服务商，用户不用记地址和模型名；
 *   ② `testModelConnection()` —— 「测试连接」按钮背后的真请求（8 token），
 *      把 401 / 404 / 跨域 / 超时 分开报，用户才知道下一步改什么。
 *
 * 安全：这里**不存任何 key**，预设只填 baseUrl + model。
 */

export interface ModelPreset {
  id: string;
  /** 下拉里显示的名字 */
  name: string;
  baseUrl: string;
  model: string;
  /** 小字备注（去哪拿 key） */
  hint?: string;
}

/**
 * 常见 OpenAI 兼容服务商预设。
 * **只填地址和模型，不碰密钥** —— 密钥必须用户自己填。
 */
export const MODEL_PRESETS: ModelPreset[] = [
  { id: 'deepseek', name: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat', hint: 'platform.deepseek.com' },
  { id: 'qwen', name: '通义千问（DashScope 兼容模式）', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus', hint: 'bailian.console.aliyun.com' },
  { id: 'kimi', name: 'Kimi 月之暗面', baseUrl: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-8k', hint: 'platform.moonshot.cn' },
  { id: 'zhipu', name: '智谱 GLM', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-flash', hint: 'open.bigmodel.cn' },
  { id: 'siliconflow', name: '硅基流动 SiliconFlow', baseUrl: 'https://api.siliconflow.cn/v1', model: 'Qwen/Qwen2.5-7B-Instruct', hint: 'cloud.siliconflow.cn' },
  { id: 'openai', name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  { id: 'ollama', name: '本机 ollama（localhost:11434）', baseUrl: 'http://127.0.0.1:11434/v1', model: 'qwen3:8b', hint: '本机服务，key 随便填' },
];

/** 去掉末尾斜杠，用于地址比对 */
export function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

/** 按接口地址找回预设（认不出就返回 null = 自定义） */
export function matchPreset(baseUrl: string): ModelPreset | null {
  const norm = normalizeBaseUrl(baseUrl).toLowerCase();
  if (!norm) return null;
  return MODEL_PRESETS.find((p) => normalizeBaseUrl(p.baseUrl).toLowerCase() === norm) ?? null;
}

export type ModelTestKind = 'ok' | 'auth' | 'notfound' | 'quota' | 'cors' | 'network' | 'nomodel' | 'format';

export interface ModelTestResult {
  ok: boolean;
  /** 分类：界面据此给不同的下一步提示 */
  kind: ModelTestKind;
  /** 耗时（毫秒） */
  ms: number;
  /** 给用户看的一句话（成功时是模型回的内容摘要） */
  message: string;
}

/**
 * 「测试连接」—— 真发一个**最小**请求（8 个 token），验四件事：
 * 地址对不对、密钥有效没、模型名存在、浏览器能不能跨域打过去。
 *
 * 这一步必须在配将之前能做：否则用户点「配将」等 40 秒，最后只得到一句
 * 「服务端返回 401」，根本不知道错在哪。
 */
export async function testModelConnection(
  cfg: { baseUrl: string; model: string; key: string },
  timeoutMs = 20_000,
): Promise<ModelTestResult> {
  const t0 = Date.now();
  const base = normalizeBaseUrl(cfg.baseUrl);
  if (!base || !cfg.model) {
    return { ok: false, kind: 'nomodel', ms: 0, message: '接口地址或模型还没填' };
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${cfg.key}` },
      // 必须带 system（各家对空 system 的容忍度不同，且这是本项目的调用约定）
      body: JSON.stringify({
        model: cfg.model,
        messages: [
          { role: 'system', content: '你是连通性测试助手，只回复用户要求的两个字。' },
          { role: 'user', content: '回复：OK' },
        ],
        stream: false,
        max_tokens: 8,
        temperature: 0,
      }),
      signal: ctrl.signal,
    });
  } catch (e) {
    clearTimeout(timer);
    const ms = Date.now() - t0;
    if ((e as Error)?.name === 'AbortError') {
      return { ok: false, kind: 'network', ms, message: `超过 ${Math.round(timeoutMs / 1000)} 秒没响应（地址不通或服务太慢）` };
    }
    return {
      ok: false,
      kind: 'cors',
      ms,
      message: `请求没发出去：${(e as Error)?.message ?? String(e)}（多半是这个地址不允许浏览器直连 / 跨域）`,
    };
  }
  clearTimeout(timer);
  const ms = Date.now() - t0;

  if (res.ok) {
    let text = '';
    try {
      const j = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      text = (j.choices?.[0]?.message?.content ?? '').trim();
    } catch {
      return { ok: false, kind: 'format', ms, message: '返回的不是合法 JSON（地址可能指向了别的服务）' };
    }
    return { ok: true, kind: 'ok', ms, message: text ? `连通，模型回了「${text.slice(0, 20)}」` : '连通（模型没回内容，但接口正常）' };
  }

  const detail = (await res.text().catch(() => '')).slice(0, 200).replace(/\s+/g, ' ').trim();
  const tail = detail ? `：${detail}` : '';
  if (res.status === 401 || res.status === 403) {
    return { ok: false, kind: 'auth', ms, message: `密钥无效或没权限（${res.status}）${tail}` };
  }
  if (res.status === 404) {
    return { ok: false, kind: 'notfound', ms, message: `404 —— 接口地址不对（多数要带 /v1），或模型名不存在${tail}` };
  }
  if (res.status === 429) {
    return { ok: false, kind: 'quota', ms, message: `限流或余额不足（429）${tail}` };
  }
  if (res.status === 400 && /model/i.test(detail)) {
    return { ok: false, kind: 'notfound', ms, message: `模型名不对（400）${tail}` };
  }
  return { ok: false, kind: 'network', ms, message: `服务端返回 ${res.status} ${res.statusText}${tail}` };
}
