import type { SyllablePool, Words } from "@wordbombio/sdk";
import { BANDS, POOL_SIZE, TIER_BAND, type Tier } from "./tuning.js";

export type Pools = Record<Tier, SyllablePool>;

export class Supply {
  private readonly bands: SyllablePool[];

  constructor(words: Words) {
    this.bands = BANDS.map((difficulty) => words.pool({ difficulty, size: POOL_SIZE }));
  }

  pools(): Pools {
    return { easy: this.bands[TIER_BAND.easy], mid: this.bands[TIER_BAND.mid], hard: this.bands[TIER_BAND.hard] };
  }
}

export async function warmUp(pools: Pools, languages: readonly string[]): Promise<boolean> {
  const tries = languages.flatMap((language) => Object.values(pools).map((pool) => pool.ready(language)));
  const results = await Promise.allSettled(tries);
  return results.some((result) => result.status === "fulfilled");
}
