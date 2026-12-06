import { WordBombError, type Words } from "@wordbombio/sdk";
import { SUPPLY, TIERS, type Tier } from "./tuning.js";

export type WordsApi = Pick<Words, "info" | "syllables">;

const ORDER: Record<Tier, readonly Tier[]> = {
  easy: ["easy", "mid", "hard"],
  mid: ["mid", "easy", "hard"],
  hard: ["hard", "mid", "easy"],
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class Syllables {
  private readonly queues: Record<Tier, string[]> = { easy: [], mid: [], hard: [] };
  private readonly loading = new Map<Tier, Promise<void>>();
  private readonly retryAt = new Map<Tier, number>();
  private readonly failures = new Map<Tier, number>();
  private readonly recent: string[] = [];
  private size: Promise<number> | null = null;

  constructor(
    private readonly api: WordsApi,
    readonly language: string,
  ) {}

  async ready(): Promise<boolean> {
    for (let attempt = 0; attempt < SUPPLY.warmTries && !this.queues.easy.length; attempt++) {
      await sleep(Math.max(0, (this.retryAt.get("easy") ?? 0) - Date.now()));
      await this.refill("easy");
    }
    for (const tier of ORDER.easy) if (this.queues[tier].length < SUPPLY.low) void this.refill(tier);
    return this.queues.easy.length > 0;
  }

  take(tier: Tier, avoid: ReadonlySet<string>): string | null {
    for (const t of ORDER[tier]) {
      const queue = this.queues[t];
      const at = queue.findIndex((s) => !avoid.has(s));
      const found = at >= 0 ? queue.splice(at, 1)[0] : undefined;
      if (queue.length < SUPPLY.low) void this.refill(t);
      if (found) return found;
    }
    return null;
  }

  private refill(tier: Tier): Promise<void> {
    const pending = this.loading.get(tier);
    if (pending) return pending;
    if (Date.now() < (this.retryAt.get(tier) ?? 0)) return Promise.resolve();
    const job = this.fetch(tier)
      .then(
        (fresh) => this.store(tier, fresh),
        (e: unknown) => this.backoff(tier, e),
      )
      .finally(() => this.loading.delete(tier));
    this.loading.set(tier, job);
    return job;
  }

  private async fetch(tier: Tier): Promise<string[]> {
    const words = await this.dictionarySize();
    const { share, length } = TIERS[tier];
    const min = Math.max(1, Math.round(words * share[0]));
    const max = share[1] ? Math.max(min, Math.round(words * share[1])) : 0;
    const rolls = await this.api.syllables({ language: this.language, kind: "contains", count: [min, max], n: SUPPLY.batch, length, exclude: this.recent });
    return rolls.map((roll) => roll.syllable);
  }

  private dictionarySize(): Promise<number> {
    this.size ??= this.api.info(this.language).then(
      (info) => info.words,
      (e: unknown) => {
        this.size = null;
        throw e;
      },
    );
    return this.size;
  }

  private store(tier: Tier, fresh: readonly string[]): void {
    this.failures.delete(tier);
    const queue = this.queues[tier];
    const added = fresh.filter((s) => !queue.includes(s));
    queue.push(...added);
    this.recent.push(...added);
    this.recent.splice(0, Math.max(0, this.recent.length - SUPPLY.recent));
    if (!added.length) this.retryAt.set(tier, Date.now() + SUPPLY.retryMs);
  }

  private backoff(tier: Tier, e: unknown): void {
    const failures = (this.failures.get(tier) ?? 0) + 1;
    this.failures.set(tier, failures);
    const base = e instanceof WordBombError && e.code === "RATE_LIMITED" ? SUPPLY.rateRetryMs : SUPPLY.retryMs;
    this.retryAt.set(tier, Date.now() + Math.min(SUPPLY.retryMaxMs, base * 2 ** (failures - 1)));
    if (failures === 1) console.error(`[meteor] ${tier} syllables for ${this.language} failed, retrying:`, e instanceof Error ? e.message : e);
  }
}

export class Supply {
  private readonly languages = new Map<string, Syllables>();

  constructor(private readonly api: WordsApi) {}

  language(language: string): Syllables {
    let syllables = this.languages.get(language);
    if (!syllables) {
      syllables = new Syllables(this.api, language);
      this.languages.set(language, syllables);
    }
    return syllables;
  }
}
