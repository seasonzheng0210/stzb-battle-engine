/**
 * 对手池 = 制作人固定测试集 ∪ 用户自己加进去的队伍。
 * ---------------------------------------------------------------------------
 * 固定集随站发布（`web/data/opponent_benchmark.json`），用户和模型都删不掉。
 * 用户添加落在另一把 localStorage 键里，和固定集合并后给顾问与实战胜率页共用。
 *
 * 用户 2026-12-12：「我不需要什么预设不预设，整个语料库都是两两互打，引擎只是一个评分工具」
 * → `web/data/hot_presets.json` / `web/hotPresets.ts` / `web/presetStore.ts` / `web/presetPanel.ts`
 *   整层已删；这里的「从阵容预设加入对手池」入口（原 `addPresetToPool` / `addPresetIdToPool`）
 *   随之作废，只剩「固定集 + 手存/导入的用户条目」两条来源。
 */
import type { TroopType } from '../src/engine/types';
import { HERO_RECORDS } from './heroes';
import type { SlotState } from './teamEditor';
import type { SlotCfg, ViewCfg } from './teamConfig';
import benchmarkJson from './data/opponent_benchmark.json';

/** 用户添加的对手（不含固定集） */
export const EXTRA_POOL_KEY = 'dsh-advisor-opponents-extra-v1';
/** 旧版 L4 对手池。第一次读取时迁进用户添加，之后以新键为准。 */
export const LEGACY_POOL_KEY = 'dsh-battle-sim-opponents-v1';
/**
 * 被用户**关闭**的对手 id（不参与胜率比较）。固定集与自加共用这一把键。
 * 关闭 = 保留配置、只从「参与比较」的池子里摘出去 —— 这是固定集唯一的「停用」入口（它删不掉）。
 */
export const DISABLED_POOL_KEY = 'dsh-advisor-opponents-off-v1';

export type PoolSource = 'benchmark' | 'user';

/** 对手池里的一队 */
export interface PoolEntry {
  id: string;
  /** 展示名 */
  note: string;
  cfg: ViewCfg;
  source: PoolSource;
  /**
   * 是否参与胜率比较。缺省 `true`；由 `loadMergedPool` 按「已关闭」名单填充
   * （用户条目落盘时不写这一位 —— 它是派生态，不是配置）。
   */
  enabled?: boolean;
}

/** 合并后的池子（固定集版本号写进证据，便于复现） */
export interface MergedPool {
  version: string;
  entries: PoolEntry[];
  /** 已关闭的对手 id（升序；进指纹，开关一变缓存就不复用） */
  disabled: string[];
}

interface BenchmarkFile {
  version: string;
  entries: Array<{ id: string; note: string; cfg: ViewCfg }>;
}

const BENCHMARK = benchmarkJson as BenchmarkFile;

/** 只读写两把方法，方便单测注入内存存储 */
export interface PoolStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const ENV: Pick<ViewCfg, 'morale' | 'enemy' | 'rounds' | 'manual'> = {
  morale: 120,
  enemy: { defense: 150, strategy: 100, troopType: 'infantry' },
  rounds: 8,
  manual: { boostCaused: 0, boostTaken: 0, reduce: 0 },
};

/** 深拷贝（固定集不能被页面上的编辑改掉内存里的原件） */
function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

/** 浏览器存储；不可用时返回 null（只剩固定集，不抛） */
export function defaultPoolStorage(): PoolStorage | null {
  try {
    const s = (globalThis as { localStorage?: PoolStorage }).localStorage;
    return s ?? null;
  } catch {
    return null;
  }
}

/** 固定测试集（每次返回新拷贝） */
export function loadBenchmark(): PoolEntry[] {
  return (BENCHMARK.entries ?? [])
    .map((e) => ({
      id: String(e.id),
      note: String(e.note || e.id),
      cfg: clone(e.cfg),
      source: 'benchmark' as const,
    }))
    .filter((e) => e.id && Array.isArray(e.cfg?.slots) && e.cfg.slots.length >= 3);
}

/** 固定集版本号（证据与缓存键用） */
export function benchmarkVersion(): string {
  return String(BENCHMARK.version ?? '0');
}

/** 这个 id 是不是固定集 */
export function isBenchmarkId(id: string): boolean {
  return loadBenchmark().some((e) => e.id === id);
}

function readRawExtras(storage: PoolStorage | null): PoolEntry[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(EXTRA_POOL_KEY);
    if (raw === null) return migrateLegacy(storage);
    const parsed = JSON.parse(raw) as PoolEntry[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((e) => e && typeof e.id === 'string' && e.cfg && Array.isArray(e.cfg.slots))
      .map((e) => ({ ...clone(e), source: 'user' as const }));
  } catch {
    return [];
  }
}

