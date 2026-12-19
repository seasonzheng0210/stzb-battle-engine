/**
 * 补下载宝物的立绘 / 图标（`public/gears/gear_<id>.jpg` + `gear_<id>_s.jpg`）
 *
 * 背景：宝物库从「只收稀世 36 件」放宽到「全品级 108 件」（2026-10-30 用户要求），
 * 新进来的 72 件本地没有图 → `tests/treasure_data.test.ts` 的立绘断言会红。
 *
 * 数据源：`dateyuan/宝物数据.json` 的 `imageUrl`（大图）/ `iconUrl`（图标）。
 */
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const src = JSON.parse(fs.readFileSync(path.join(root, 'dateyuan/宝物数据.json'), 'utf8')) as {
  treasures: Array<{ id: number; name: string; imageUrl?: string; iconUrl?: string }>;
};
const dir = path.join(root, 'public/gears');
fs.mkdirSync(dir, { recursive: true });

interface Job { url: string; out: string; label: string }
const jobs: Job[] = [];
for (const t of src.treasures) {
  const big = path.join(dir, `gear_${t.id}.jpg`);
  const small = path.join(dir, `gear_${t.id}_s.jpg`);
  if (t.imageUrl && !fs.existsSync(big)) jobs.push({ url: t.imageUrl, out: big, label: `${t.name} 立绘` });
  if (t.iconUrl && !fs.existsSync(small)) jobs.push({ url: t.iconUrl, out: small, label: `${t.name} 图标` });
}

console.log(`待下载 ${jobs.length} 张（已有 ${fs.readdirSync(dir).length} 个文件）`);

const CONC = 8;
let ok = 0;
let fail = 0;
const failed: string[] = [];

async function one(j: Job): Promise<void> {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const res = await fetch(j.url, { signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 500) throw new Error(`太小 ${buf.length}B`);
      fs.writeFileSync(j.out, buf);
      ok += 1;
      return;
    } catch (e) {
      if (attempt === 3) {
        fail += 1;
        failed.push(`${j.label}: ${(e as Error).message}`);
      } else {
        await new Promise((r) => setTimeout(r, 400 * attempt));
      }
    }
  }
}

let idx = 0;
async function worker(): Promise<void> {
  while (idx < jobs.length) {
    const j = jobs[idx]!;
    idx += 1;
    await one(j);
    if ((ok + fail) % 20 === 0) console.log(`  进度 ${ok + fail}/${jobs.length}（失败 ${fail}）`);
  }
}
await Promise.all(Array.from({ length: CONC }, worker));

console.log(`\n完成：成功 ${ok}，失败 ${fail}，目录共 ${fs.readdirSync(dir).length} 个文件`);
if (failed.length) console.log('失败清单:\n  ' + failed.slice(0, 10).join('\n  '));
