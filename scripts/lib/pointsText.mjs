/**
 * 加点文本 → 引擎分配（2026-12-07 统一版）
 * ---------------------------------------------------------------------------
 * 之前 6 个评分脚本各抄了一份 `pointsOf()`，语义是「按 攻>防>谋>速 顺序，命中第一个字
 * 就把 45 点全给它」——三个实际后果：
 *   ① 「攻40/谋40」→ 全攻（天平加点被当成单属性全加，评分口径错误）
 *   ② 「半攻半防」→ 全攻
 *   ③ 「15速+全攻」→ 全攻（速度加成被吞掉）
 * 这里统一成一套**可解释**的口径：
 *   1. 带数字的属性对（攻40 / 速15）→ 按数字直接分配，多对全收
 *   2. 「全X」→ X = 45 − 已被数字占用的点数（如「15速+全攻」→ 速15 + 攻30，总量守恒 45）
 *   3. 「半攻半防 / 攻防对半」→ 平分 45（22/23）
 *   4. 单属性（全谋 / 加谋略 / 主加攻 …）→ 45
 *   5. 都不匹配 → 调用方传入的 fallback（引擎 allocatePoints 均衡通用队）
 * 不在白名单/无法理解的写法一律落到 fallback，不编。
 *
 * 用法：
 *   import { pointsFromText } from './pointsText.mjs';
 *   const alloc = pointsFromText(s.points, fallbackBalanced());
 */

const ATTR = {
  攻: 'attack', 攻击: 'attack',
  防: 'defense', 防御: 'defense',
  谋: 'strategy', 谋略: 'strategy',
  速: 'speed', 速度: 'speed',
};
const KEYS = ['attack', 'defense', 'strategy', 'speed'];
/**
 * 默认预算 = 45 点（**45 级白板男将**：每 10 级 10 点）。
 * 2026-12-11 起可传第三参 `budget` 覆盖：满红 50 级男将 100 点、女将 125 点。
 * ⚠️ 「全谋」这类写法必须按真实预算分配，写死 45 会让满红跑批少一半属性却不报错。
 */
const BUDGET = 45;

const zero = () => ({ attack: 0, defense: 0, strategy: 0, speed: 0 });

/** 属性字 → key（长词优先，避免「攻击」里的「攻」抢先） */
function attrKey(chunk) {
  for (const k of ['攻击', '防御', '谋略', '速度', '攻', '防', '谋', '速']) {
    if (chunk.startsWith(k) && ATTR[k]) return ATTR[k];
  }
  return null;
}

export function pointsFromText(text, fallback, budget = BUDGET) {
  // shadow 模块级 BUDGET：本函数内所有「全X / 平分」都按调用方给的预算分配（满红=100/125）
  const BUDGET = budget;
  const s = String(text ?? '');
  const out = zero();
  if (!s.trim()) return fallback ? fallback() : out;

  // ① 数字对：两种语序都收（攻40 / 15速），中间可有空白
  const digits = [];
  const reAttrNum = /(攻击|防御|谋略|速度|攻|防|谋|速)\s*(\d{1,3})/g;
  const reNumAttr = /(\d{1,3})\s*(攻击|防御|谋略|速度|攻|防|谋|速)/g;
  let matched = false;
  const collect = (attrChunk, numChunk) => {
    const k = attrKey(attrChunk);
    if (!k) return;
    const v = Math.min(90, Math.max(0, parseInt(numChunk, 10)));
    digits.push([k, v]);
    matched = true;
  };
  let m;
  while ((m = reAttrNum.exec(s)) !== null) collect(m[1], m[2]); // 攻40
  while ((m = reNumAttr.exec(s)) !== null) collect(m[2], m[1]); // 15速
  if (matched) {
    let used = 0;
    for (const [k, v] of digits) {
      if (out[k] > 0) continue;
      out[k] = v;
      used += v;
    }
    // ② 「全X」补满剩余预算
    const full = /(全|主加|加)(攻击|防御|谋略|速度|攻|防|谋|速)/g;
    let fm;
    while ((fm = full.exec(s)) !== null) {
      const k = attrKey(fm[2]);
      if (k && out[k] === 0) {
        out[k] = Math.max(0, BUDGET - used);
        break;
      }
    }
    return out;
  }

  // ③ 平分：半攻半防 / 攻防对半 / 均分攻防
  if (/半|对半|均分/.test(s)) {
    const attrs = [];
    for (const k of ['攻击', '防御', '谋略', '速度', '攻', '防', '谋', '速']) {
      if (s.includes(k)) {
        const key = ATTR[k];
        if (key && !attrs.includes(key)) attrs.push(key);
      }
    }
    if (attrs.length >= 2) {
      const a = Math.floor(BUDGET / attrs.length);
      attrs.forEach((k, i) => {
        out[k] = i === 0 ? BUDGET - a * (attrs.length - 1) : a;
      });
      return out;
    }
  }

  // ③b 显式「全X / 主加X」优先于其它属性提及（括号内的速度评论不算加点指令）
  const fullRe = /(全|主加)\s*(攻击|防御|谋略|速度|攻|防|谋|速)/;
  const fm2 = fullRe.exec(s);
  if (fm2) {
    const k = attrKey(fm2[2]);
    if (k) {
      out[k] = BUDGET;
      return out;
    }
  }

  // ④ 单属性全加：加谋略 / 攻（唯一属性字面时）
  const present = [];
  for (const k of ['攻击', '防御', '谋略', '速度', '攻', '防', '谋', '速']) {
    if (s.includes(k)) {
      const key = ATTR[k];
      if (key && !present.includes(key)) present.push(key);
    }
  }
  if (present.length === 1) {
    out[present[0]] = BUDGET;
    return out;
  }

  // ⑤ 无法理解 → fallback
  return fallback ? fallback() : out;
}