/** 旧 L4 池子迁到用户添加。备注与固定集相同的不重复迁。 */
function migrateLegacy(storage: PoolStorage): PoolEntry[] {
  let legacy: Array<{ id?: string; note?: string; cfg?: ViewCfg }> = [];
  try {
    const raw = storage.getItem(LEGACY_POOL_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Array<{ id?: string; note?: string; cfg?: ViewCfg }>;
      if (Array.isArray(parsed)) legacy = parsed;
    }
  } catch {
    legacy = [];
  }
  const benchNotes = new Set(loadBenchmark().map((e) => e.note));
  const extras: PoolEntry[] = [];
  legacy.forEach((e, i) => {
    if (!e?.cfg || !Array.isArray(e.cfg.slots) || e.cfg.slots.length < 3) return;
    const note = String(e.note || `对手 ${i + 1}`);
    if (benchNotes.has(note)) return;
    extras.push({
      id: e.id && !isBenchmarkId(e.id) ? e.id : `user-legacy-${i}`,
      note,
      cfg: clone(e.cfg),
      source: 'user',
    });
  });
  writeExtras(extras, storage);
  return extras;
}

function writeExtras(entries: PoolEntry[], storage: PoolStorage | null): void {
  if (!storage) return;
  try {
    storage.setItem(EXTRA_POOL_KEY, JSON.stringify(entries.map((e) => ({ ...e, source: 'user' }))));
  } catch {
    /* 配额满 / 隐私模式：这一次不持久化 */
  }
}

/** 用户添加的队伍（不含固定集） */
export function loadExtras(storage: PoolStorage | null = defaultPoolStorage()): PoolEntry[] {
  return readRawExtras(storage);
}

/** 覆盖写入用户添加。固定集条目会被丢掉，避免写进用户键。 */
export function saveExtras(entries: PoolEntry[], storage: PoolStorage | null = defaultPoolStorage()): void {
  writeExtras(entries.filter((e) => e.source !== 'benchmark' && !isBenchmarkId(e.id)), storage);
}

