/**
 * `kb_search.mjs` 的类型声明（它是零依赖 ESM，tsc 认不出来，这里补一张皮）
 * 只声明**被 TS 侧引用到的**那部分，别在这里重复实现。
 */
export interface KbEvidence {
  title: string;
  url: string;
  source: '官网' | '大神' | '知乎';
  snippet: string;
}
export interface KbCard {
  id: string;
  type: 'system' | 'hero' | 'lineup' | 'skill' | 'mechanic' | 'scene';
  name: string;
  aliases: string[];
  fields: Record<string, unknown>;
  text: string;
  evidence: KbEvidence[];
}
export interface KbHit {
  card: KbCard;
  score: number;
}
export interface KbResult {
  query: string;
  normalized: string;
  aliasApplied: string[];
  total: number;
  matched: number;
  hits: KbHit[];
}
export interface KbDb {
  generatedAt: string;
  source: Record<string, number>;
  total: number;
  byType: Record<string, number>;
  withEvidence: number;
  aliasIndex: Record<string, string>;
  cards: KbCard[];
}

export function loadKb(root?: string): KbDb;
export function tokenize(s: string): string[];

export class KnowledgeBase {
  constructor(db: KbDb);
  readonly cards: KbCard[];
  readonly N: number;
  search(query: string, opts?: { top?: number; types?: string[] }): KbResult;
  get(idOrName: string): KbCard | null;
  normalize(q: string): { q: string; applied: string[] };
  entityBoost(q: string): Map<string, number>;
}
