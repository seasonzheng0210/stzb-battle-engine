/**
 * 大模型配置：预设表 + 「测试连接」的错误分类
 * ---------------------------------------------------------------------------
 * 这两块是**用户配错时唯一的指路牌**：
 *   · 预设：不用记 `https://dashscope.aliyuncs.com/compatible-mode/v1` 这种地址；
 *   · 测试连接：401 / 404 / 跨域 / 超时 必须分开报，否则用户只知道"用不了"。
 *
 * 用假 fetch 测，不发真请求、不花 token。
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  MODEL_PRESETS,
  normalizeBaseUrl,
  matchPreset,
  testModelConnection,
  type ModelTestResult,
} from '../web/modelConfig';

afterEach(() => {
  vi.unstubAllGlobals();
});

/** 造一个假 Response */
function fakeRes(status: number, body: unknown, statusText = ''): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText,
    json: async () => body,
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
  } as unknown as Response;
}

/** 记录 fetch 收到的请求 */
function stubFetch(handler: (url: string, init: RequestInit) => Promise<Response>) {
  const calls: { url: string; init: RequestInit }[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return handler(url, init);
  });
  return calls;
}

const CFG = { baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat', key: 'sk-test' };

describe('预设表', () => {
  it('至少覆盖常见几家，且地址都是 https（本机 ollama 除外）', () => {
    expect(MODEL_PRESETS.length).toBeGreaterThanOrEqual(5);
    for (const p of MODEL_PRESETS) {
      expect(p.id).toBeTruthy();
      expect(p.name).toBeTruthy();
      expect(p.model).toBeTruthy();
      if (p.id !== 'ollama') expect(p.baseUrl.startsWith('https://')).toBe(true);
    }
    // id 唯一
    const ids = MODEL_PRESETS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('预设里不许出现任何疑似密钥', () => {
    for (const p of MODEL_PRESETS) {
      expect(JSON.stringify(p)).not.toMatch(/sk-[A-Za-z0-9]{8,}/);
    }
  });

  it('normalizeBaseUrl 去掉末尾斜杠与空白', () => {
    expect(normalizeBaseUrl('  https://a.com/v1///  ')).toBe('https://a.com/v1');
    expect(normalizeBaseUrl('https://a.com/v1')).toBe('https://a.com/v1');
  });

  it('matchPreset 能认出预设（末尾斜杠 / 大小写都不影响），认不出返回 null', () => {
    expect(matchPreset('https://api.deepseek.com/v1/')?.id).toBe('deepseek');
    expect(matchPreset('HTTPS://API.DEEPSEEK.COM/V1')?.id).toBe('deepseek');
    expect(matchPreset('https://my-proxy.internal/v1')).toBeNull();
    expect(matchPreset('')).toBeNull();
  });
});

describe('测试连接：成功与分类报错', () => {
  it('成功：返回 ok + 模型回的内容摘要，请求带 system 且 max_tokens 很小', async () => {
    const calls = stubFetch(async () => fakeRes(200, { choices: [{ message: { content: 'OK' } }] }));
    const r = await testModelConnection(CFG);
    expect(r.ok).toBe(true);
    expect(r.kind).toBe('ok');
    expect(r.message).toContain('OK');

    // 请求细节：地址拼 /chat/completions、带 Bearer、必须含 system（项目调用约定）
    expect(calls[0]!.url).toBe('https://api.deepseek.com/v1/chat/completions');
    const headers = calls[0]!.init.headers as Record<string, string>;
    expect(headers.authorization).toBe('Bearer sk-test');
    const body = JSON.parse(String(calls[0]!.init.body)) as {
      messages: { role: string }[];
      max_tokens: number;
      stream: boolean;
    };
    expect(body.messages[0]!.role).toBe('system');
    // 测试连接不该烧钱：输出上限必须很小
    expect(body.max_tokens).toBeLessThanOrEqual(16);
    expect(body.stream).toBe(false);
  });

  it('401 / 403 → auth（密钥问题）', async () => {
    for (const status of [401, 403]) {
      stubFetch(async () => fakeRes(status, 'invalid api key'));
      const r = await testModelConnection(CFG);
      expect(r.ok).toBe(false);
      expect(r.kind).toBe('auth');
      expect(r.message).toContain(String(status));
    }
  });

  it('404 → notfound，并提示可能要带 /v1', async () => {
    stubFetch(async () => fakeRes(404, 'not found'));
    const r = await testModelConnection(CFG);
    expect(r.kind).toBe('notfound');
    expect(r.message).toContain('/v1');
  });

  it('400 且提到 model → notfound（模型名不对）', async () => {
    stubFetch(async () => fakeRes(400, '{"error":"model not exist"}'));
    const r = await testModelConnection(CFG);
    expect(r.kind).toBe('notfound');
  });

  it('429 → quota（限流或余额）', async () => {
    stubFetch(async () => fakeRes(429, 'rate limited'));
    const r = await testModelConnection(CFG);
    expect(r.kind).toBe('quota');
  });

  it('fetch 抛 TypeError → cors（跨域/发不出去），不吞原始信息', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Failed to fetch');
    });
    const r = await testModelConnection(CFG);
    expect(r.ok).toBe(false);
    expect(r.kind).toBe('cors');
    expect(r.message).toContain('Failed to fetch');
  });

  it('地址或模型没填 → nomodel，且不发请求', async () => {
    const calls = stubFetch(async () => fakeRes(200, {}));
    const r1: ModelTestResult = await testModelConnection({ ...CFG, baseUrl: '  ' });
    const r2 = await testModelConnection({ ...CFG, model: '' });
    expect(r1.kind).toBe('nomodel');
    expect(r2.kind).toBe('nomodel');
    expect(calls).toHaveLength(0);
  });

  it('200 但不是 JSON → format（地址指向了别的服务）', async () => {
    vi.stubGlobal('fetch', async () => ({
      ok: true,
      status: 200,
      statusText: 'OK',
      json: async () => {
        throw new Error('not json');
      },
      text: async () => '<html>hello</html>',
    } as unknown as Response));
    const r = await testModelConnection(CFG);
    expect(r.kind).toBe('format');
  });
});
