import type { HostedPlayer } from "@wordbombio/sdk";
import { clean } from "./coerce.js";
import type { Game } from "./options.js";
import { newMe, readMe, type Me, type Turret } from "./sky.js";
import type { Standing } from "./standings.js";
import { HIT, WORD } from "./tuning.js";

export class Crew {
  readonly turrets: Record<string, Turret> = {};
  private readonly pilots = new Map<string, Me>();
  private readonly away = new Map<string, { score: number; me: Me }>();
  private readonly saved = new Map<string, Turret>();
  private order = 0;

  constructor(private readonly game: Game) {}

  get size(): number {
    return this.pilots.size;
  }

  has(sid: string): boolean {
    return this.pilots.has(sid);
  }

  remember(saved: Record<string, Turret>): void {
    for (const [sid, turret] of Object.entries(saved)) {
      this.saved.set(sid, turret);
      this.order = Math.max(this.order, turret.o + 1);
    }
  }

  seat(player: HostedPlayer): void {
    if (player.spectating) {
      this.unseat(player);
      return;
    }
    const name = clean(player.name, WORD.nameMax) || "?";
    const turret = this.turrets[player.sid];
    if (turret) {
      turret.n = name;
      return;
    }
    const saved = this.saved.get(player.sid);
    this.saved.delete(player.sid);
    const back = this.away.get(player.userId);
    this.away.delete(player.userId);
    const me = saved ? readMe(this.game.view(player.sid)) : (back?.me ?? newMe());
    this.turrets[player.sid] = { n: name, o: saved?.o ?? this.order++, s: saved?.s ?? back?.score ?? 0, w: "" };
    this.pilots.set(player.sid, me);
    this.game.view(player.sid, me);
  }

  unseat(player: HostedPlayer): void {
    const turret = this.turrets[player.sid];
    const me = this.pilots.get(player.sid);
    if (!turret || !me) return;
    if (player.userId) this.away.set(player.userId, { score: turret.s, me });
    delete this.turrets[player.sid];
    this.pilots.delete(player.sid);
    if (this.game.players.has(player.sid)) this.game.view(player.sid, {});
  }

  type(sid: string, text: string): void {
    const turret = this.turrets[sid];
    if (turret) turret.w = text;
  }

  credit(sid: string, word: string, base: number): void {
    const turret = this.turrets[sid];
    const me = this.pilots.get(sid);
    if (!turret || !me) return;
    turret.s += Math.round(base * (1 + HIT.streakStep * Math.min(me.streak, HIT.streakMax)));
    me.streak++;
    me.words++;
    if (Array.from(word).length > Array.from(me.best).length) me.best = word;
  }

  miss(sid: string): void {
    const me = this.pilots.get(sid);
    if (me) me.streak = 0;
  }

  clear(): void {
    for (const me of this.pilots.values()) me.cleared++;
  }

  reset(): void {
    for (const turret of Object.values(this.turrets)) {
      turret.s = 0;
      turret.w = "";
    }
    for (const me of this.pilots.values()) Object.assign(me, newMe());
    this.away.clear();
    this.saved.clear();
  }

  scores(): Record<string, number> {
    return Object.fromEntries(Object.entries(this.turrets).map(([sid, turret]) => [sid, turret.s]));
  }

  standings(ranking: readonly string[]): Standing[] {
    return ranking.flatMap((sid) => {
      const player = this.game.players.get(sid);
      const me = this.pilots.get(sid);
      return player && me ? [{ player, waves: Math.min(me.cleared, me.words) }] : [];
    });
  }

  ranking(): string[] {
    const words = (sid: string) => this.pilots.get(sid)?.words ?? 0;
    return Object.entries(this.turrets)
      .filter(([sid]) => this.game.players.get(sid)?.spectating === false)
      .sort(([a, x], [b, y]) => y.s - x.s || words(b) - words(a) || x.o - y.o)
      .map(([sid]) => sid);
  }
}
