import type { SyllablePool, Words } from "@wordbombio/sdk";
import type { Difficulty } from "./options.js";
import { BANDS, POOL_SIZE, SHIFT, TIER_BAND, type Tier } from "./tuning.js";

export type Pools = Record<Tier, SyllablePool>;

export class Supply {
  private readonly bands: SyllablePool[];

  constructor(words: Words) {
    this.bands = BANDS.map((difficulty) => words.pool({ difficulty, size: POOL_SIZE }));
  }

  pools(difficulty: Difficulty): Pools {
    const band = (tier: Tier) => this.bands[Math.min(Math.max(TIER_BAND[tier] + SHIFT[difficulty], 0), this.bands.length - 1)];
    return { easy: band("easy"), mid: band("mid"), hard: band("hard") };
  }
}

export async function warmUp(pools: Pools, languages: readonly string[]): Promise<boolean> {
  const ready = (language: string) => Promise.any(Object.values(pools).map((pool) => pool.ready(language))).then(() => true, () => false);
  const results = await Promise.all(languages.map(ready));
  return results.every(Boolean);
}
