# WorkBuddy 免密钥模型通道 · 接入设计

> [!WARNING]
> **本文件描述的功能已于 2026-12-12 删除。** 「配将 Agent」（`agent.html` + 搜索漏斗）2026-12-04 就被「语料队伍直配」取代，2026-12-12 整条拆除。
> 内容仅作历史留档（当时的设计与实测记录），**不要再照着接一遍**。现状见 AGENTS.md 头部与 scripts/corpus_plan.mts。


> 状态：**已搁置（改走本机方案）**。
> 2026-10-26 两次 + 10-27 一次 `workbuddy_cloud_service activate`：
> 前两次 `cloud_service_unavailable`（云 warm pool 暂时为空），
> 第三次弹窗被关闭且返回 `useLocalImplementation: true` —— 按工具约定这是明确的
> 「转本地实现」信号。
>
> **已改走本机免密钥方案并落地，见 `docs/本机免密钥模型接入.md`。**
> 本文保留，等云服务资源恢复后仍可照此接入（那时前端只需多一个 transport 选项）。

## 目标

让配将 Agent（`web/agent.html`）的 LLM 环节用上 **WorkBuddy 自带的免密钥大模型**，
用户**不需要自己填 API key**。

## 现状（已就绪的部分）

| 已完成 | 位置 |
|---|---|
| LLM 协助层（理解需求 + 提阵容思路） | `scripts/advisor/llm.ts` |
| 引擎侧 `forcedTeams`（LLM 的队进同一打分流水线） | `scripts/advisor/engine.ts` |
| Agent 页接入 + 「LLM 参与」开关（默认开） | `web/agentView.ts` |
| 降级链路（没模型/失败/坏 JSON → 退回规则解析） | `scripts/advisor/llm.ts` |
| 测试（假 transport，不依赖真 key） | `tests/llm_assist.test.ts` |

**缺的只有一个：模型通道。** 现在用户要在设置面板填 `baseUrl / model / key`。

## 开通后要拿到的三样东西

`workbuddy_cloud_service activate` 成功后返回 `publicConfig`：

| 字段 | 用途 | 能否进 git |
|---|---|---|
| `endpoint` | SDK 必填端点 | ❌ 不硬编码进源码（文档明令） |
| `publishableKey` | 应用身份标识（本身无权限，服务端校验 Origin） | ❌ 不进日志 |
| `resourceId` | 环境 id | ❌ |

## ⚠️ 必须先实测的一个坑：Origin exact match

服务端**强制精确 Origin 匹配**（文档原文：a brand-new app gets a different domain →
its cloud login breaks, because the server enforces an exact Origin match）。

我们的页面 Origin 是 `http://127.0.0.1:5173`（或 `http://localhost:5173`），
与应用保留的域名（`https://<domainPrefix>.…`）**不一致**。

**判定方法**（publicConfig 到手后第一件事，curl 即可）：

```bash
# 带本地 Origin 头
curl -sS -X POST "<endpoint>/<llm 路径>" \
  -H "Origin: http://127.0.0.1:5173" \
  -H "Authorization: Bearer <publishableKey>" \
  -H "Content-Type: application/json" \
  -d '{"model":"<某个 id>","messages":[{"role":"system","content":"hi"}],"stream":false}'

# 不带 Origin 头（服务端侧调用）
curl -sS -X POST "<endpoint>/<llm 路径>" -H "Authorization: Bearer <publishableKey>" ...
```

| 结果 | 采用架构 |
|---|---|
| 带 Origin 成功 | **A：前端直连**（照文档原意：SDK 在前端初始化，`endpoint`+`publishableKey` 随构建注入） |
| 带 Origin 失败、不带成功 | **B：服务端代理**（vite 插件加 `/api/llm`，见下） |

## 架构 A：前端直连（若 Origin 放行）

1. `npm i @tencent-ai/workbuddy-cloud-sdk`
2. `web/advisor/workbuddy.ts`（新）：
   ```ts
   import { createWorkBuddyCloud } from '@tencent-ai/workbuddy-cloud-sdk';
   const cloud = createWorkBuddyCloud({ endpoint, publishableKey });
   ```
   —— `endpoint` / `publishableKey` 由 **vite 构建期注入**（`define`），不写进源码、不进日志。
