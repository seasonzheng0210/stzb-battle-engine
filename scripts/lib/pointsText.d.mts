// Type declarations for scripts/lib/pointsText.mjs
export declare function pointsFromText(
  text: string,
  fallback?: () => Record<'attack' | 'defense' | 'strategy' | 'speed', number>,
  /**
   * 自由属性总预算（缺省 45 = 45 级白板男将）。
   * 满红跑批必须传真实预算：50 级满红男将 100 点、女将 125 点 ——
   * 漏传不会报错，只会让「全谋」这类写法少一半属性，跑批结果全废。
   */
  budget?: number,
): Record<'attack' | 'defense' | 'strategy' | 'speed', number>;
