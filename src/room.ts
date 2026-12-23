import { WordBombError, type HostedPlayer, type HostedSubmit } from "@wordbombio/sdk";
import { field, typedWord } from "./coerce.js";
import { Crew } from "./crew.js";
import { Match, type MatchHost } from "./match.js";
import type { Game } from "./options.js";
import { newSky, restoreSky, type Phase, type Sky } from "./sky.js";
import { save, type Scores } from "./standings.js";
import { quotaSpent, warmUp, type Pools, type Supply } from "./supply.js";
import { END_DELAY_MS, END_RETRY_MS, TICK_MS, WORD } from "./tuning.js";
import type { Rng } from "./waves.js";

const PASSING = new Set(["GAME_SERVER_DOWN", "RATE_LIMITED", "TIMEOUT"]);

export class MeteorRoom {
  private readonly crew: Crew;
  private sky: Sky = newSky("wait");
  private match: Match | null = null;
  private saved: Sky | null;
  private checkingQuota = false;

  constructor(
    private readonly game: Game,
    private readonly supply: Supply,
    private readonly scores: Scores,
    private readonly rng: Rng = Math.random,
  ) {
    this.crew = new Crew(game);
    this.saved = game.resumed && game.started ? restoreSky(game.state, game.now()) : null;
    if (this.saved) this.crew.remember(this.saved.turrets);
    else this.reset("wait");
    game.on("join", ({ player }) => this.crew.seat(player));
    game.on("change", ({ player }) => this.crew.seat(player));
    game.on("leave", ({ player }) => this.crew.unseat(player));
    game.on("start", () => this.begin());
    game.on("stop", () => this.reset("wait"));
    game.on("input", ({ player, name, data }) => this.input(player, name, data));
    game.on("submit", (submit) => this.submit(submit));
    game.on("languages", () => this.warm());
    game.on("options", () => this.warm());
    void this.warm();
  }

  private pools(): Pools {
    return this.supply.pools(this.game.options.difficulty);
  }

  private warm(): Promise<boolean> {
    return warmUp(this.pools(), this.game.languages);
  }

  private use(sky: Sky): void {
    sky.turrets = this.crew.turrets;
    this.sky = sky;
    this.game.state = sky;
  }

  private reset(phase: Phase): void {
    this.match = null;
    this.checkingQuota = false;
    this.use(newSky(phase));
  }

  private begin(): void {
    const saved = this.saved;
    this.saved = null;
    if (saved) this.resume(saved);
    else void this.start();
  }

  private async start(): Promise<void> {
    const signal = this.game.signal;
    this.reset("warm");
    this.sky.waves = this.game.options.waves;
    this.crew.reset();
    const ready = await this.warm();
    if (signal.aborted) return;
    if (!ready) {
      console.error(`[meteor] ${this.game.key}: no syllables came back for ${this.game.languages.join(", ")}, ending the match`);
      this.end(null);
      return;
    }
    const match = new Match(this.sky, this.pools(), this.host(), this.rng);
    match.begin(this.game.now());
    this.run(match);
  }

  private resume(saved: Sky): void {
    this.use(saved);
    if (saved.phase === "over" || saved.phase === "won") {
      this.end(saved.phase === "won" ? "win" : "loss");
      return;
    }
    const match = new Match(saved, this.pools(), this.host(), this.rng);
    match.resume(this.game.now());
    this.run(match);
  }

  private run(match: Match): void {
    this.match = match;
    this.game.every(TICK_MS, () => match.tick(this.game.now()));
  }

  private host(): MatchHost {
    return {
      emit: (name, data) => {
        this.game.emit(name, data);
      },
      gunners: () => this.crew.size,
      languages: () => {
        const seated = [...this.game.players.values()].filter((player) => !player.spectating);
        return seated.length ? seated.map((player) => player.language) : this.game.languages;
      },
      reached: (wave) => {
        this.game.details = [{ label: "Wave reached", value: wave }];
      },
      cleared: () => this.crew.clear(),
      over: (outcome) => {
        this.game.after(END_DELAY_MS, () => this.end(outcome));
      },
      dry: () => void this.checkQuota(),
    };
  }

  private async checkQuota(): Promise<void> {
    if (this.checkingQuota) return;
    this.checkingQuota = true;
    const signal = this.game.signal;
    const spent = await quotaSpent(this.pools(), this.game.languages);
    if (signal.aborted) return;
    if (!spent) {
      this.checkingQuota = false;
      return;
    }
    console.error(`[meteor] ${this.game.key}: the daily Words quota is spent and every tier ran out of syllables, ending the match`);
    this.end(null);
  }

  private end(outcome: "win" | "loss" | null): void {
    const signal = this.game.signal;
    const ranking = this.crew.ranking();
    const standings = this.crew.standings(ranking);
    const { difficulty } = this.game.options;
    const { crew } = this.sky;
    const ending = outcome && ranking.length ? this.game.end({ ranking, outcome, scores: this.crew.scores() }) : this.game.abort();
    const saved = outcome ? ending.then(() => save(this.scores, standings, difficulty, crew)) : ending;
    saved.catch((e: unknown) => {
      if (signal.aborted) return;
      console.error(`[meteor] ${this.game.key}: could not end the match:`, e instanceof Error ? e.message : e);
      if (e instanceof WordBombError && PASSING.has(e.code)) this.game.after(END_RETRY_MS, () => this.end(outcome));
    });
  }

  private input(player: HostedPlayer, name: string, data: unknown): void {
    if (name === "type") this.crew.type(player.sid, typedWord(field(data, "w"), player.language));
  }

  private submit({ player, word, valid }: HostedSubmit): void {
    const match = this.match;
    if (!match?.live || !this.crew.has(player.sid)) return;
    this.crew.type(player.sid, "");
    if (!valid || Array.from(word).length < WORD.min) return this.nope(player.sid, word, "word");
    if (this.game.used.has(word)) return this.nope(player.sid, word, "used");
    const shot = match.fire(player.sid, word, this.game.now());
    if (!shot) return this.nope(player.sid, word, "miss");
    this.game.used.add(word);
    this.crew.credit(player.sid, word, shot.points);
  }

  private nope(sid: string, word: string, reason: "word" | "used" | "miss"): void {
    this.crew.miss(sid);
    this.game.emit("nope", { w: word, r: reason }, { to: sid });
  }
}
