import { llmPlanSystemPrompt, llmPlanUserPrompt } from './advisor/llm';
import { parseIntent } from './advisor/intent';
import { HEROES } from '../web/heroes';

const KNOWN = new Set(HEROES.map((h) => h.name));
for (const q of ['我没有吕布，来个流氓队', '流氓队不要吕布', '没吕布没孙权 配个能打的']) {
  const it = parseIntent(q, KNOWN);
  console.log(`\n「${q}」`);
  console.log('  点名将 preferHeroes =', it.preferHeroes);
  console.log('  体系 lineups =', it.lineups);
  console.log('  negated =', it.negated);
  console.log('  matched =', it.matched);
}
console.log('\n===== 系统提示词（compact）=====');
console.log(llmPlanSystemPrompt({ compact: true }));