3. 实现 `AdvisorTransport`（项目已有 `web/advisor/transport.ts` 的接口）：
   - `chat()` → 转发 `cloud.llm.chat.completions.create({ model, messages, stream: true })`
   - `once()` → 收满流再拼成整段（`scripts/advisor/llm.ts` 与 `web/advisor/vision.ts` 都用 `once`）
4. `web/settings.ts`：模型接入区加「WorkBuddy 通道（免密钥）」；未填 key 时优先用它。
5. `web/agentView.ts`：无 key → 走 WorkBuddy 通道（现有降级逻辑保留兜底）。

## 架构 B：服务端代理（若 Origin 拒绝）

1. 同上装 SDK。
2. `scripts/vite-plugin-workbuddy-llm.ts`（新，仿 `scripts/vite-plugin-knowledge.ts`）：
   - 读**本地不提交**的配置：`web/data/workbuddy-cloud.local.json`（进 `.gitignore`）
     ```json
     { "endpoint": "…", "publishableKey": "…", "model": "…" }
     ```
   - `GET  /api/llm/config` → `{ configured: boolean, models?: [{id,name,supportsImages}] }`
   - `POST /api/llm/chat`  → 服务端调 SDK，转成项目 `AdvisorTransport` 认识的 OpenAI 形状
3. `web/advisor/workbuddy.ts`：实现走 `/api/llm` 的 transport（浏览器只发同源请求 → 无 Origin 问题）。
4. 其余同架构 A 的 4、5 步。

> 注：文档建议「不要从 BFF 取 endpoint/key」，那条是针对**已发布 app** 的安全设计；
> 本项目是**本机开发工具**、配置落在本机不提交的 json 里，性质不同，且是 Origin 被拒时的唯一可行解。

## 模型选择与 vision

- 首次调用前先 `cloud.llm.models.list()` 拿模型目录
- **空列表是合法结果**，必须显式处理（不能退回硬编码 model id）
- `disabled === true` 的模型不可选、不可作兜底
- **截图识图需要 vision**：`model.supportsImages === true` 才有；没有的话
  「📷 截图建档」仍然可用不了（识图那条路要模型），但**文字配将的 LLM 环节照常可用**
- `credits` 只是展示文案，不是余额/配额

## 必守的调用约定（SDK 文档硬要求）

- **每个请求必须带 `system` message**（SDK 不补默认 system）→ `scripts/advisor/llm.ts` 与
  `web/advisor/vision.ts` 都已经带了 ✅
- `messages` 数组就是模型上下文；一次性问答**不要**传 `conversationId`
- 传 `model.id`（目录里的 id），不要自己拼模型名
- 前端若要中止，用 `AbortController`（`llm.ts` 已有 25s 超时）

## 验收标准

1. `npx tsc --noEmit` → 0 错误
2. `npx vitest run --no-file-parallelism` → 全绿
3. `node scripts/verify_agent_page.mjs http://127.0.0.1:5173/agent.html` → 20 项断言全绿
   （记得先 `npm run web`）
4. **手工**：设置面板不填任何 key → Agent 页填需求 → 出现「🧠 LLM 理解：…」且方案照常产出
   （数字仍全部来自引擎实测）
5. **手工**：填一个明显刁钻的需求，看 LLM 理解是否比规则解析更准
6. 若模型目录里有 vision 模型 → 截图建档（多张）能跑通；否则明确告知用户「截图识图暂不可用」

## 重试方式

`workbuddy_cloud_service` 在当前环境**不能定时自动重试**（`automation_update` 不可用），
所以是**手动触发**：让小郑大人说一句「再试一次开通」即可，参数固定为：

```
action=activate, applicationMode=create, appName=率土配将,
domainPrefix=stzb-advisor, intent=配将助手调用大模型,
directory=C:\Users\Administrator\WorkBuddy\2026-07-30-20-07-34\stzb-battle-sim
```

开通后**先做上面的 Origin 判定**，再按 A / B 分支接线。
