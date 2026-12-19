/**
 * 武将画像映射：将 web/data/heroes.json 的全量武将映射到网易官方武将库 ID
 * 输入：web/data/heroes.json + 官方 hero.json（本脚本运行前需先下载到 scripts/_official_hero.json）
 * 输出：web/data/portrait_map.json（ourId → { iconId, officialName, uniqueName }）
 *
 * 三类卡的定位口径：
 *  - 普卡：按官方 `name` 精确匹配 + quality=5
 *  - SP 卡（tags 含 'sp'）：官方 JSON 名为基础名，用 is_sp_card=1 + 102xxx 段定位
 *  - XP 卡（name 以 'XP' 开头，如 XP姜维）：官方 JSON 名为基础名，用 `season === 'XP'` 定位
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const ours = JSON.parse(fs.readFileSync(path.join(root, 'web/data/heroes.json'), 'utf8'));
const off = JSON.parse(fs.readFileSync(path.join(__dirname, '_official_hero.json'), 'utf8'));
/** 官方战法库：id → 中文名（用于「skill_init ↔ 库内主战法名」同源消歧） */
const skillExtra = JSON.parse(fs.readFileSync(path.join(root, 'scripts/skill_extra.json'), 'utf8'));
const SKILL_NAME_BY_ID = new Map(skillExtra.map((x) => [x.id, x.name]));

const COUNTRY = { 1: '汉', 2: '魏', 3: '蜀', 4: '吴', 5: '群', 6: '晋' };
const TYPE = { 1: '弓', 2: '步', 3: '骑' };

const map = {};
const problems = [];

/** SP 卡：官方 JSON 中名为基础名（如 赵云），通过 is_sp_card=1 定位，画像用 SP 专属 hero_id（102xxx） */
const SP_BY_BASE = {};
for (const o of off) {
  if (o.is_sp_card === 1 && o.hero_id >= 102000 && o.hero_id < 103000) SP_BY_BASE[o.name] = o.hero_id;
}

