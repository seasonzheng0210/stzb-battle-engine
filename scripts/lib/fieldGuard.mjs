/**
 * 字段写入守卫（2026-12-06）
 * ---------------------------------------------------------------------------
 * 起因：`scripts/_hot_rebuild.mts` 为了让引擎能跑，用「第一个合法值」把加点/兵种/特性/宝物
 * 补满，还挂上了原文的出处标签；这些值经 `build_verified_teams_step1.mts` 落进语料，
 * 之后被"不覆盖已有值""溯源审计（队伍级）""合法性测试"全部当成事实，一路活到今天。
 *
 * 结论：**"不许无出处写入"必须是代码里绕不过去的约束，不能靠人记得。**
 * 所有写 `verified_teams.json` 装配字段的脚本，统一走这里的函数。
 * （原 `hot_presets.json` 于 2026-12-12 随预设层整层删除，已不在守卫范围）
 *
 * 约定：
 *   · 装配字段 = points / secondaryTroop / secondaryTraits / treasure（+ suggest.*）
 *   · 每个值必须带 `src`（人写的出处：攻略标题/原文引句/阵容库条目/用户指定）
 *   · 出处统一记在 `obj._src[key]`，删除记录在 `obj._cleared[]`（可回填、可审计）
 *   · 没有出处就**不写**（`trySetField` 返回 false）或**抛错**（`setField`）
 *
 * 用法：
 *   import { setField, trySetField, clearField, unsourcedFields } from './lib/fieldGuard.mjs';
 *   setField(slot, 'points', '全谋', '引证·寒风摧胆魏智详细解析');   // 没 src 直接 throw
 *   if (!trySetField(slot, 'points', v, src)) { /* 诚实留空 *\/ }
 *   clearField(slot, 'points', '预设泄漏（无出处）', { leakFrom: ['hot-b-xxx'] });
 */
export const PROVENANCE_KEYS = ['points', 'secondaryTroop', 'secondaryTraits', 'treasure'];

const norm = (src) => String(src ?? '').trim();

/** 写入并强制出处。缺 src 直接抛错——不允许"先写上以后再补"。 */
export function setField(obj, key, value, src) {
  const s = norm(src);
  if (!s) {
    throw new Error(
      `[fieldGuard] 拒绝写入 ${key}=${JSON.stringify(value)}：缺少出处 src。` +
        `没有出处就留空（trySetField / clearField），不要编默认值。`,
    );
  }
  obj[key] = value;
  obj._src ??= {};
  obj._src[key] = s;
  return true;
}

/** 有出处才写，没有就跳过（返回 false）。用于"能填就填，不能填就诚实留空"的回填场景。 */
export function trySetField(obj, key, value, src) {
  if (!norm(src)) return false;
  return setField(obj, key, value, src);
}

/** 删除字段并留痕（值、原因、时间），便于人工回填与审计复核。 */
export function clearField(obj, key, reason, extra = {}) {
  if (!(key in obj)) return false;
  const prev = obj[key];
  delete obj[key];
  obj._cleared ??= [];
  obj._cleared.push({ field: key, value: prev, reason: norm(reason) || '(未写原因)', at: new Date().toISOString().slice(0, 10), ...extra });
  return true;
}

/** 列出有值但没出处的字段（给自检/测试用）。 */
export function unsourcedFields(obj, keys = PROVENANCE_KEYS) {
  return keys.filter((k) => {
    const v = obj?.[k];
    const empty = v == null || v === '' || (Array.isArray(v) && v.length === 0);
    if (empty) return false;
    if (norm(obj?.pointsSource) && k === 'points') return false;
    if (norm(obj?.source) && k !== 'points') return false; // suggest.* 形态：{value, source}
    return !norm(obj?._src?.[k]);
  });
}
