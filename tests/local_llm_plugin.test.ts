/**
 * 本机推理通道 · **默认关闭**
 * ---------------------------------------------------------------------------
 * 2026-10-27 用户决定配将走云端自填 key，本地通道先关。
 * 这条行为是「硬约定」级别 —— 万一以后有大意改动让它默认探测，
 * 页面就会在你本机碰巧跑着 ollama / LM Studio 时**偷偷换模型**，
 * 而用户完全不知道数字是谁算的。所以用测试钉死：
 *
 *   ① 没配置文件、没环境变量 → `configured:false`，而且**一个端口都不探测**
 *   ② 配置文件写 `enabled: true` 才真去探测
 */
import { describe, it, expect, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { aggregateSse, probeLocalLlm, workbuddyReady } from '../scripts/vite-plugin-local-llm';

const ENV_KEY = 'STZB_LOCAL_LLM_URL';
const savedEnv = process.env[ENV_KEY];

/**
 * ⚠️ 2026-11-12：新增了「WorkBuddy 内置 VLM」这条默认通道，它靠**进程环境变量**判定可用。
 * 在 WorkBuddy 里跑测试时这组变量天然存在 → 会把这几个「应当不可用」的用例全部污染成可用。
 * 所以每个用例先清掉，afterEach 再还原。这也顺便把它们的行为单独钉住（见文件末尾的 describe）。
 */
const WB_KEYS = ['WORKBUDDY_VLM_CHAT_URL', 'WORKBUDDY_VLM_AUTH_TOKEN', 'WORKBUDDY_VLM_CONTEXT', 'WORKBUDDY_VLM_MODEL'];
const savedWb = Object.fromEntries(WB_KEYS.map((k) => [k, process.env[k]]));
function clearWorkbuddy(): void {
  for (const k of WB_KEYS) delete process.env[k];
}

afterEach(() => {
  if (savedEnv === undefined) delete process.env[ENV_KEY];
  else process.env[ENV_KEY] = savedEnv;
  for (const k of WB_KEYS) {
    if (savedWb[k] === undefined) delete process.env[k];
    else process.env[k] = savedWb[k];
  }
});

/** 造一个只有 `web/data/` 的临时仓库根 */
function tempRoot(config?: unknown): string {
  const root = mkdtempSync(path.join(os.tmpdir(), 'stzb-llm-'));
  if (config !== undefined) {
    mkdirSync(path.join(root, 'web', 'data'), { recursive: true });
    writeFileSync(path.join(root, 'web', 'data', 'local-llm.json'), JSON.stringify(config), 'utf8');
  }
  return root;
}

describe('本机推理通道：默认关闭', () => {
  it('没有配置也没有环境变量 → configured:false，且不探测任何端口', async () => {
    delete process.env[ENV_KEY];
    clearWorkbuddy();
    const root = tempRoot();
    try {
      const s = await probeLocalLlm(root);
      expect(s.configured).toBe(false);
      // 关键：probed 为空 = 一个端口都没去摸（不是摸了发现不通）
      expect(s.probed).toEqual([]);
      expect(s.models).toEqual([]);
      // 2026-11-12：有两条通道都关了，文案改成同时点出「WorkBuddy 未启用 / 本机服务没开」
      expect(s.error).toMatch(/没有可用模型通道/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('配置里 enabled:false（或没写 enabled）→ 一样不探测', async () => {
    delete process.env[ENV_KEY];
    clearWorkbuddy();
    for (const cfg of [{ enabled: false }, { model: 'qwen3-8b' }]) {
      const root = tempRoot(cfg);
      try {
        const s = await probeLocalLlm(root);
        expect(s.configured).toBe(false);
        expect(s.probed).toEqual([]);
      } finally {
        rmSync(root, { recursive: true, force: true });
      }
    }
  });

  it('enabled:true 才会真的去探测（这里必然不通，但要看到 probed 里有记录）', async () => {
    delete process.env[ENV_KEY];
    clearWorkbuddy();
    // 用一个几乎不可能有人监听的端口，避免误命中本机服务
    const root = tempRoot({ enabled: true, endpoints: ['http://127.0.0.1:59991'] });
    try {
      const s = await probeLocalLlm(root);
      expect(s.probed.length).toBeGreaterThan(0);
      expect(s.probed[0]!.url).toBe('http://127.0.0.1:59991');
      // 端口不通 → 仍然不可用，但「探测过了」这件事本身要成立
      expect(s.configured).toBe(false);
      expect(existsSync(path.join(root, 'web', 'data', 'local-llm.json'))).toBe(true);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

/**
 * WorkBuddy 内置 VLM 通道（2026-11-12 新增）
 * ---------------------------------------------------------------------------
 * 桌面端把入口 + 凭据放在进程环境里，vite 作为子进程继承 → **零配置就能识图**。
 * 这里钉住三件事：
 *   ① 三件套缺一 → 不可用（少一个就会 401，不能装作能用）
 *   ② 可用时 `probeLocalLlm` 直接返回 `provider:'workbuddy'`，**不探测任何端口**
 *   ③ 用户显式指定了 STZB_LOCAL_LLM_URL / cfg.endpoint 时，**WorkBuddy 让位**
 *   ④ 上游只吃流式：非流式请求由 `aggregateSse` 把 SSE 拼回 chat.completion
 */
describe('WorkBuddy 内置 VLM 通道', () => {
  function setWb(partial: Partial<Record<string, string>> = {}): void {
    const base = {
      WORKBUDDY_VLM_CHAT_URL: 'http://127.0.0.1:13136/skills/vlm/chat',
      WORKBUDDY_VLM_AUTH_TOKEN: 'tok',
      WORKBUDDY_VLM_CONTEXT: 'ctx',
      WORKBUDDY_VLM_MODEL: 'kinfra-office-agent',
    };
    clearWorkbuddy();
    for (const [k, v] of Object.entries({ ...base, ...partial })) if (v !== undefined) process.env[k] = v;
  }

  it('三件套齐了才算可用，缺一个都不行', () => {
    setWb();
    expect(workbuddyReady()).toBe(true);
    for (const k of ['WORKBUDDY_VLM_CHAT_URL', 'WORKBUDDY_VLM_AUTH_TOKEN', 'WORKBUDDY_VLM_CONTEXT']) {
      setWb({ [k]: undefined });
      expect(workbuddyReady()).toBe(false);
    }
  });

  it('可用时直接接管：configured + vision，且一个端口都不探测', async () => {
    setWb();
    delete process.env[ENV_KEY];
    const root = tempRoot();
    try {
      const s = await probeLocalLlm(root);
      expect(s.configured).toBe(true);
      expect(s.provider).toBe('workbuddy');
      expect(s.model).toBe('kinfra-office-agent');
      expect(s.models).toEqual([{ id: 'kinfra-office-agent', vision: true }]);
      expect(s.probed).toEqual([]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('用户显式指定本地端点时，WorkBuddy 让位', async () => {
    setWb();
    process.env[ENV_KEY] = 'http://127.0.0.1:59992';
    const root = tempRoot();
    try {
      const s = await probeLocalLlm(root);
      expect(s.provider).not.toBe('workbuddy');
      // 真去探了显式那个端点（探不到也算探过）
      expect(s.probed[0]!.url).toBe('http://127.0.0.1:59992');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('aggregateSse 把 SSE 拼回 chat.completion（跳过 heartbeat / [DONE] / 坏行）', () => {
    const sse = [
      ': heartbeat',
      'data: {"choices":[{"delta":{"role":"assistant","content":"吕布"}}]}',
      '',
      'data: {"choices":[{"delta":{"content":"孙权"}}]}',
      'data: 这不是json',
      'data: [DONE]',
    ].join('\n');
    const out = aggregateSse(sse, 'kinfra-office-agent') as {
      choices: Array<{ message: { content: string }; finish_reason: string }>;
      model: string;
    };
    expect(out.model).toBe('kinfra-office-agent');
    expect(out.choices[0]!.message.content).toBe('吕布孙权');
    expect(out.choices[0]!.finish_reason).toBe('stop');
  });
});
