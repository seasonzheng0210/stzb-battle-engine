/**
 * 抓网易官网「宝物库」服务端 JSON → `dateyuan/宝物数据.json`
 * ---------------------------------------------------------------------------
 * 这个脚本原来只存在于注释里（`gen_treasure_data.mjs` 头部写着「由 node scripts/fetch_gear_data.mjs 抓网易官网宝物库 JSON」，
 * 但仓库里没有这个文件），所以宝物数据一直停在 2026-10-23，11 月 4 日上线的
 * 甘肃博物馆联动四组宝物（天问 / 山君 / 镂影 / 奋髯）没进来。2026-12-12 补上。
 *
 * 两个接口（都不需要登录，Referer 给官网即可）：
 *   · gear_id.json            —— 宝物本体：id / name / quality / type / skillName / skillDesc / featureGroup
 *   · gear_feature_extra.json —— 锻造词条组：groupId + featureInfo[] { effectName, effectDesc }
 *
 * 官方**不返回** `affixPool`（某件宝物能锻造出哪些词条），这里按 `featureGroup → groupId` 从词条组补齐，
 * 与仓库既有口径一致（旧文件里 affixPool 就是这么来的）。
 *
 * 用法：node scripts/fetch_gear_data.mjs [--dry]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const OUT = path.join(root, 'dateyuan/宝物数据.json');
const DRY = process.argv.includes('--dry');

const URL_LIST = 'https://g0.gph.netease.com/ngsocial/community/stzb/cfg/gear_id.json?gameid=g10';
const URL_AFFIX = 'https://g0.gph.netease.com/ngsocial/community/stzb/cfg/gear_feature_extra.json?gameid=g10';
const HEADERS = {
  'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
  referer: 'https://stzb.163.com/',
};

const getJson = async (url) => {
  const r = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(40_000) });
  if (!r.ok) throw new Error(`${url} → HTTP ${r.status}`);
  return r.json();
};

const [listRaw, affixRaw] = await Promise.all([getJson(URL_LIST), getJson(URL_AFFIX)]);
const list = Array.isArray(listRaw) ? listRaw : Object.values(listRaw);
const affixGroupsRaw = Array.isArray(affixRaw) ? affixRaw : Object.values(affixRaw);

/** 官方词条组 → 仓库口径 { groupId, affixCount, affixes:[{name,desc}] } */
const affixGroups = affixGroupsRaw
  .map((g) => {
    const info = g.featureInfo ?? g.affixes ?? [];
    return {
      groupId: Number(g.groupId),
      affixCount: info.length,
      affixes: info.map((a) => ({
        name: String(a.effectName ?? a.name),
        desc: String(a.effectDesc ?? a.desc ?? ''),
      })),
    };
  })
  .sort((a, b) => a.groupId - b.groupId);
const poolByGroup = new Map(affixGroups.map((g) => [g.groupId, g.affixes.map((a) => a.name)]));

const CDN_BASE = 'https://g0.gph.netease.com/ngsocial/community/stzb/cn/gears';

const treasures = list
  .map((t) => ({
    id: Number(t.id),
    name: String(t.name),
    quality: String(t.quality ?? ''),
    type: String(t.type ?? ''),
    skillName: String(t.skillName ?? ''),
    skillDesc: String(t.skillDesc ?? ''),
    policyName: String(t.policyName ?? ''),
    policyDesc: String(t.policyDesc ?? ''),
    obtain: String(t.obtain ?? ''),
    condition: String(t.condition ?? ''),
    desc: String(t.desc ?? ''),
    featureGroup: Number(t.featureGroup ?? 0),
    affixPool: poolByGroup.get(Number(t.featureGroup)) ?? [],
    /** 立绘 / 图标（`scripts/fetch_treasure_imgs.mts` 按这两个字段下载） */
    imageUrl: `${CDN_BASE}/watermark/gear_watermark_${t.id}.jpg?gameid=g10`,
    iconUrl: `${CDN_BASE}/gear_icon/gear_icon_${t.id}.jpg?gameid=g10`,
    woodAdvance: t.woodAdvance ?? 0,
    ironAdvance: t.ironAdvance ?? 0,
    woodForge: t.woodForge ?? 0,
    ironForge: t.ironForge ?? 0,
    woodEnchant: t.woodEnchant ?? '',
    ironEnchant: t.ironEnchant ?? '',
  }))
  .sort((a, b) => a.id - b.id);

const byQuality = {};
for (const t of treasures) byQuality[t.quality] = (byQuality[t.quality] ?? 0) + 1;

const out = {
  source: {
    listPage: 'https://stzb.163.com/baowu_list.html',
    detailPage: 'https://stzb.163.com/baowulist/{id}.html',
    treasureListJson: URL_LIST,
    forgeAffixGroupJson: URL_AFFIX,
    imageCdn: {
      watermark: 'https://g0.gph.netease.com/ngsocial/community/stzb/cn/gears/watermark/gear_watermark_{id}.jpg?gameid=g10',
      icon: 'https://g0.gph.netease.com/ngsocial/community/stzb/cn/gears/gear_icon/gear_icon_{id}.jpg?gameid=g10',
    },
    note: '网易官网「宝物库」服务端 JSON，由 scripts/fetch_gear_data.mjs 抓取',
    fetchedAt: new Date().toISOString().slice(0, 10),
  },
  stats: { total: treasures.length, byQuality, affixGroups: affixGroups.length },
  affixGroups,
  treasures,
};

const oldNames = new Set(
  (JSON.parse(fs.readFileSync(OUT, 'utf8')).treasures ?? []).map((t) => t.name),
);
const freshNames = treasures.map((t) => t.name);
const added = freshNames.filter((n) => !oldNames.has(n));
const removed = [...oldNames].filter((n) => !freshNames.includes(n));

console.log(`官方宝物 ${treasures.length} 件（旧 ${oldNames.size}），词条组 ${affixGroups.length} 组`);
console.log(`新增 ${added.length}：${added.join('、') || '无'}`);
console.log(`消失 ${removed.length}：${removed.join('、') || '无'}`);
if (DRY) {
  console.log('--dry：未写盘');
} else {
  fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n', 'utf8');
  console.log(`已写 ${path.relative(root, OUT)}`);
}
