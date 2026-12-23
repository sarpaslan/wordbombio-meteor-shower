import { solves } from "@wordbombio/sdk";
import { rockAt, round3, type Rock, type Sky } from "./sky.js";
import type { Pools } from "./supply.js";
import { BOSS, BOSS_KIND, CALM_MS, HIT, KINDS, LANE, SHIELD, SMALL, WAVE, type Tier } from "./tuning.js";
import { bossHp, fallMs, isBossWave, tierFor, wavePlan, type Rng, type Spawn } from "./waves.js";

export interface MatchHost {
  emit(name: string, data: unknown): void;
  gunners(): number;
  languages(): readonly string[];
  reached(wave: number): void;
  cleared(): void;
  over(outcome: "win" | "loss"): void;
  dry(): void;
}

type Hit = [id: string, hp: number, kind: number, x: number, y: number];

const FALLBACK: Record<Tier, readonly Tier[]> = { easy: ["easy", "mid", "hard"], mid: ["mid", "easy", "hard"], hard: ["hard", "mid", "easy"] };

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

function damageOf(word: string): number {
  return Math.min(HIT.damageMax, 1 + Math.floor(Math.max(0, Array.from(word).length - HIT.longFrom) / HIT.longStep));
}

export class Match {
  private plan: Spawn[] = [];
  private nextId = 1;

  constructor(
    private readonly sky: Sky,
    private readonly pools: Pools,
    private readonly host: MatchHost,
    private readonly rng: Rng = Math.random,
  ) {
    for (const id of Object.keys(sky.rocks)) this.nextId = Math.max(this.nextId, Number(id) + 1 || 0);
  }

  get live(): boolean {
    return this.sky.phase === "wave" || this.sky.phase === "calm";
  }

  begin(now: number): void {
    this.calm(now, CALM_MS.first);
  }

  resume(now: number): void {
    if (this.sky.phase !== "wave" || !this.sky.left) return;
    const rest = wavePlan(this.sky.wave, this.host.gunners(), this.rng).slice(-this.sky.left);
    const base = rest[0]?.at ?? 0;
    this.plan = rest.map((spawn) => ({ kind: spawn.kind, at: now + WAVE.leadMs + spawn.at - base }));
  }

  tick(now: number): void {
    const sky = this.sky;
    if (this.live) sky.crew = Math.max(sky.crew, this.host.gunners());
    if (sky.phase === "calm" && now >= sky.next) this.startWave(now);
    if (sky.phase === "wave") {
      this.spawnDue(now);
      this.landDue(now);
      if (sky.phase === "wave" && !this.plan.length && !Object.keys(sky.rocks).length) this.clearWave(now);
    }
  }

  fire(sid: string, word: string, now: number): { points: number } | null {
    const sky = this.sky;
    const targets = Object.entries(sky.rocks).filter(([, rock]) => solves(word, rock.s));
    if (!targets.length) return null;
    const damage = damageOf(word);
    const hits: Hit[] = [];
    let points = 0;
    for (const [id, rock] of targets) {
      const at = rockAt(rock, now);
      const dealt = Math.min(damage, rock.h);
      rock.h -= dealt;
      points += HIT.points * dealt;
      hits.push([id, rock.h, rock.k, at.x, at.y]);
      if (rock.h <= 0) {
        points += KINDS[rock.k].points;
        this.destroy(id, rock);
      } else if (rock.k === BOSS_KIND) {
        this.wound(rock, dealt, at, now);
      }
    }
    this.host.emit("zap", { b: sid, w: word, h: hits });
    return { points };
  }

  private calm(now: number, ms: number): void {
    this.sky.phase = "calm";
    this.sky.boss = isBossWave(this.sky.wave + 1);
    this.sky.next = now + ms;
  }

