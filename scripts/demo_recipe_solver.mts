/**
 * 配方求解演示（`npm run teams:solve`）
 * 用《26年2月：司马懿配队大全》这一篇的 16 条配方，跑 5 个真实场景。
 */
import { loadRecipes, renderResults, solveBox, solveMultiTeams, type Box } from './lib/recipeSolver';

const store = loadRecipes();

const ALL_HEROES = [
  'h24', 'h794', 'h807', 'h553', 'h23', 'h28', 'h27', 'h25', 'h630', 'h771', 'h618',
  'h16', 'h477', 'h619', 'h526', 'h787', 'h478', 'h791', 'h31', 'h708', 'h709',
  'h604', 'h443', 'h32', 'h474', 'h693', 'h705', 'h806',
];
const ALL_SKILLS = [
  'zhongmou_buxie', 'heneishize', 'shenbing_tianjiang', 'dashang_sanjun', 'kongcheng',
  'fanji_zhence', 'zhanbi_duanjin', 'panzhen_shanshou', 'jiuzhan_shumou', 'yifudangguan',
  'xianqu_tuji', 'wenfa', 'xiansheng_duoren', 'wangfeng_erjiang', 'bugong', 'jueshui_edi',
  'sanshu_qimou', 'leishi_yingji', 'lianzhong_dingqi', 'biqi_fengmang', 'wuxin_lianzhan',
  'shenmou_yuanlv', 'zhengshi_zhibian', 'sanjun_zhizhong', 'hunshui_moyu', 'libing_mousheng',
  'fengsheng_heli', 'yanfen_jizhen', 'shengbing_qiuzhan', 'shengdi_yiqiang', 'bingwu_changshi',
  'youdi_shenru', 'lingwu_kongxuan', 'dangyangqiao',
];

const line = (s: string): void => {
  console.log('\n' + '='.repeat(78));
  console.log(s);
  console.log('='.repeat(78));
};

// ① 单队独立：box 里每本战法各一本，逐队判「能不能配」
line('场景 1｜box 全齐 · 逐队独立判定（不争战法）→ 应该 16 支全满配');
console.log(renderResults(solveBox(store, { heroes: ALL_HEROES, skills: ALL_SKILLS }), 4));

// ② 武将平替
line('场景 2｜没有荀彧（魏汉都没有），只有李儒 → 大营位换将，六格战法原样不动');
const noXunyu = solveBox(store, { heroes: ALL_HEROES.filter((h) => h !== 'h24' && h !== 'h794'), skills: ALL_SKILLS });
const hit = noXunyu.filter((r) => r.status !== 'blocked' && r.subs.length);
console.log(`${noXunyu.filter((r) => r.status === 'full').length} 支仍满配（不吃荀彧）· ${hit.length} 支靠换将救回来 · ${noXunyu.filter((r) => r.status === 'blocked').length} 支无解`);
console.log(renderResults(hit, 3));

// ③ 战法平替
line('场景 3｜没有反计之策，只有战必断金 → 前锋第二本走原文「反计/战必」的并列');
const noFanji = solveBox(store, { heroes: ALL_HEROES, skills: ALL_SKILLS.filter((s) => s !== 'fanji_zhence') });
console.log(renderResults(noFanji.filter((r) => r.status !== 'blocked'), 3));

// ④ 小 box：看缺口清单
line('场景 4｜小 box（荀彧+司马懿+朱儁+曹操+王异，只 6 本战法）→ 缺口清单是重点');
console.log(
  renderResults(
    solveBox(store, {
      heroes: ['h24', 'h807', 'h553', 'h23', 'h28'],
      skills: ['zhongmou_buxie', 'heneishize', 'shenbing_tianjiang', 'dashang_sanjun', 'kongcheng', 'fanji_zhence'],
    }),
    4,
  ),
);

// ⑤ 组队模式：一本战法只能进一支
line('场景 5｜组队模式（一本战法只能进一支，最多 5 队）→ 同一篇攻略最多能同时出几支');
const multi = solveMultiTeams(store, { heroes: ALL_HEROES, skills: ALL_SKILLS }, 5);
console.log(renderResults(multi.teams));
console.log(`\n另有 ${multi.skipped.length} 支排不进（战法被这 ${multi.teams.length} 队占完）：`);
for (const s of multi.skipped.slice(0, 6)) {
  console.log(`  · ${s.name}（最佳可解分 ${(s.score * 100).toFixed(0)}）`);
}
