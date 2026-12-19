/**
 * 率土配将 · 语料直配视图（`corpus.html`）
 * ---------------------------------------------------------------------------
 * 2026-12-04 二版口径（用户逐条定的）：
 *   · 标题「率土配将」；不展示口径文案 / 补书优先级 / 孤儿战法 / 缺将明细 / 回主站
 *   · 号档只存**浏览器 localStorage**（别人打开项目看不到你的号）；支持删除
 *   · 截图识别武将/战法功能保留（走 /api/llm 本机多模态或自填通道），建档落本地
 *   · 主题只留 青瓷（白天）/ 玄墨（黑夜），可选 白天 / 黑夜 / 跟随系统
 *     （跟随系统 = 6:00~18:00 白天，其余黑夜）
 *   · 直配全流程零 LLM：服务端查表 + 引擎粗筛（识图那一步才用 VLM）
 * 服务端 `/api/corpus-plan`：POST 收 id 数组，临时文件跑引擎，跑完即删，不留档。
 */

import { ALL_HEROES, TROOP_CHAR, heroTagSuffix } from './heroes';
import { heroDisplayName } from '../src/data/heroSeasons';

/* ── 本地号档（localStorage，仅本机浏览器可见） ── */
const LS_BOXES = 'cp-boxes-v1';
interface LocalBox {
  id: string;
  name: string;
  heroIds: string[];
  skillIds: string[];
  at: number;
}
function loadLocalBoxes(): LocalBox[] {
  try {
    const v = JSON.parse(localStorage.getItem(LS_BOXES) ?? '[]') as LocalBox[];
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function saveLocalBoxes(v: LocalBox[]): void {
  localStorage.setItem(LS_BOXES, JSON.stringify(v));
}

/* ── 上次结果缓存（同样只存浏览器，服务端不留痕） ── */
const LS_PLAN = 'cp-last-plan';
function loadLastPlan(): { at: number; plan: Plan } | null {
  try {
    const v = JSON.parse(localStorage.getItem(LS_PLAN) ?? 'null') as { at: number; plan: Plan } | null;
    return v && v.plan && Array.isArray(v.plan.gradeB) ? v : null;
  } catch {
    return null;
  }
}
function saveLastPlan(at: number, plan: Plan): void {
  try {
    localStorage.setItem(LS_PLAN, JSON.stringify({ at, plan }));
  } catch {
    /* localStorage 满了就算了，缓存不是关键数据 */
  }
}

/* ── 主题：青瓷（白天）/ 玄墨（黑夜），三档模式 ── */
const THEME_DAY = 'qingci';
const THEME_NIGHT = 'xuanmo';
const MODE_KEY = 'cp-theme-mode';
type ThemeMode = 'day' | 'night' | 'auto';
const isNightNow = (d = new Date()): boolean => {
  const h = d.getHours();
  return h >= 18 || h < 6; // 18:00~次日6:00 夜
};
function themeOfMode(m: ThemeMode): string {
  if (m === 'day') return THEME_DAY;
  if (m === 'night') return THEME_NIGHT;
  return isNightNow() ? THEME_NIGHT : THEME_DAY;
}
function applyThemeMode(m: ThemeMode): void {
  localStorage.setItem(MODE_KEY, m);
  const t = themeOfMode(m);
  document.documentElement.dataset.theme = t;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = t === THEME_DAY ? '#f2f5f9' : '#0a0b0d';
}

/* ── 数据形状（与 corpus_plan.json 对齐，字段可缺省） ── */
interface PlanSlot {
  pos: string;
  heroName: string;
  /** 命中的版本 id（同名多版必须标出阵营·兵种，玩家才知道练哪张卡） */
  heroId?: string | null;
  skills: string[];
  chain?: string[];
  alternatives?: Array<string | { to?: Array<{ name?: string }>; name?: string }>;
  points?: string | null;
  treasure?: { name?: string; source?: string } | null;
}
interface BTeam {
  id: string;
  name: string;
  cost: number;
  confidence?: string;
  missingCount?: number;
  slots: PlanSlot[];
  missingHeroes?: string[];
}
interface Plan {
  box?: string;
  boxHeroFive?: number;
  boxSkillN?: number;
  version?: string;
  counts?: { A?: number; B?: number; C?: number };
  rejectedByGate?: Array<{ name?: string; why?: string }>;
  rejectedByClash?: Array<{ name?: string; why?: string; lost?: string }>;
  picked?: Array<{
    name: string;
    cost: number;
    confidence?: string;
    docs?: number;
    winRate?: number | null;
    finalRate?: number | null;
    slots: PlanSlot[];
  }>;
  gradeB: BTeam[];
}

const esc = (s: unknown): string =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const heroById = new Map(ALL_HEROES.map((h) => [String(h.id), h]));
/** 「汉·步」/ 重名将「群·步·普通」——同名多版本武将带阵营·兵种·赛季，玩家才知道练哪张卡 */
const heroTag = (id?: string | null): string => (id ? heroTagSuffix(String(id)) : '');

function el(tag: string, cls?: string, text?: string): HTMLElement {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

/** 备选字段两种形态（字符串 | {to:[{name}]}）统一展开成名字数组 */
function altNames(alts: PlanSlot['alternatives']): string[] {
  const out: string[] = [];
  for (const a of alts ?? []) {
    if (typeof a === 'string') out.push(a);
    else if (a && typeof a === 'object') {
      if ((a as any).name) out.push(String((a as any).name));
      for (const t of (a as any).to ?? []) if (t?.name) out.push(String(t.name));
    }
  }
  return out;
}

/* ── 页面 ── */
export function mountCorpusPlan(root: HTMLElement): void {
  root.className = 'pa-page';
  root.innerHTML = `
    <header class="pa-head">
      <div class="pa-head-main">
        <h1>率土配将</h1>
      </div>
      <div class="pa-head-aside">
        <div class="pa-themes" role="group" aria-label="主题">
          <button type="button" class="pa-theme" data-mode="day">☀ 白天</button>
          <button type="button" class="pa-theme" data-mode="night">☾ 黑夜</button>
          <button type="button" class="pa-theme" data-mode="auto">⏱ 跟随系统</button>
        </div>
      </div>
    </header>

    <section class="pa-card cp-console">
      <div class="cp-ocr-row">
        <input type="file" accept="image/*" multiple class="pa-input cp-file" id="cp-file" />
        <button id="cp-ocr" class="pa-btn">识别截图建档</button>
        <span id="cp-ocr-status" class="pa-hint"></span>
      </div>
      <div id="cp-ocr-result"></div>
      <div class="cp-row">
        <div class="cp-boxsel" id="cp-boxsel">
          <button type="button" id="cp-box-btn" class="pa-input cp-box-btn" title="选择号档（存在本机浏览器）"></button>
          <div id="cp-box-list" class="cp-box-list" hidden></div>
        </div>
        <label class="cp-field">目标队数 <input id="cp-want" type="number" min="1" max="5" value="5" class="pa-input cp-num" /></label>
        <button id="cp-run" class="pa-btn pa-btn-primary cp-run">开始配将</button>
        <span id="cp-state" class="pa-hint cp-state"></span>
      </div>
      <div id="cp-roster" class="cp-roster" hidden></div>
    </section>

    <main id="cp-result"></main>
  `;

  /* ── 主题模式（默认跟随系统） ── */
  const savedMode = (localStorage.getItem(MODE_KEY) as ThemeMode) || 'auto';
  applyThemeMode(savedMode);
  const markMode = (m: ThemeMode) =>
    root.querySelectorAll('.pa-theme').forEach((b) => {
      const on = (b as HTMLElement).dataset.mode === m;
      b.setAttribute('aria-pressed', String(on));
      b.classList.toggle('is-on', on);
    });
  markMode(savedMode);
  for (const btn of root.querySelectorAll<HTMLButtonElement>('.pa-theme')) {
    btn.addEventListener('click', () => {
      const m = (btn.dataset.mode ?? 'auto') as ThemeMode;
      applyThemeMode(m);
      markMode(m);
    });
  }
  /* 跟随系统：跨过 6 点 / 18 点时自动换肤 */
  setInterval(() => {
    if (((localStorage.getItem(MODE_KEY) as ThemeMode) || 'auto') === 'auto') applyThemeMode('auto');
  }, 60 * 1000);

  /* ── 引用 ── */
  const ocrStatus = root.querySelector<HTMLElement>('#cp-ocr-status')!;
  const ocrResult = root.querySelector<HTMLElement>('#cp-ocr-result')!;
  const fileInput = root.querySelector<HTMLInputElement>('#cp-file')!;
  const ocrBtn = root.querySelector<HTMLButtonElement>('#cp-ocr')!;
  const boxSel = root.querySelector<HTMLDivElement>('#cp-boxsel')!;
  const boxBtn = root.querySelector<HTMLButtonElement>('#cp-box-btn')!;
  const boxList = root.querySelector<HTMLDivElement>('#cp-box-list')!;
  const wantEl = root.querySelector<HTMLInputElement>('#cp-want')!;
  const runBtn = root.querySelector<HTMLButtonElement>('#cp-run')!;
  const stateEl = root.querySelector<HTMLElement>('#cp-state')!;
  const resultEl = root.querySelector<HTMLElement>('#cp-result')!;

  /** 清掉上次配将结果（缓存 + 页面）——识别新号 / 换号档时调，
   *  否则旧号的结果会一直挂在页面下方，被误读成新号的配将。 */
  function clearLastPlan(msg?: string): void {
    localStorage.removeItem(LS_PLAN);
    resultEl.innerHTML = '';
    if (msg != null) stateEl.textContent = msg;
  }

  /* ── 号档下拉（自定义：行内 ✏️ 改名 / ✕ 删除） ── */
  let currentBoxId = '';

  /** 待定项点选后：把增量同步回已自动入库的「本机号」（用户不手点保存） */
  function syncAutoSaved(_kind: 'heroIds' | 'skillIds', heroIds: string[], skillIds: string[]): void {
    const all = loadLocalBoxes();
    const cur = all.find((x) => x.name === '本机号');
    if (!cur) return;
    cur.heroIds = [...heroIds];
    cur.skillIds = [...skillIds];
    cur.at = Date.now();
    saveLocalBoxes(all);
    refreshBoxes(cur.id);
  }

  function refreshBoxes(selectId?: string): void {
    const boxes = loadLocalBoxes();
    if (selectId && boxes.some((b) => b.id === selectId)) currentBoxId = selectId;
    else if (!boxes.some((b) => b.id === currentBoxId)) currentBoxId = boxes[0]?.id ?? '';
    const cur = boxes.find((b) => b.id === currentBoxId);
    boxBtn.textContent = cur
      ? `${cur.name}（${cur.heroIds.length} 将 / ${cur.skillIds.length} 战法） ▾`
      : '（还没有号档——用上面「识别截图建档」）▾';
    boxList.innerHTML = boxes.length
      ? boxes
          .map(
            (b) =>
              `<div class="cp-box-item${b.id === currentBoxId ? ' is-cur' : ''}" data-id="${esc(b.id)}">` +
              `<span class="cp-box-name">${esc(b.name)}（${b.heroIds.length} 将 / ${b.skillIds.length} 战法）</span>` +
              `<button type="button" class="cp-box-act" data-act="rename" data-id="${esc(b.id)}" title="改名">✏️</button>` +
              `<button type="button" class="cp-box-act cp-box-x" data-act="del" data-id="${esc(b.id)}" title="删除">✕</button>` +
              `</div>`,
          )
          .join('')
      : '<div class="cp-box-empty">还没有号档——用上面「识别截图建档」</div>';
    // 号档武将清单（带阵营·兵种）：同名多版本（汉刘备/蜀刘备）一眼看得出识别成了哪张
    const roster = root.querySelector<HTMLDivElement>('#cp-roster');
    if (roster) {
      if (!cur) {
        roster.hidden = true;
        roster.innerHTML = '';
      } else {
        roster.hidden = false;
        const tags = cur.heroIds
          .map((id) => {
            const h = heroById.get(String(id));
            // 赛季前缀（S2·吕布 / XP·周瑜）——同名多版一眼分清是哪个版本
            const label = h ? `${heroDisplayName(String(id), h.name)}·${h.faction}·${TROOP_CHAR[h.troopType] ?? h.troopType}` : String(id);
            return `<span class="cp-chip">${esc(label)}</span>`;
          })
          .join('');
        roster.innerHTML = `<span class="cp-roster-title">号档武将 ${cur.heroIds.length}：</span>${tags}`;
      }
    }
  }
  refreshBoxes();

  boxBtn.addEventListener('click', () => {
    boxList.hidden = !boxList.hidden;
  });
  /* 点别处收起下拉 */
  document.addEventListener('click', (e) => {
    if (!boxList.hidden && !boxSel.contains(e.target as Node)) boxList.hidden = true;
  });

  boxList.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const act = t.closest<HTMLElement>('.cp-box-act');
    const item = t.closest<HTMLElement>('.cp-box-item');
    const id = act?.dataset.id ?? item?.dataset.id ?? '';

    if (act?.dataset.act === 'del') {
      const boxes = loadLocalBoxes();
      const b = boxes.find((x) => x.id === id);
      if (!b) return;
      if (!window.confirm(`删除号档「${b.name}」？只从本机浏览器删除，不影响任何文件。`)) return;
      saveLocalBoxes(boxes.filter((x) => x.id !== id));
      refreshBoxes();
      clearLastPlan();
      ocrStatus.textContent = `已删除「${b.name}」`;
      return;
    }
    if (act?.dataset.act === 'rename') {
      const boxes = loadLocalBoxes();
      const b = boxes.find((x) => x.id === id);
      if (!b) return;
      const next = (window.prompt(`给号档改名（当前「${b.name}」）：`, b.name) ?? '').trim();
      if (!next || next === b.name) return;
      const rest = boxes.filter((x) => x.id !== id && x.name !== next); // 同名覆盖，口径同自动存档
      rest.unshift({ ...b, name: next });
      saveLocalBoxes(rest);
      refreshBoxes(id);
      ocrStatus.textContent = `已改名「${b.name}」→「${next}」`;
      return;
    }
    /* 点行 = 选中（换号 = 旧号结果不再适用，一并清掉） */
    if (item?.dataset.id) {
      currentBoxId = item.dataset.id;
      boxList.hidden = true;
      refreshBoxes(currentBoxId);
      clearLastPlan('已切换号档——点「开始配将」重跑');
    }
  });

  /* ── 截图识别建档（与 plan 页同一条链路，结果只存浏览器） ── */
  ocrBtn.addEventListener('click', async () => {
    const files = Array.from(fileInput.files ?? []);
    if (!files.length) {
      ocrStatus.textContent = '先选几张账号截图（武将页 / 战法页）。';
      return;
    }
    ocrBtn.disabled = true;
    runBtn.disabled = true; // 识别没结束不许配将（号档还在半路，配出来是错的）
    ocrResult.innerHTML = '';
    // 识别新号 = 全新会话：上次配将结果（缓存 + 页面）立刻清空，
    // 别让旧号的结果挂在新号下面被误读。号本身在识别成功入库时同名覆盖清掉旧「本机号」。
    clearLastPlan('识别新号：上次配将结果已清空。');
    ocrStatus.textContent = '加载识图模块…';
    try {
      const [vision, boxMod, heroesMod, settingsMod, transportMod, local] = await Promise.all([
        import('./advisor/vision'),
        import('./advisor/box'),
        import('./heroes'),
        import('./settings'),
        import('./advisor/transport'),
        import('./advisor/localLlm'),
      ]);

      // 通道：自填模型优先，否则本机免密钥服务（WorkBuddy 内置 VLM 自动接管）
      const s = settingsMod.loadSettings();
      let transport: import('./advisor/transport').AdvisorTransport | null = null;
      let model = '';
      if (s.baseUrl && s.model && s.key) {
        transport = transportMod.createBrowserTransport(s);
        model = s.model;
      } else {
        const st = await local.fetchLocalLlmStatus();
        if (st.configured) {
          // 识图专用选模：workbuddy 通道强制大模型（默认 kinfra-office-agent 识图会吐规划流）
          model = local.pickVisionModel(st);
          transport = local.createLocalTransport(model ? { model } : {});
          if (!local.hasVisionModel(st)) {
            ocrStatus.textContent = `当前通道模型「${model || '默认'}」不支持看图。在 WorkBuddy 里启动本页可自动用内置 VLM，或点本页右上角「设置」换一个支持看图的模型。`;
            return;
          }
        }
      }
      if (!transport) {
        ocrStatus.textContent =
          '没有可用识图通道：在 WorkBuddy 里跑 npm run web 再打开本页（内置 VLM 自动接管，零配置），或点本页右上角「设置」填一个支持看图的模型。';
        return;
      }

      ocrStatus.textContent = `压缩图片…（识图模型 ${model || '通道默认'}）`;
      const images = await vision.filesToDataUrls(files);
      ocrStatus.textContent = `识图中…（0/${images.length} 张）`;
      const res = await vision.recognizeBox({
        images,
        transport,
        onProgress: (p) => {
          ocrStatus.textContent = p.phase === 'done' ? '对齐清单…' : `识图中…（${p.done}/${p.total} 张）`;
        },
      });
      const match = boxMod.matchRecognition(res.raw, { mainSkills: heroesMod.MAIN_SKILL_IDS });

      // 定点复核：同名多版窄问一次（全部复核，不截断——窄问是自动定版主链路，截断会把
      // 多版本将漏给人工；上限 15 防病态大清单）
      const multi = match.pendingHeroes.filter((ph) => (ph.candidates?.length ?? 0) >= 2).slice(0, 15);
      // 定版成功的不逐条记 notes（那是一屏过程日志，用户定的不展示）——折叠成一条汇总；
      // notes 只留留人工/异常/四星不进池这种必须让玩家看到的行
      const autoResolved: string[] = [];
      for (const ph of multi) {
        ocrStatus.textContent = `复核「${ph.raw.name}」的阵营/兵种/主战法（逐图问）…`;
        try {
          const cands = ph.candidates ?? [];
          // 精准窄问：只发「整页识别时出现这张卡的图」（batch 归属），票率不再是 1/6 这种稀票，
          // 复核看的就是武将卡本尊；找不到归属（模型漏报）才退回全部图
          const from = res.batches
            .filter((b) => (b.raw.heroes ?? []).some((x) => x.name === ph.raw.name))
            .flatMap((b) => images.slice(b.from, b.to + 1));
          const rc = await vision.recheckHero({
            transport,
            images: from.length ? from : images,
            heroName: ph.raw.name,
            variantHints: boxMod.variantHintsFor(cands),
          });
          // 整页识别时模型对这张卡的阵营/兵种读数也算一票（与逐图复核独立的信号源；
          // 平票时它就是决胜票——汉袁绍/汉刘备这类主战法小字读不出的场景靠它收口）
          if (rc && (ph.raw.faction || ph.raw.troopType)) {
            rc.got = [...(rc.got ?? []), { pick: null, faction: ph.raw.faction ?? null, troopType: ph.raw.troopType ?? null, mainSkill: null, rarity: null }];
          }
          if (!rc) {
            match.notes.push(`${ph.raw.name}：复核请求失败（通道异常）→ 留人工`);
            continue;
          }
          // ★ 卡面星级是硬证据（2026-12-05 四星关羽漏网）：复核逐图一致读出四星及以下
          //   → 铁律不进池，必须在定版前拦（候选全是五星版本，cand.rarity 挡不住卡面证据）
          const rarVerdict = boxMod.recheckRarityVerdict(rc.got);
          if (rarVerdict) {
            match.pendingHeroes = match.pendingHeroes.filter((x) => x.raw.name !== ph.raw.name);
            match.notes.push(`${ph.raw.name}：复核确认卡面 ${rarVerdict}，四星及以下不进池（铁律）`);
            continue;
          }
          const cross = boxMod.resolveByRecheck(cands, rc);
          let cand = rc.pick ? cands[rc.pick - 1] : undefined;
          if (!cand && cross) {
            cand = cands.find((c) => c.id === cross.id);
          }
          if (!cand) {
            match.notes.push(`${ph.raw.name}：复核未定版${rc.detail ? `（${rc.detail}）` : ''}，卡面信号不唯一 → 留人工`);
            continue;
          }
          // 自相矛盾（选了 A，但念出的主战法名指向 B）→ 不硬定，留人工
          if (cross && cross.id !== cand.id) {
            match.notes.push(`${ph.raw.name}：复核自相矛盾（选 ${cand.id}、主战法指向 ${cross.id}）→ 留人工`);
            continue;
          }
          if (cand.rarity !== '5星') {
            match.pendingHeroes = match.pendingHeroes.filter((x) => x.raw.name !== ph.raw.name);
            match.notes.push(`${ph.raw.name}：复核确认卡面 ${cand.rarity}，四星及以下不进池（铁律）`);
            continue;
          }
          if (!match.heroIds.includes(cand.id)) {
            match.heroIds.push(cand.id);
            match.pendingHeroes = match.pendingHeroes.filter((x) => x.raw.name !== ph.raw.name);
            autoResolved.push(`${ph.raw.name}→${cand.faction}·${cand.troopType} ${cand.id}`);
          }
        } catch (e) {
          match.notes.push(`${ph.raw.name}：复核异常（${e instanceof Error ? e.message : String(e)}）→ 留人工`);
        }
      }
      if (autoResolved.length) match.notes.push(`✓ 自动定版 ${autoResolved.length} 将：${autoResolved.join('、')}`);

      ocrStatus.textContent = `识别完成：${match.heroIds.length} 将 / ${match.skillIds.length} 战法（模型 ${model}）`;
      if (match.notes.length) {
        const nl = el('ul', 'pa-ocr-notes');
        // 全量渲染：每条复核结论/留人工原因都必须可见，slice 掉的正是玩家要找的答案
        for (const n of match.notes) nl.appendChild(el('li', undefined, n));
        ocrResult.appendChild(nl);
      }

      // 待定项：点选正确版本或忽略（不选不进池）
      const pending = [...match.pendingHeroes.map((h) => h.raw?.name ?? '?'), ...match.pendingSkills.map((k) => k.raw?.name ?? '?')].filter(Boolean);
      if (pending.length) {
        ocrResult.appendChild(el('p', 'cp-warn', `⚠ ${pending.length} 条需要你定（同名多版 / 库里没有）：点选或忽略`));
        const review = el('div', 'pa-review');
        const addRow = (kind: string, rawName: string, cands: Array<{ id: string; name: string; faction?: string; troopType?: string; cost?: number }>, onPick: (id: string) => void, onIgnore: () => void) => {
          const row = el('div', 'pa-review-row');
          row.appendChild(el('span', 'pa-review-name', `${kind}「${rawName}」`));
          if (!cands.length) row.appendChild(el('span', 'pa-hint', '库里没有候选（可能是截图看错字）'));
          for (const c of cands.slice(0, 6)) {
            const label = `${c.name}${c.faction ? '·' + c.faction : ''}${c.troopType ? '·' + c.troopType : ''}${c.cost ? ' ' + c.cost + 'C' : ''} ${c.id}`;
            const b = el('button', 'pa-review-pick', label) as HTMLButtonElement;
            b.type = 'button';
            b.onclick = () => {
              onPick(c.id);
              row.classList.add('is-done');
              row.querySelectorAll('button').forEach((x) => ((x as HTMLButtonElement).disabled = true));
              row.appendChild(el('span', 'pa-hint', `✓ 已选 ${c.name}`));
            };
            row.appendChild(b);
          }
          const ig = el('button', 'pa-review-ignore', '忽略') as HTMLButtonElement;
          ig.type = 'button';
          ig.onclick = () => {
            onIgnore();
            row.classList.add('is-done');
            row.querySelectorAll('button').forEach((x) => ((x as HTMLButtonElement).disabled = true));
            row.appendChild(el('span', 'pa-hint', '已忽略'));
          };
          row.appendChild(ig);
          review.appendChild(row);
        };
        // 全量渲染：计数写 ⚠N 条就必须给 N 行，截断会让玩家以为少点了（上次踩过）
        for (const ph of match.pendingHeroes) {
          addRow('将', ph.raw.name, ph.candidates ?? [], (id) => {
            if (!match.heroIds.includes(id)) match.heroIds.push(id);
            match.pendingHeroes = match.pendingHeroes.filter((x) => x.raw.name !== ph.raw.name);
            syncAutoSaved('heroIds', match.heroIds, match.skillIds);
          }, () => (match.pendingHeroes = match.pendingHeroes.filter((x) => x.raw.name !== ph.raw.name)));
        }
        for (const ps of match.pendingSkills) {
          addRow('法', ps.raw.name, ps.candidates ?? [], (id) => {
            if (!match.skillIds.includes(id)) match.skillIds.push(id);
            match.pendingSkills = match.pendingSkills.filter((x) => x.raw.name !== ps.raw.name);
            syncAutoSaved('skillIds', match.heroIds, match.skillIds);
          }, () => (match.pendingSkills = match.pendingSkills.filter((x) => x.raw.name !== ps.raw.name)));
        }
        ocrResult.appendChild(review);
      }

      if (!match.heroIds.length) {
        ocrStatus.textContent = '⚠ 一个五星武将都没对上，这份截图可能不是武将页，或模型看错了。';
        return;
      }

      // ★ 自动入库（2026-12-04 用户定）：识别完直接存本机浏览器，不需要手点保存。
      //   固定名「本机号」同名覆盖——最新一次识图就是当前号档。
      const boxName = '本机号';
      const box: LocalBox = {
        id: `local-${Date.now()}`,
        name: boxName,
        heroIds: [...match.heroIds],
        skillIds: [...match.skillIds],
        at: Date.now(),
      };
      const all = loadLocalBoxes().filter((x) => x.name !== boxName); // 同名覆盖
      all.unshift(box);
      saveLocalBoxes(all);
      refreshBoxes(box.id);
      ocrStatus.textContent = `已自动存「${boxName}」（${box.heroIds.length} 将 / ${box.skillIds.length} 战法）——只存在这台浏览器里`;
      // 识别结论（notes / ⚠待定行）都在结果区，滚过去让用户第一眼看到，别藏在首屏下面
      ocrResult.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    } catch (e) {
      ocrStatus.textContent = `识图失败：${(e as Error).message}`;
    } finally {
      ocrBtn.disabled = false;
      runBtn.disabled = false;
    }
  });

  /* ── 渲染结果（宁缺毋滥口径：满配才推荐，没配完只列缺口） ── */
  function render(plan: Plan, at?: number): void {
    const counts = plan.counts ?? {};
    const when = at ? new Date(at).toLocaleString('zh-CN') : '';

    const bTeams = (plan.gradeB ?? []).map((b) => {
      const slots = (b.slots ?? []).map((s) => {
        const chain = s.chain ?? [];
        const alts = altNames(s.alternatives);
        const skills = s.skills ?? [];
        const target = Math.min(2, chain.length + alts.length);
        const need = Math.max(0, target - skills.length);
        const cands = [...new Set([...chain, ...alts])].filter((n) => !skills.includes(n));
        return { ...s, alts, need, cands };
      });
      return { ...b, slots, needTotal: b.missingCount ?? slots.reduce((n, s) => n + s.need, 0) };
    });
    bTeams.sort((a, b) => a.needTotal - b.needTotal);

    const statCard = (n: number | undefined, t: string, cls: string) =>
      `<div class="cp-card ${cls}"><div class="n">${n ?? 0}</div><div class="t">${t}</div></div>`;

    const pickedHtml = (plan.picked ?? []).length
      ? `<h2>推荐出战 ${plan.picked!.length} 支</h2>` +
        (plan.picked ?? [])
          .map((p) => {
            const wr = p.finalRate ?? p.winRate;
            const slotsHtml = p.slots
              .map((s) => {
                const treasure = s.treasure?.name
                  ? `｜宝物 ${esc(s.treasure.name)}${s.treasure.source ? `（${esc(s.treasure.source)}）` : ''}`
                  : '｜宝物 —（原文未给）';
                const tag = heroTag(s.heroId);
                const tagHtml = tag ? `<span class="cp-slot-tag">${esc(tag)}</span>` : '';
                return `<div class="cp-slot"><span class="pos">${esc(s.pos)}</span><b>${esc(s.heroName)}</b>${tagHtml}　${esc((s.skills ?? []).join(' + ') || '—（语料该格全缺）')}｜加点 ${esc(s.points ?? '—（原文未给）')}${treasure}</div>`;
              })
              .join('');
            return `<div class="cp-team pick"><div class="thead"><b>${esc(p.name)}</b><span class="meta">${p.cost}C · 置信 ${esc(p.confidence ?? '—')}${wr != null ? ` · 复核 ${(wr * 100).toFixed(1)}%` : ''}</span><span class="badge b2">满配</span></div>${slotsHtml}</div>`;
          })
          .join('')
      : `<h2>推荐出战</h2><p class="cp-note">没有战法全齐的队伍——宁缺毋滥，一支都不推。</p>`;

    const bCards = bTeams
      .map((b) => {
        const slotHtml = b.slots
          .map((s) => {
            const have = (s.skills ?? []).length
              ? (s.skills ?? []).map((n) => `<span class="chip ok">${esc(n)}</span>`).join('')
              : '<span class="chip none">无战法</span>';
            const miss =
              s.need > 0
                ? ` <span class="gap">缺 ${s.need} 个战法 → ${s.cands
                    .map((n) => `<span class="chip miss">${esc(n)}</span>`)
                    .join(' 或 ')}` +
                  (s.cands.length > s.need ? `（任选 ${s.need} 个战法）` : '') +
                  (s.chain?.length
                    ? `<span class="src">语料档位：${esc(s.chain.join(' / '))}${s.alts.length ? ` · 备选 ${esc(s.alts.join(' / '))}` : ''}</span>`
                    : '') +
                  '</span>'
                : '';
            const btag = heroTag(s.heroId);
            const btagHtml = btag ? `<span class="cp-slot-tag">${esc(btag)}</span>` : '';
            return `<div class="cp-slot"><span class="pos">${esc(s.pos)}</span><b>${esc(s.heroName)}</b>${btagHtml}　${have}${miss}</div>`;
          })
          .join('');
        const cls = b.needTotal <= 2 ? 'b2' : b.needTotal === 3 ? 'b3' : 'b4';
        const mh = b.missingHeroes ?? [];
        const heroMiss = mh.length ? `<div class="heroMiss">缺将：${esc(mh.join('、'))}</div>` : '';
        return `<div class="cp-team"><div class="thead"><b>${esc(b.name)}</b><span class="meta">${b.cost}C · 置信 ${esc(b.confidence ?? '—')}</span><span class="badge ${cls}">补 ${b.needTotal} 个战法解锁</span></div>${slotHtml}${heroMiss}</div>`;
      })
      .join('');

    const rejects = [
      ...(plan.rejectedByGate ?? []).map((r) => `✗ ${r.name}：${r.why}`),
      ...(plan.rejectedByClash ?? []).map((r) => `⚔ ${r.name}：${r.why ?? ''}${r.lost ? `（${r.lost}）` : ''}`),
    ];

    resultEl.innerHTML = `
      ${when ? `<div class="cp-meta">结果落盘 ${when}</div>` : ''}
      <div class="cp-cards">
        ${statCard(counts.A, '完整可配（推荐）', 'okk')}
        ${statCard(counts.B, '没配完（缺战法，列缺口）', 'mid')}
      </div>
      ${pickedHtml}
      ${bCards ? `<h2>没配完的队伍 ${bTeams.length} 支（按补齐成本排序）</h2><p class="cp-note">绿 chip = 号里实有战法；红 chip = 语料指定但缺的。</p>${bCards}` : ''}
      ${rejects.length ? `<h2>被闸 / 争抢放弃</h2>${rejects.map((r) => `<div class="cp-reject">${esc(r)}</div>`).join('')}` : ''}
    `;
  }

  /* ── 真跑（号档 id 直传，服务端临时文件跑完即删） ── */
  async function run(): Promise<void> {
    if (ocrBtn.disabled) {
      stateEl.textContent = '截图识别还没结束——等识别完成再配将';
      return;
    }
    const box = loadLocalBoxes().find((b) => b.id === currentBoxId);
    if (!box) {
      stateEl.textContent = '先建一个号档（识别截图，或从 plan 页旧档导入）';
      return;
    }
    runBtn.disabled = true;
    stateEl.textContent = '跑引擎中…';
    try {
      const res = await fetch('/api/corpus-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileName: box.name, heroIds: box.heroIds, skillIds: box.skillIds, want: Number(wantEl.value) || 5, runs: 1 }),
      });
      const reader = res.body!.getReader();
      const dec = new TextDecoder();
      let buf = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split('\n');
        buf = lines.pop() ?? '';
        for (const line of lines) {
          if (!line.trim()) continue;
          const m = JSON.parse(line) as { t: string; line?: string; message?: string; plan?: Plan };
          if (m.t === 'log') {
            /* 运行日志不展示（用户定的）：等结果就行 */
          } else if (m.t === 'done' && m.plan) {
            stateEl.textContent = '完成 ✓';
            saveLastPlan(Date.now(), m.plan);
            render(m.plan, Date.now());
            resultEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } else if (m.t === 'error') {
            stateEl.textContent = `失败：${m.message ?? ''}`;
          }
        }
      }
    } catch (e) {
      stateEl.textContent = `失败：${(e as Error).message}`;
    }
    runBtn.disabled = false;
  }
  runBtn.addEventListener('click', () => void run());

  /* 选完图给个即时反馈（不然选了文件界面没动静） */
  fileInput.addEventListener('change', () => {
    const n = fileInput.files?.length ?? 0;
    if (n) ocrStatus.textContent = `已选 ${n} 张截图——点「识别截图建档」。`;
  });

  /* ── 首屏：只读浏览器本地缓存（服务端不留任何结果） ── */
  void (async () => {
    const last = loadLastPlan();
    if (last) {
      stateEl.textContent = '上次结果（本机浏览器缓存）· 点「开始配将」重跑';
      render(last.plan, last.at);
    } else {
      stateEl.textContent = '选号档，点「开始配将」';
    }
  })();
}
