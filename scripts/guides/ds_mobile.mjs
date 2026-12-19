/**
 * 解析 m.ds.163.com（网易大神移动站）的文章正文
 * ---------------------------------------------------------------------------
 * 关键事实（2026-10-27 实测）：
 *   · `ds.163.com/article/<id>/` → **302**，抓不到
 *   · `ds.163.com/feed/<id>/`    → **302**
 *   · `m.ds.163.com/article/<id>/` → **200 + window.__NUXT__**（Nuxt 2 SSR 数据）
 *
 * 之前 2026-10-25 的结论「大神抓不了」是因为试的是桌面域。移动站是通的。
 *
 * `__NUXT__` 是 `(function(a,b,c,…){…}(…))` 形式，纯数据 + 立即执行函数，
 * 用 `node:vm` 在**独立上下文 + 超时**里求值即可，不碰宿主全局。
 */
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';

const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1';

export async function fetchArticle(id) {
  const url = `https://m.ds.163.com/article/${id}`;
  const r = await fetch(url, {
    headers: { 'user-agent': UA, accept: 'text/html' },
    signal: AbortSignal.timeout(20_000),
  });
  if (!r.ok) return { ok: false, status: r.status, url };
  const html = await r.text();

  // 取 window.__NUXT__=(...)  到 </script>
  const start = html.indexOf('window.__NUXT__=');
  if (start < 0) return { ok: false, status: 'no_nuxt', url };
  const tail = html.slice(start + 'window.__NUXT__='.length);
  const end = tail.indexOf('</script>');
  const expr = tail.slice(0, end > 0 ? end : tail.length).trim().replace(/;$/, '');

  let data;
  try {
    const ctx = vm.createContext(Object.create(null));
    data = vm.runInContext(`(${expr})`, ctx, { timeout: 2000 });
  } catch (e) {
    return { ok: false, status: 'nuxt_eval_failed', error: String(e.message), url };
  }

  // 正文藏在 data.state / data.data 的某个 article 节点里，递归找最长的 content
  let best = null;
  const seen = new Set();
  const walk = (node) => {
    if (!node || typeof node !== 'object' || seen.has(node)) return;
    seen.add(node);
    if (typeof node.content === 'string' && node.content.length > 200) {
      if (!best || node.content.length > best.content.length) best = node;
    }
    for (const v of Object.values(node)) {
      if (v && typeof v === 'object') walk(v);
    }
  };
  walk(data);

  if (!best) return { ok: false, status: 'no_content', url };

  // content 是**一个整体 JSON**（不是 HTML、也不是多块拼接），形如：
  //   { "type":6, "body":{ "text":"摘要", "title":"标题", "longText":"<p>正文…</p>",
  //                        "media":[…] } }
  // ⚠️ `body.text` 只是**摘要**，正文在 `body.longText`（HTML）。
  //    之前把整个 JSON 当纯文本，字数虚高且首段全是 JSON 噪音。
  let raw = best.content;
  let title = best.title ?? '';
  try {
    const parsed = JSON.parse(raw);
    const body = parsed?.body ?? parsed;
    title = body?.title ?? title;
    raw = body?.longText ?? body?.text ?? raw;
  } catch {
    // 不是 JSON → 当 HTML 处理（老文章）
  }
  // longText 里偶尔混进 `\u003C` 这类转义
  raw = raw.replace(/\\u003C/g, '<').replace(/\\u003E/g, '>').replace(/\\"/g, '"');

  const text = raw
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return {
    ok: true,
    url,
    id,
    title: title || best.title || '',
    author: best.author?.name ?? best.user?.nickname ?? '',
    publishedAt: best.publishedAt ?? best.createTime ?? '',
    chars: text.length,
    text,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ids = process.argv.slice(2);
  const list = ids.length ? ids : ['5d56b294f7feba0c79b6f8e5'];
  for (const id of list) {
    const r = await fetchArticle(id);
    if (!r.ok) {
      console.log(`✗ ${id} → ${r.status} ${r.error ?? ''}`);
      continue;
    }
    console.log(`✓ ${id} 「${r.title}」 ${r.chars} 字`);
    console.log('  ' + r.text.slice(0, 160).replace(/\n/g, ' '));
  }
}
