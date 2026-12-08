import { WordBombError, type SyllablePool, type Words } from "@wordbombio/sdk";
import type { Difficulty } from "./options.js";
import { BANDS, POOL_SIZE, SHIFT, TIERS, type Tier } from "./tuning.js";

export type Pools = Record<Tier, SyllablePool>;

export class Supply {
  private readonly made = new Map<string, SyllablePool>();

  constructor(private readonly words: Words) {}

  pools(difficulty: Difficulty): Pools {
    return { easy: this.pool("easy", difficulty), mid: this.pool("mid", difficulty), hard: this.pool("hard", difficulty) };
  }

  private pool(tier: Tier, difficulty: Difficulty): SyllablePool {
    const { band, length } = TIERS[tier];
    const range = BANDS[Math.min(Math.max(band + SHIFT[difficulty], 0), BANDS.length - 1)];
    const key = `${range} ${length}`;
    let pool = this.made.get(key);
    if (!pool) {
      pool = this.words.pool({ difficulty: range, length, size: POOL_SIZE });
      this.made.set(key, pool);
    }
    return pool;
  }
}

export async function warmUp(pools: Pools, languages: readonly string[]): Promise<boolean> {
  const ready = (language: string) => Promise.any(Object.values(pools).map((pool) => pool.ready(language))).then(() => true, () => false);
  const results = await Promise.all(languages.map(ready));
  return results.every(Boolean);
}

export function quotaSpent(pools: Pools, languages: readonly string[]): Promise<boolean> {
  const tries = languages.flatMap((language) => Object.values(pools).map((pool) => pool.ready(language)));
  return Promise.any(tries).then(
    () => false,
    (e: AggregateError) => e.errors.every((error) => error instanceof WordBombError && error.code === "QUOTA_SPENT"),
  );
}