  private startWave(now: number): void {
    const sky = this.sky;
    sky.wave++;
    sky.phase = "wave";
    sky.boss = isBossWave(sky.wave);
    this.plan = wavePlan(sky.wave, this.host.gunners(), this.rng).map((spawn) => ({ kind: spawn.kind, at: now + spawn.at }));
    sky.left = this.plan.length;
    this.host.reached(sky.wave);
    this.host.emit("wave", { n: sky.wave, boss: sky.boss });
  }

  private clearWave(now: number): void {
    const heal = Math.min(SHIELD.clearHeal, SHIELD.max - this.sky.shield);
    this.sky.shield += heal;
    this.host.cleared();
    this.host.emit("clear", { n: this.sky.wave, heal });
    if (this.sky.wave >= this.sky.waves) this.finish("won");
    else this.calm(now, CALM_MS.between);
  }

  private spawnDue(now: number): void {
    for (let next = this.plan[0]; next && next.at <= now; next = this.plan[0]) {
      if (!this.spawn(next.kind, now)) {
        next.at = now + WAVE.retryMs;
        this.host.dry();
        return;
      }
      this.plan.shift();
      this.sky.left = this.plan.length;
    }
  }

  private landDue(now: number): void {
    const sky = this.sky;
    for (const [id, rock] of Object.entries(sky.rocks)) {
      if (now < rock.t + rock.d) continue;
      const harm = KINDS[rock.k].harm;
      delete sky.rocks[id];
      sky.shield = Math.max(0, sky.shield - harm);
      this.host.emit("boom", { id, k: rock.k, x: rock.e, d: harm });
      if (sky.shield <= 0) {
        this.host.emit("fall", { n: sky.wave });
        this.finish("over");
        return;
      }
    }
  }

  private finish(phase: "over" | "won"): void {
    const sky = this.sky;
    sky.phase = phase;
    sky.rocks = {};
    sky.left = 0;
    this.plan = [];
    this.host.over(phase === "won" ? "win" : "loss");
  }

  private destroy(id: string, rock: Rock): void {
    delete this.sky.rocks[id];
    if (rock.k === BOSS_KIND) this.sky.shield = Math.min(SHIELD.max, this.sky.shield + BOSS.heal);
  }

  private wound(rock: Rock, dealt: number, at: { x: number; y: number }, now: number): void {
    rock.s = this.take("easy") ?? rock.s;
    const half = rock.m / 2;
    if (rock.h > half || rock.h + dealt <= half) return;
    for (let i = 0; i < BOSS.shards; i++) this.spawn(SMALL, now, at);
  }

  private take(tier: Tier): string | null {
    const languages = this.host.languages();
    const language = languages[Math.floor(this.rng() * languages.length)];
    const onScreen = Object.values(this.sky.rocks).map((rock) => rock.s);
    for (const next of FALLBACK[tier]) {
      const roll = this.pools[next].take(language, onScreen);
      if (roll) return roll.syllable;
    }
    return null;
  }

  private spawn(kind: number, now: number, from?: { x: number; y: number }): boolean {
    const wave = this.sky.wave;
    const s = this.take(tierFor(kind, wave, this.rng));
    if (!s) return false;
    const margin = kind === BOSS_KIND ? LANE.bossMargin : LANE.margin;
    const x = from?.x ?? margin + this.rng() * (1 - 2 * margin);
    const drift = from ? LANE.shardDrift : LANE.drift;
    const e = clamp(x + (this.rng() * 2 - 1) * drift, margin, 1 - margin);
    const y = from?.y ?? (kind === BOSS_KIND ? BOSS.enterY : 0);
    const hp = kind === BOSS_KIND ? bossHp(wave, this.host.gunners()) : KINDS[kind].hp;
    const d = Math.round(Math.max(from ? WAVE.shardFallMinMs : 0, fallMs(wave) * KINDS[kind].fall * (1 - y)));
    this.sky.rocks[String(this.nextId++)] = { s, k: kind, x: round3(x), y: round3(y), e: round3(e), t: now, d, h: hp, m: hp };
    return true;
  }
}
