/**
 * 临时探针：用**真实的配将提示词**打本机推理服务，量耗时 + 看 JSON 质量。
 * 跑法：npx tsx scripts/_probe_local_llm.mts
 */
import { llmPlanSystemPrompt, llmPlanUserPrompt, parseLlmJson, validateLlmPlan, type LlmHeroRef } from './advisor/llm';
import { HEROES } from '../web/heroes';

const refs: LlmHeroRef[] = HEROES.slice(0, 18).map((h) => ({
  id: h.id,
  name: h.name,
  troopType: h.troopType === 'cavalry' ? '骑' : h.troopType === 'archer' ? '弓' : '步',
  faction: h.faction,
}));

const heroIdByName = new Map(HEROES.map((h) => [h.name, h.id] as const));

const query = process.argv[2] ?? '蜀国高爆发主动队';
const messages = [
  { role: 'system', content: llmPlanSystemPrompt({ compact: true }) },
  { role: 'user', content: llmPlanUserPrompt(query, refs) },
];

const t0 = Date.now();
const res = await fetch('http://127.0.0.1:5173/api/llm/chat', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ messages, stream: false, temperature: 0 }),
});
const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }>; error?: string };
const ms = Date.now() - t0;
const text = json.choices?.[0]?.message?.content ?? '';

console.log('需求：', query);
console.log('耗时：', (ms / 1000).toFixed(1), 's');
console.log('原始输出：', text.slice(0, 1200));
if (json.error) console.log('错误：', json.error);

const parsed = parseLlmJson(text);
console.log('\n解析 JSON：', parsed ? 'OK' : '失败');
if (parsed) {
  const checked = validateLlmPlan(parsed, { heroIdByName, raw: query, maxTeams: 3 });
  console.log('校验后 intent：', JSON.stringify(checked.intent, null, 1));
  console.log('校验后队伍：', checked.teams.map((t) => t.heroIds.join('/') + ' ' + t.note));
  console.log('丢弃：', checked.dropped);
}
