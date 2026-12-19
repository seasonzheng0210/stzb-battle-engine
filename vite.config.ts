/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { localLlmPlugin } from './scripts/vite-plugin-local-llm';
import { corpusPlanPlugin } from './scripts/vite-plugin-corpus-plan';

/**
 * Vite 配置：dev / preview 均监听 0.0.0.0，
 * 同一局域网内的手机等设备可通过 http://<本机局域网IP>:5173 访问（见 docs/移动端访问.md）。
 *
 * 单页入口（用户 2026-12-12 连拆两轮后只剩这一页）：
 *   `corpus.html`（语料队伍直配，现行口径）
 *
 * ⚠ 已删除（用户 2026-12-12）：
 *   · `index.html`（主站配将台 / 战斗模拟器）——「我从来没搞过这个」
 *   · `agent.html`（配将 Agent：自由组队搜索 + 引擎真跑验证）——「这个方案不是废弃了吗 怎么还存在」
 *     该方案 2026-12-04 就被「语料队伍直配」取代（见 `scripts/corpus_plan.mts` 文件头），
 *     它的候选来自手抄的 141 条官方阵容先验（`scripts/advisor/lineups.ts` 的 OFFICIAL_LINEUPS），
 *     跟语料库 797 支两两互打完全不是一套数据源；整条搜索漏斗已删。
 *   · 同时清掉 `advisor.html`、`rogue.html` —— 这两个文件**从来就不存在**，
 *     留在 input 里会让 `npm run web:build` 直接失败（Rollup 找不到入口）。
 *
 * 插件（agent 页删掉后只剩这两个还有前端消费者）：
 *        `localLlmPlugin` 提供 `/api/llm` —— **本机推理服务**的服务端代理。
 *        corpus 页的「识别截图建档」走它（浏览器不直连本机端口，规避 CORS/Origin）。
 *        `corpusPlanPlugin` 提供 `/api/corpus-plan` —— 语料队伍直配（corpus_plan.mts），
 *        宁缺毋滥口径：格满配才推荐，没配完的只列缺口。
 *
 * ⚠ 已随 agent 页移除：`kbApiPlugin`（`/api/kb` 攻略实体卡检索）、
 *   `knowledgeApiPlugin`（`/api/knowledge` rate-rag 检索）—— 两个都只服务 agent 页的「攻略问答」，
 *   页面没了就没有调用方。**注意**：攻略数据本身没动，`npm run kb` / `kb:build` 等
 *   node 侧脚本照常可用（它们不经过 vite 插件）。
 */
export default defineConfig({
  plugins: [localLlmPlugin(), corpusPlanPlugin()],
  build: {
    rollupOptions: {
      input: {
        corpus: resolve(process.cwd(), 'corpus.html'),
      },
    },
  },
  server: {
    host: true, // 允许局域网访问（手机连同一 Wi-Fi 后输入本机 IP）
    port: 5173,
  },
  preview: {
    host: true, // npm run preview:host / web:build 产物同样可被手机访问
    port: 4173,
  },
  test: {
    // 缓存目录固定在项目内：默认走系统 Temp，本机对 Temp 写入偶发 EPERM（沙箱/杀软），
    // vitest 会因此**静默少收集若干个用例**（实测全量在 762~775 之间抖动）。
    // 固定后可稳定复现同一数字，代价是项目多一个已 gitignore 的缓存目录。
    cacheDir: resolve(process.cwd(), '.vitest-cache'),
    // ⚠️ `_archive*/` 是停用链路的归档副本（2026-12-05 归档），里面缺 web/heroes 等模块，
    //    不排除会被 vitest 扫到并整片报 "Failed to load url"，把真实回归淹掉。
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/cypress/**',
      '**/.{idea,git,cache,output,temp}/**',
      '**/{karma,rollup,webpack,vite,vitest,jest,ava,babel,nyc,cypress,tsup,build,eslint,prettier}.config.*',
      '**/_archive*/**',
    ],
  },
});
