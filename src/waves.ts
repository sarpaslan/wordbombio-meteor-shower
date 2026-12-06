import { BOSS, BOSS_KIND, KINDS, LARGE, MEDIUM, MIX, SMALL, SMALL_TIERS, WAVE, type Tier } from "./tuning.js";

export type Rng = () => number;

export interface Spawn {
  at: number;
  kind: number;
}

export const isBossWave = (wave: number): boolean => wave > 0 && wave % BOSS.every === 0;

const crowdOf = (gunners: number): number => Math.min(WAVE.crowdMax, 1 + WAVE.crowdStep * Math.max(0, gunners - 1));

export function fallMs(wave: number): number {
  return Math.max(WAVE.fallMinMs, WAVE.fallMs * WAVE.fallDecay ** (wave - 1));
}

export function bossHp(wave: number, gunners: number): number {
  const nth = Math.max(1, Math.floor(wave / BOSS.every));
  return Math.min(BOSS.hpMax, KINDS[BOSS_KIND].hp + BOSS.hpPerGunner * Math.max(0, gunners - 1) + BOSS.hpPerBoss * (nth - 1));
}

function kindFor(wave: number, rng: Rng): number {
  const medium = Math.min(MIX.mediumMax, MIX.mediumStep * (wave - 1));
  const large = wave < MIX.largeFrom ? 0 : Math.min(MIX.largeMax, MIX.largeStep * (wave - MIX.largeFrom + 1));
  const r = rng();
  if (r < large) return LARGE;
  return r < large + medium ? MEDIUM : SMALL;
}

export function wavePlan(wave: number, gunners: number, rng: Rng): Spawn[] {
  const crowd = crowdOf(gunners);
  const boss = isBossWave(wave);
  const count = Math.max(1, Math.round((WAVE.base + WAVE.growth * (wave - 1)) * Math.sqrt(crowd) * (boss ? BOSS.escort : 1)));
  const gap = Math.max(WAVE.gapMinMs, WAVE.gapMs * WAVE.gapDecay ** (wave - 1)) / Math.sqrt(crowd);
  const plan: Spawn[] = [];
  let at = WAVE.leadMs;
  if (boss) {
    plan.push({ at, kind: BOSS_KIND });
    at += BOSS.gapMs;
  }
  for (let i = 0; i < count; i++) {
    plan.push({ at: Math.round(at), kind: kindFor(wave, rng) });
    at += gap * (1 + (rng() * 2 - 1) * WAVE.gapJitter);
  }
  return plan;
}

export function tierFor(kind: number, wave: number, rng: Rng): Tier {
  if (kind === BOSS_KIND || kind === LARGE) return "easy";
  if (kind === MEDIUM) return wave >= MIX.mediumMidFrom ? "mid" : "easy";
  const band = SMALL_TIERS.find((b) => wave <= b.until) ?? SMALL_TIERS[SMALL_TIERS.length - 1];
  const r = rng();
  if (r < band.hard) return "hard";
  return r < band.hard + band.mid ? "mid" : "easy";
}
