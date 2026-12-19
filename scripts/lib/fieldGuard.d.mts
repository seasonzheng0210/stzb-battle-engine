/**
 * `fieldGuard.mjs` 的类型声明（2026-12-06）
 * ---------------------------------------------------------------------------
 * 该守卫用 `.mjs` 发布（脚本与测试共用，无需构建步骤），但调用方是 TS
 * （`build_verified_teams_step1.mts` / `tests/field_provenance.test.ts`），
 * 没有声明文件会报 TS7016「隐式 any」。这里补齐签名，实现文件保持不动。
 *
 * 约定：被写入的对象是「槽位/预设条目」这类松散结构，故用 Record<string, any>；
 * 出处记在 `obj._src[key]`，清空记录记在 `obj._cleared[]`。
 */
export declare const PROVENANCE_KEYS: readonly string[];

/** 写入并强制出处：缺 src 直接抛错 */
export declare function setField(
  obj: Record<string, any>,
  key: string,
  value: unknown,
  src?: string,
): boolean;

/** 有出处才写，没出处返回 false（诚实留空） */
export declare function trySetField(
  obj: Record<string, any>,
  key: string,
  value: unknown,
  src?: string,
): boolean;

/** 删除字段并留痕（值/原因/日期 + extra） */
export declare function clearField(
  obj: Record<string, any>,
  key: string,
  reason?: string,
  extra?: Record<string, unknown>,
): boolean;

/** 列出有值但没出处的字段 */
export declare function unsourcedFields(obj: Record<string, any>, keys?: readonly string[]): string[];
