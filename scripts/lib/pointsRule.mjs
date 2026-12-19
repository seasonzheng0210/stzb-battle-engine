/**
 * 加点推断规则（2026-12-11 用户定稿，唯一权威实现）
 * ---------------------------------------------------------------------------
 * 用户口径（原话）：
 *   ① 夏侯惇一律加攻
 *   ② 带神兵大赏的武将一律加谋略
 *   ③ 赵云一律加攻
 *   ④ 典韦一律加攻击
 *   ⑤ 战法中没有明确写伤害率受什么影响的一律加攻
 *   ⑥ 除非攻略有特殊指名其他加点
 *
 * 落地为优先级链（高 → 低）：
 *   hero     武将专规：夏侯惇 / 赵云 / 典韦 → 全攻
 *   shenbing 携带「神兵天降」或「大赏三军」→ 全谋
 *   skill    战法（主战法＋携带战法）写明「受X属性影响」→ 该属性
 *   default  兜底 → 全攻
 * ⑥ 由调用方保证：有攻略补证（hero_advice 的 points）时**不调本函数**，直接用攻略值。
 *
 * 本模块同时被 `_gen_team_list.mjs`（总表展示）与 `_apply_points_rule.mjs`（写回语料）引用，
 * 避免两处逻辑漂移导致「表上写全谋、库里写全攻」。
 */

export const POINTS_RULE_VERSION = '2026-12-11';
export const POINTS_SOURCE = '规则推断·2026-12-11 用户加点规则（夏侯惇/赵云/典韦→攻；神兵大赏→谋；战法写明属性影响→该属性；其余默认攻）';

const ATTR = { 攻击: '全攻', 防御: '全防', 谋略: '全谋', 速度: '全速' };

/** 去括号/间隔注释，取武将本名：「夏侯惇(螃蟹队②；主坦)」→「夏侯惇」 */
export function heroBaseName(name) {
  return String(name ?? '')
    .replace(/[（(].*$/, '')
    .replace(/[·・].*$/, '')
    .trim();
}

/**
 * @param {object} p
 * @param {string} p.heroName     槽位武将名（可带括号注释）
 * @param {string} [p.mainDesc]   主战法满级描述
 * @param {string[]} [p.skillNames] 携带战法名（priority + required + alternatives）
 * @param {(n:string)=>string} [p.descOf] 战法名 → 描述
 * @returns {{v:string, why:string, rule:'hero'|'shenbing'|'skill'|'default'}}
 */
export function inferPoints({ heroName, mainDesc = '', skillNames = [], descOf = () => '' }) {
  const base = heroBaseName(heroName);

  // ① 武将专规
  if (/夏侯惇|赵云|典韦/.test(base)) {
    return { v: '全攻', why: `武将规则：${base} 一律加攻`, rule: 'hero' };
  }

  // ② 神兵 / 大赏
  if (skillNames.some((n) => /神兵天降|大赏三军/.test(String(n)))) {
    return { v: '全谋', why: '携带神兵天降/大赏三军 → 一律加谋略', rule: 'shenbing' };
  }

  // ③ 战法写明「(伤害率)受X属性影响」
  const descs = [mainDesc];
  for (const n of skillNames) {
    const d = descOf(String(n));
    if (d) descs.push(d);
  }
  const all = descs.join(' ');
  const m = all.match(/伤害率受(攻击|防御|谋略|速度)属性影响/) || all.match(/受(攻击|防御|谋略|速度)属性影响/);
  if (m) return { v: ATTR[m[1]], why: `战法写明受${m[1]}属性影响`, rule: 'skill' };

  // ⑤ 兜底
  return { v: '全攻', why: '战法未写明受属性影响 → 默认加攻', rule: 'default' };
}
