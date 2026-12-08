import type { Difficulty } from "./options.js";

export const TICK_MS = 50;
export const END_DELAY_MS = 2600;
export const END_RETRY_MS = 3000;

export const SHIELD = { max: 100, clearHeal: 8 };
export const CALM_MS = { first: 3500, between: 5000 };
export const WORD = { min: 3, typedMax: 24, nameMax: 20 };

export interface RockKind {
  hp: number;
  fall: number;
  harm: number;
  points: number;
}

export const SMALL = 0;
export const MEDIUM = 1;
export const LARGE = 2;
export const BOSS_KIND = 3;

export const KINDS: readonly RockKind[] = [
  { hp: 1, fall: 1, harm: 10, points: 30 },
  { hp: 2, fall: 1.2, harm: 15, points: 70 },
  { hp: 3, fall: 1.45, harm: 22, points: 120 },
  { hp: 6, fall: 3.4, harm: 40, points: 400 },
];

export const BOSS = { every: 5, enterY: 0.22, hpPerGunner: 2, hpPerBoss: 3, hpMax: 24, heal: 25, shards: 2, escort: 0.5, gapMs: 1800 };

export const WAVE = {
  base: 4,
  growth: 1.6,
  leadMs: 600,
  fallMs: 12000,
  fallMinMs: 4200,
  shardFallMinMs: 1600,
  fallDecay: 0.94,
  gapMs: 2600,
  gapMinMs: 550,
  gapDecay: 0.93,
  gapJitter: 0.35,
  crowdStep: 0.8,
  crowdMax: 13,
  retryMs: 500,
};

export const MIX = { mediumStep: 0.08, mediumMax: 0.35, largeFrom: 4, largeStep: 0.03, largeMax: 0.25, mediumMidFrom: 6 };

export const SMALL_TIERS = [
  { until: 2, mid: 0, hard: 0 },
  { until: 5, mid: 0.5, hard: 0 },
  { until: 9, mid: 0.7, hard: 0.3 },
  { until: Number.POSITIVE_INFINITY, mid: 0.5, hard: 0.5 },
];

export const HIT = { points: 10, longFrom: 4, longStep: 4, damageMax: 3, streakStep: 0.1, streakMax: 10 };

export const LANE = { margin: 0.07, bossMargin: 0.24, drift: 0.22, shardDrift: 0.3 };

export type Tier = "easy" | "mid" | "hard";

export const BANDS: readonly [number, number][] = [
  [0, 0.5],
  [0.5, 0.75],
  [0.75, 0.9],
  [0.9, 1],
];

export const TIERS: Record<Tier, { band: number; length: [number, number] }> = {
  easy: { band: 0, length: [2, 3] },
  mid: { band: 1, length: [2, 3] },
  hard: { band: 2, length: [2, 4] },
};

export const SHIFT: Record<Difficulty, number> = { easy: -1, normal: 0, hard: 1 };

export const POOL_SIZE = 64;