/** 已关闭的对手 id（读不出来 / 存储不可用 → 空集，等价于「全开」） */
export function loadDisabledIds(storage: PoolStorage | null = defaultPoolStorage()): Set<string> {
  if (!storage) return new Set();
  try {
    const raw = storage.getItem(DISABLED_POOL_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    return new Set(Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : []);
  } catch {
    return new Set();
  }
}

function writeDisabledIds(ids: ReadonlySet<string>, storage: PoolStorage | null): void {
  if (!storage) return;
  try {
    storage.setItem(DISABLED_POOL_KEY, JSON.stringify([...ids].sort()));
  } catch {
    /* 配额满 / 隐私模式：这一次不持久化 */
  }
}

/**
 * 合并：固定集在前，用户添加在后。
 * 用户条目若 id 撞上固定集，丢掉（固定集优先）。`disabled` 里的 id 标 `enabled: false`（仍留在 entries 里，
 * 面板要列出它们才能再打开）。
 */
export function mergePool(
  benchmark: PoolEntry[],
  extras: PoolEntry[],
  disabled: ReadonlySet<string> = new Set()
): MergedPool {
  const benchIds = new Set(benchmark.map((e) => e.id));
  const users = extras.filter((e) => e.source !== 'benchmark' && !benchIds.has(e.id));
  const entries = [...benchmark.map(clone), ...users.map(clone)].map((e) => ({ ...e, enabled: !disabled.has(e.id) }));
  return { version: benchmarkVersion(), entries, disabled: [...disabled].sort() };
}

/**
 * 读合并后的对手池。
 * 缺省只给**已开启**的（胜率比较 / 顾问工具走这条）；`includeDisabled: true` 给面板用（要列出开关）。
 */
export function loadMergedPool(
  storage: PoolStorage | null = defaultPoolStorage(),
  opts: { includeDisabled?: boolean } = {}
): MergedPool {
  const pool = mergePool(loadBenchmark(), loadExtras(storage), loadDisabledIds(storage));
  if (opts.includeDisabled) return pool;
  return { ...pool, entries: pool.entries.filter((e) => e.enabled !== false) };
}

/** 证据用的池子指纹：固定集版本 + 已启用自加条目 + 已关闭条目（开关一变指纹就变，缓存不串） */
export function poolFingerprint(pool: MergedPool = loadMergedPool()): string {
  const extras = pool.entries.filter((e) => e.source === 'user' && e.enabled !== false).map((e) => e.id);
  return `${pool.version}|${extras.join(',')}|off:${(pool.disabled ?? []).join(',')}`;
}

/**
 * 开启 / 关闭一条对手。关闭 = 保留配置、但不参与胜率比较。
 * 固定集删不掉，这里是它唯一的「停用」入口；自加条目也共用同一把开关。
 */
export function setOpponentEnabled(
  id: string,
  enabled: boolean,
  storage: PoolStorage | null = defaultPoolStorage()
): PoolWriteResult {
  const hit = loadMergedPool(storage, { includeDisabled: true }).entries.find((e) => e.id === id);
  if (!hit) return { ok: false, message: `对手池里没有条目 ${id}` };
  const ids = loadDisabledIds(storage);
  if (enabled) ids.delete(id);
  else ids.add(id);
  writeDisabledIds(ids, storage);
  return {
    ok: true,
    message: enabled ? `已开启「${hit.note}」` : `已关闭「${hit.note}」——不参与胜率比较`,
  };
}

/**
 * 三槽配置 → 可进引擎的 ViewCfg。空槽 / 不足 3 将返回 null。
 * （原 `presetToViewCfg`：原先收整条「阵容预设」。预设层已删，现在只收槽位数组，
 *   名字保留是为了不动 `scripts/lib/layeredPool.ts` 等既有调用点。）
 */
export function presetToViewCfg(preset: { slots: SlotState[] }): ViewCfg | null {
  const slots = preset.slots.slice(0, 3);
  if (slots.length < 3 || slots.some((s) => !s.heroId)) return null;
  return {
    slots: slots.map((s) => slotFromPreset(s)),
    ...clone(ENV),
  };
}

function slotFromPreset(s: SlotState): SlotCfg {
  const rec = s.heroId ? HERO_RECORDS[s.heroId] : undefined;
  const troop = (rec?.troopType ?? 'infantry') as TroopType;
  return {
    heroId: s.heroId ?? '',
    level: s.level,
    // ⚠ 必须带 redness：用户预设里存的满红（redness:5）全靠这一行进引擎，
    //    漏了就等于「所有预设对手都是 0 红」——每红 +10 自由属性点 +200 兵力，差 50 点 +1000 兵。
    redness: s.redness ?? 0,
    addAttack: s.freePoints?.attack ?? 0,
    addDefense: s.freePoints?.defense ?? 0,
    addStrategy: s.freePoints?.strategy ?? 0,
    addSpeed: s.freePoints?.speed ?? 0,
    ...(s.secondaryTroop ? { secondaryTroop: s.secondaryTroop } : {}),
    troopType: troop === 'cavalry' || troop === 'archer' || troop === 'infantry' ? troop : 'infantry',
    skillIds: [...(s.extraSkillIds ?? [])],
    ...(s.secondaryTraits?.length ? { traits: [...s.secondaryTraits] } : {}),
    treasure: s.treasure ?? null,
  };
}

export interface PoolWriteResult {
  ok: boolean;
  message: string;
  entry?: PoolEntry;
}

/** 手存 / 导入一条用户队伍（id 已存在则覆盖配置与备注） */
export function upsertUserEntry(entry: PoolEntry, storage: PoolStorage | null = defaultPoolStorage()): PoolWriteResult {
  if (entry.source === 'benchmark' || isBenchmarkId(entry.id)) {
    return { ok: false, message: '固定测试集不能修改' };
  }
  const extras = loadExtras(storage);
  const nextEntry: PoolEntry = { ...clone(entry), source: 'user' };
  const i = extras.findIndex((e) => e.id === nextEntry.id);
  const next = i >= 0 ? extras.map((e, idx) => (idx === i ? nextEntry : e)) : [...extras, nextEntry];
  saveExtras(next, storage);
  // 新条目默认开启；已存在的条目只覆盖配置，**不动开关**（避免导入顺手把用户关掉的队重新打开）
  if (i < 0) {
    const ids = loadDisabledIds(storage);
    if (ids.delete(nextEntry.id)) writeDisabledIds(ids, storage);
  }
  return { ok: true, message: `已保存「${nextEntry.note}」`, entry: nextEntry };
}

/** 移出用户自己加的条目。固定集 id 一律拒绝，池子内容不变。 */
export function removeUserOpponent(id: string, storage: PoolStorage | null = defaultPoolStorage()): PoolWriteResult {
  if (isBenchmarkId(id)) return { ok: false, message: '固定测试集不能删除' };
  const extras = loadExtras(storage);
  if (!extras.some((e) => e.id === id)) return { ok: false, message: `对手池里没有可删除的条目 ${id}` };
  saveExtras(extras.filter((e) => e.id !== id), storage);
  const ids = loadDisabledIds(storage);
  if (ids.delete(id)) writeDisabledIds(ids, storage); // 顺手清掉关闭标记，免得同 id 再加回来是关着的
  return { ok: true, message: '已从对手池移出' };
}