for (const h of ours) {
  const isSp = (h.tags || []).includes('sp');
  const isXp = /^XP/.test(h.name);
  /** 查官方库用的名字：SP / XP 前缀都要剥掉（官方 JSON 存的是基础名） */
  const lookupName = isSp ? h.name.replace(/^SP/, '') : isXp ? h.name.replace(/^XP/, '') : h.name;
  const country = COUNTRY[h.faction] ?? h.faction;
  const type = TYPE[`${h.troopType === 'cavalry' ? 3 : h.troopType === 'infantry' ? 2 : 1}`];
  if (isSp && SP_BY_BASE[h.name.replace(/^SP/, '')]) {
    const sid = SP_BY_BASE[h.name.replace(/^SP/, '')];
    map[h.id] = {
      iconId: sid,
      heroId: sid,
      officialName: h.name,
      isSpCard: true,
      note: `q5 ${country}-${type} SP`,
    };
    continue;
  }
  // 候选池构建（2026-10-24 重构）：
  //   原来硬要求 `quality === 5`，导致**四星/三星武将全部匹配不上**（44 个武将无立绘），
  //   而它们在官方表里是有记录的（只是 quality 不是 5）。
  //   现在按二级收窄，每级都只在**能收窄**时才收（收不到就退回上一级）：
  //     ① **星级一致优先**（`quality === 库内星级`）
  //        —— 否则「四星曹操 h100042」会被同阵营同兵种的「五星曹操 100804」抢走
  //           （库内 h100042 的主战法是献刀七星 200042，对应官方 100042 而非 100804）。
  //     ② quality === 5（历史口径，保留为兜底）
  //   「未上线旧版在 CDN 上没卡面」的问题**不在这里解决** —— 改由 `altIds` 备用候选
  //   + 下载脚本的多级回退处理（见下方 altPool 与 download_portraits.mjs），
  //   以免把「已上线优先」凌驾于「season=N / 100xxx 优先」之上（那会错选赛季复刻，
  //   如 h10 吕布 100010 → 130661）。
  let pool = off.filter((o) => o.name === lookupName);
  // XP 卡与同基础名的普卡/SP 卡区分：只取 season='XP' 的那张（如 XP姜维 → 100806 蜀-骑）
  if (isXp) {
    const xpOnly = pool.filter((o) => o.season === 'XP');
    if (xpOnly.length > 0) pool = xpOnly;
  }
  const ourQ = h.rarity === '5星' ? 5 : h.rarity === '4星' ? 4 : 3;
  const sameQ = pool.filter((o) => o.quality === ourQ);
  if (sameQ.length > 0) pool = sameQ;
  const q5 = pool.filter((o) => o.quality === 5);
  if (q5.length > 0 && ourQ === 5) pool = q5;
  let cands = pool;
  if (cands.length === 0) {
    problems.push(`${h.id} ${h.name}: no name match (any quality)`);
    continue;
  }
  // SP 卡优先 is_sp_card=1，普卡优先 is_sp_card=0
  let pick = cands.find((o) => o.is_sp_card === (isSp ? 1 : 0) && COUNTRY[o.country] === country && TYPE[o.hero_type] === type);
  if (!pick) pick = cands.find((o) => o.is_sp_card === (isSp ? 1 : 0) && COUNTRY[o.country] === country);
  if (!pick) pick = cands.find((o) => o.is_sp_card === (isSp ? 1 : 0));
  if (!pick) pick = cands[0];
  // 100xxx 系列优先（102xxx 为 SP 专属、130xxx 为赛季复刻）
  const rank = (id) => (id >= 100000 && id < 101000 ? 0 : id >= 102000 && id < 103000 ? 1 : 2);
  // 2026-10-24：**主战法同源消歧**（最可靠判据）。
  // 同名同星级的官方候选可能有多个（马腾 100605 / 100785 / 130785 三个都是 q5 群骑），
  // 靠阵营/兵种/season 排序**不足以区分**（100605 与 100785 同为 season=N）。
  // 可靠判据：官方候选的 `skill_init` 对应的战法名 == 库内该武将的 `mainSkillName`
  // （马腾 h785 的主战法是伏波扬砂 = 官方 200255 = 100785 ✅；
  //  100605 的 skill_init 200858 是铁马撼岳，不匹配）。
  const ourSkill = h.mainSkillName;
  if (ourSkill) {
    const sameSkill = cands.filter(
      (o) => SKILL_NAME_BY_ID.get(o.skill_init) === ourSkill,
    );
    if (sameSkill.length > 0) {
      sameSkill.sort((a, b) => rank(a.hero_id) - rank(b.hero_id)
        || (a.season === 'N' ? 0 : 1) - (b.season === 'N' ? 0 : 1));
      cands = sameSkill;
      // 收窄后重算 pick（原先算的 pick 可能已不在池内）
      pick = cands.find((o) => o.is_sp_card === (isSp ? 1 : 0) && COUNTRY[o.country] === country && TYPE[o.hero_type] === type)
        || cands.find((o) => o.is_sp_card === (isSp ? 1 : 0) && COUNTRY[o.country] === country)
        || cands.find((o) => o.is_sp_card === (isSp ? 1 : 0))
        || cands[0];
    }
  }
  const same = cands.filter((o) => o.is_sp_card === pick.is_sp_card && COUNTRY[o.country] === country && TYPE[o.hero_type] === type);
  if (same.length > 1) {
    same.sort((a, b) => rank(a.hero_id) - rank(b.hero_id) || (a.season === 'N' ? 0 : 1) - (b.season === 'N' ? 0 : 1));
    pick = same[0];
  }
  // 2026-10-24：**备用候选 id**（同名其他版本）。
  // 有些同名候选的 CDN 上没有卡面（未上线的旧版，如 张鲁 100350 / 戏志才 100311），
  // 首选命中不了时要能回退。收集与 pick **同阵营同兵种同 sp 属性**的其他候选，
  // 按「100xxx → 102xxx → 130xxx」+「season=N 优先」排序（与 pick 同一套偏好）。
  const altPool = cands
    .filter((o) => o.hero_id !== pick.hero_id)
    .filter((o) => o.is_sp_card === pick.is_sp_card && COUNTRY[o.country] === country && TYPE[o.hero_type] === type);
  altPool.sort((a, b) => rank(a.hero_id) - rank(b.hero_id) || (a.season === 'N' ? 0 : 1) - (b.season === 'N' ? 0 : 1));
  const altIds = altPool.map((o) => o.hero_id);
  const altIcons = altPool.map((o) => o.icon_hero_id || o.hero_id);
  map[h.id] = {
    iconId: pick.icon_hero_id || pick.hero_id,
    heroId: pick.hero_id,
    officialName: pick.name,
    isSpCard: pick.is_sp_card === 1,
    ...(altIds.length ? { altIds, altIcons } : {}),
    note: `q${pick.quality} ${COUNTRY[pick.country]}-${TYPE[pick.hero_type]}${pick.is_sp_card ? ' SP' : ''}${
      pick.season === 'XP' ? ' XP' : pick.season !== 'N' ? ' 赛季' : ''
    }`,
  };
}

fs.writeFileSync(path.join(root, 'web/data/portrait_map.json'), JSON.stringify(map, null, 2));
console.log(`mapped: ${Object.keys(map).length} / ${ours.length}`);
for (const p of problems) console.log('PROBLEM:', p);
