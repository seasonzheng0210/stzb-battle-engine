/** 打印当前比赛池规模（带 engineNote 或含非 5 星将的不参赛） */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const hsRaw = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/data/heroes.json'), 'utf8'));
const HEROES: any[] = Array.isArray(hsRaw) ? hsRaw : hsRaw.heroes ?? [];
const POOL_IDS = new Set(HEROES.filter((h: any) => h.rarity === '5星').map((h: any) => String(h.id)));

const vt = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/data/guides/verified_teams.json'), 'utf8'));
const teams: any[] = vt.teams ?? [];

const playable = teams.filter(
  (t: any) => !t.engineNote && (t.slots ?? []).every((s: any) => POOL_IDS.has(String(s.heroIds?.[0]))),
);
console.log(playable.length);
