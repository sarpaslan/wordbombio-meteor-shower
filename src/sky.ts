import { clean, num, record, whole } from "./coerce.js";
import { KINDS, SHIELD, WORD } from "./tuning.js";

export type Phase = "wait" | "warm" | "calm" | "wave" | "over" | "won";

export type Rock = { s: string; k: number; x: number; y: number; e: number; t: number; d: number; h: number; m: number };

export type Turret = { n: string; o: number; s: number; w: string };

export type Sky = {
  phase: Phase;
  wave: number;
  waves: number;
  boss: boolean;
  next: number;
  left: number;
  crew: number;
  shield: number;
  rocks: Record<string, Rock>;
  turrets: Record<string, Turret>;
};

export type Me = { streak: number; words: number; best: string; cleared: number };

export function newSky(phase: Phase): Sky {
  return { phase, wave: 0, waves: 0, boss: false, next: 0, left: 0, crew: 0, shield: SHIELD.max, rocks: {}, turrets: {} };
}

export const round3 = (n: number): number => Math.round(n * 1000) / 1000;

export function rockAt(rock: Rock, now: number): { x: number; y: number } {
  const p = Math.min(1, Math.max(0, (now - rock.t) / rock.d));
  return { x: round3(rock.x + (rock.e - rock.x) * p), y: round3(rock.y + (1 - rock.y) * p) };
}

export function newMe(): Me {
  return { streak: 0, words: 0, best: "", cleared: 0 };
}

export function readMe(raw: unknown): Me {
  const v = record(raw);
  return { streak: whole(v.streak, 0, 1e6), words: whole(v.words, 0, 1e6), best: clean(v.best, WORD.typedMax * 2), cleared: whole(v.cleared, 0, 1000) };
}

function readRock(raw: unknown, now: number): Rock | null {
  const r = record(raw);
  const s = clean(r.s, 8);
  const m = whole(r.m, 0, 1000);
  const t = num(r.t);
  const d = num(r.d);
  if (!s || m < 1 || d <= 0 || t + d <= now) return null;
  return { s, k: whole(r.k, 0, KINDS.length - 1), x: num(r.x), y: num(r.y), e: num(r.e), t, d, h: whole(r.h, 1, m, m), m };
}

export function restoreSky(raw: Record<string, unknown>, now: number): Sky | null {
  const phase = raw.phase;
  const waves = whole(raw.waves, 0, 1000);
  if ((phase !== "calm" && phase !== "wave" && phase !== "over" && phase !== "won") || !waves) return null;
  const rocks: Record<string, Rock> = {};
  for (const [id, value] of Object.entries(record(raw.rocks))) {
    const rock = readRock(value, now);
    if (rock) rocks[id] = rock;
  }
  const turrets: Record<string, Turret> = {};
  for (const [sid, value] of Object.entries(record(raw.turrets))) {
    const t = record(value);
    turrets[sid] = { n: clean(t.n, WORD.nameMax), o: whole(t.o, 0, 1e6), s: whole(t.s, 0, 1e9), w: "" };
  }
  return {
    phase,
    wave: whole(raw.wave, 0, 1e4),
    waves,
    boss: raw.boss === true,
    next: num(raw.next, now),
    left: whole(raw.left, 0, 1000),
    crew: whole(raw.crew, 0, 1000),
    shield: whole(raw.shield, 0, SHIELD.max, SHIELD.max),
    rocks,
    turrets,
  };
}
