/**
 * 修本轮引入的两个问题：
 *   ① 绮阁飘香用了废弃的 targetMode:'single' → 改 'random_single'
 *   ② 机制码脚本的 NEW 列表补上 中郎尽瘁 / 绮阁飘香
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

// ── ① skills.ts：qige_piaoxiang 的 targetMode ──
{
  const p = path.join(root, 'src/data/skills.ts');
  let s = fs.readFileSync(p, 'utf8');
  const i = s.indexOf('qige_piaoxiang: {');
  if (i < 0) {
    console.log('! 找不到 qige_piaoxiang');
  } else {
    const end = s.indexOf('\n  },', i);
    const blk = s.slice(i, end);
    if (blk.includes("targetMode: 'single'")) {
      const nb = blk.replace("targetMode: 'single',", "targetMode: 'random_single',");
      s = s.slice(0, i) + nb + s.slice(end);
      fs.writeFileSync(p, s, 'utf8');
      console.log('✓ 绮阁飘香 targetMode single → random_single');
    } else {
      console.log('· 绮阁飘香 targetMode 已是 random_single');
    }
  }
}

// ── ② 机制码脚本的 NEW 列表 ──
{
  const p = path.join(root, 'scripts/_add_mechanism_codes.mjs');
  let s = fs.readFileSync(p, 'utf8');
  if (s.includes("zhonglang_jincui: '中郎尽瘁'")) {
    console.log('· 机制码 NEW 列表已含中郎尽瘁');
  } else {
    s = s.replace(
      "  mingdian_buxiu: '酩酊不休',",
      "  mingdian_buxiu: '酩酊不休',\n  zhonglang_jincui: '中郎尽瘁',\n  qige_piaoxiang: '绮阁飘香',",
    );
    fs.writeFileSync(p, s, 'utf8');
    console.log('✓ 机制码 NEW 列表补上 中郎尽瘁 / 绮阁飘香');
  }
}
