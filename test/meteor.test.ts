import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { solves, WordBombError, type OptionValues } from "@wordbombio/sdk";
import { createTestGame, createTestWords, type TestPlayer, type TestWords, type TestWordsOptions } from "@wordbombio/sdk/testing";
import { options, type Difficulty, type Game } from "../src/options.js";
import { MeteorRoom } from "../src/room.js";
import { readMe, restoreSky } from "../src/sky.js";
import { boards, type Scores } from "../src/standings.js";
import { Supply } from "../src/supply.js";
import { BANDS, CALM_MS, END_DELAY_MS, type Tier } from "../src/tuning.js";

type Meteor = ReturnType<typeof open>;

function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function open(players: TestPlayer[], values: Partial<OptionValues<typeof options>> = {}, words: TestWords = createTestWords(), scores: Scores = createScores()) {
  const supply = new Supply(words);
  return createTestGame((game: Game) => new MeteorRoom(game, supply, scores, seeded(1)), { players, options: { defs: options, values }, words });
}

function createScores() {
  const saved: { id: string; board: string; variant?: string; waves: number }[] = [];
  const submit: Scores["submit"] = async (board, player, waves, { variant } = {}) => {
    saved.push({ id: typeof player === "string" ? player : player.userId, board, variant, waves });
    return "saved";
  };
  return { saved, submit };
}

async function play(t: Meteor): Promise<void> {
  await t.settle();
  t.start();
  await t.settle();
}

async function advanceUntil(t: Meteor, done: () => boolean, each: () => void = () => {}): Promise<void> {
  for (let ms = 0; !done(); ms += 100) {
    assert.ok(ms < 30 * 60_000, "the match should be over within half an hour");
    each();
    t.advance(100);
    await t.settle();
  }
}

const TAG = "KLMNOPQRSTUVWXYZ";
let shots = 0;
function longWord(syllable: string): string {
  let tag = "";
  for (let n = shots++; tag.length < 4; n = Math.floor(n / TAG.length)) tag += TAG[n % TAG.length];
  return `${syllable}ZZZZZZZZ${tag}`;
}

function shootEverything(t: Meteor, sids: string[]): void {
  for (const rock of Object.values(t.game.state.rocks)) t.submit(sids[shots % sids.length] ?? "s1", longWord(rock.s));
}

const asked = (words: TestWords) => words.calls.flatMap((call) => (call.op === "syllables" ? [call.query] : []));

function windowOf(testSyllable: string): number {
  const difficulty = ((testSyllable.charCodeAt(0) - 65) * 26 + testSyllable.charCodeAt(1) - 65) / 99;
  return BANDS.findIndex(([min, max]) => difficulty >= min && difficulty <= max);
}

const LETTERS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];

const lettered: NonNullable<TestWordsOptions["syllables"]> = ({ language, n, exclude }) =>
  LETTERS.flatMap((a) => LETTERS.map((b) => `${language.slice(0, 2).toUpperCase()}${a}${b}`))
    .filter((syllable) => !exclude.includes(syllable))
    .slice(0, n)
    .map((syllable) => ({ syllable, count: 100 }));

const bigDictionary = () => createTestWords({ syllables: lettered });

const spent = (): never => {
  throw new WordBombError("QUOTA_SPENT", "the daily syllables quota is spent");
};

type Listener = (data: unknown) => void;
type Button = { id: string; icon: string; on: boolean; onClick: (on: boolean) => void };

function stub(fields: Record<string, unknown> = {}): object {
  const own = new Map(Object.entries(fields));
  const self: object = new Proxy(() => self, {
    get: (_, key) => (typeof key === "string" && own.has(key) ? own.get(key) : key === Symbol.toPrimitive ? () => 0 : self),
    set: () => true,
  });
  return self;
}

function loadClient(sid: string, extra: Record<string, unknown> = {}) {
  const listeners = new Map<string, Listener>();
  const listen = (name: string, listener: Listener) => void listeners.set(name, listener);
  const frames: ((ms: number) => void)[] = [];
  const mouse = new Map<string, (e: { clientX: number; clientY: number }) => void>();
  const style: { cursor?: string } = {};
  const client = {
    cursor: () => style.cursor,
    mouse: (name: "click" | "pointermove") => mouse.get(name)?.({ clientX: 40, clientY: 60 }),
    alive: [] as string[],
    buttons: [] as Button[],
    muted: null as boolean | null,
    steady: null as boolean | null,
    hud: null as { wave?: unknown; waves?: unknown } | null,
    frame: () => frames.shift()?.(1000),
    state: (state: unknown) => listeners.get("state")?.(JSON.parse(JSON.stringify(state))),
    verdict: (word: string) => listeners.get("verdict")?.({ word, valid: true }),
  };
  const wb = { me: { sid }, started: true, online: true, options: {}, ready: new Promise(() => {}), now: () => 0, solves, on: listen, event: (name: string, listener: Listener) => listen(`event ${name}`, listener), setButtons: (buttons: Button[]) => void (client.buttons = buttons), ...extra };
  const page = stub();
  const canvas = stub({ style, addEventListener: (name: string, listener: (e: { clientX: number; clientY: number }) => void) => mouse.set(name, listener) });
  const document = stub({ getElementById: (id: string) => (id === "sky" ? canvas : page) });
  const stage = stub({ css: 2 });
  const turrets = stub({ at: (x: number, y: number) => (x === 20 && y === 30 ? "s2" : undefined) });
  const rocks = stub({ prune: (ids: Iterable<string>) => void (client.alive = [...ids].sort()) });
  const hud = stub({ update: (shown: { wave?: unknown; waves?: unknown }) => void (client.hud = shown) });
  const sound = stub({ mute: (on: boolean) => void (client.muted = on) });
  const fx = stub({ steady: (on: boolean) => void (client.steady = on) });
  const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
  const context = { wb, performance, clamp, requestAnimationFrame: (frame: (ms: number) => void) => frames.push(frame), document, window: page, Pix: page, Stage: stage, City: page, Turrets: turrets, Typing: page, Fx: fx, Sound: sound, Hud: hud, Rocks: rocks };
  vm.runInContext(readFileSync(new URL("../client/js/main.js", import.meta.url), "utf8"), vm.createContext(context));
  return client;
}

test("the crew wins by clearing every wave, and the end carries everyone's scores", async () => {
  const t = open([{ name: "Ann" }, { name: "Bob" }], { waves: 5 });
  await play(t);
  await advanceUntil(t, () => t.game.state.phase === "won" || t.game.state.phase === "over", () => shootEverything(t, ["s1", "s2"]));
  assert.equal(t.game.state.phase, "won");
  assert.equal(t.game.state.wave, 5);
  assert.deepEqual(t.game.details, [{ label: "Wave reached", value: 5 }]);
  const scores = { s1: t.game.state.turrets.s1.s, s2: t.game.state.turrets.s2.s };
  assert.ok(scores.s1 > 0 && scores.s2 > 0);
  t.advance(END_DELAY_MS);
  await t.settle();
  assert.deepEqual(t.result, { ranking: scores.s1 >= scores.s2 ? ["s1", "s2"] : ["s2", "s1"], outcome: "win", scores });
  assert.deepEqual(t.errors, []);
});

test("the crew loses when the city falls, with its scores", async () => {
  const t = open([{ name: "Ann" }]);
  await play(t);
  await advanceUntil(t, () => t.game.state.phase === "over");
  assert.ok(t.events.some((e) => e.name === "fall"));
  t.advance(END_DELAY_MS);
  await t.settle();
  assert.deepEqual(t.result, { ranking: ["s1"], outcome: "loss", scores: { s1: 0 } });
  assert.deepEqual(t.errors, []);
});

test("a win saves the waves cleared once, after the match ended, in the variant for its difficulty and for playing alone", async () => {
  for (const difficulty of ["easy", "normal", "hard"] as const) {
    const scores = createScores();
    const t = open([{ name: "Ann" }, { name: "Cat", spectating: true }], { waves: 5, difficulty }, undefined, scores);
    await play(t);
    await advanceUntil(t, () => t.game.state.phase === "won", () => shootEverything(t, ["s1"]));
    assert.deepEqual(scores.saved, []);
    t.advance(END_DELAY_MS);
    await t.settle();
    assert.deepEqual(scores.saved, [{ id: "u1", board: "waves", variant: `${difficulty}-solo`, waves: 5 }]);
    const board = boards.find((def) => def.id === "waves");
    for (const crew of ["solo", "crew"]) assert.ok(board?.variants?.some((variant) => variant.id === `${difficulty}-${crew}`));
  }
});

test("a loss saves the waves each player was there to clear and none for idle players, as a crew", async () => {
  const scores = createScores();
  const t = open([{ name: "Ann" }, { name: "Bob" }, { name: "Idle" }], {}, undefined, scores);
  await play(t);
  const cleared = (wave: number) => () => t.game.state.wave === wave && t.game.state.phase === "calm";
  await advanceUntil(t, cleared(2), () => shootEverything(t, ["s1", "s2"]));
  t.leave("s2");
  t.join({ name: "Dee" });
  await advanceUntil(t, cleared(4), () => shootEverything(t, ["s1", "s4"]));
  await advanceUntil(t, () => t.result !== null);
  assert.deepEqual(scores.saved, [
    { id: "u1", board: "waves", variant: "normal-crew", waves: 4 },
    { id: "u4", board: "waves", variant: "normal-crew", waves: 2 },
  ]);
});

test("a spectator who takes a seat after the match is decided doesn't turn a solo run into a crew's", async () => {
  const scores = createScores();
  const t = open([{ name: "Ann" }, { name: "Cat", spectating: true }], { waves: 5 }, undefined, scores);
  await play(t);
  await advanceUntil(t, () => t.game.state.phase === "won", () => shootEverything(t, ["s1"]));
  t.change("s2", { spectating: false });
  await advanceUntil(t, () => t.result !== null);
  assert.deepEqual(scores.saved, [{ id: "u1", board: "waves", variant: "normal-solo", waves: 5 }]);
});

test("waves are saved once when the first try to end the match fails and the next one works", async () => {
  const scores = createScores();
  const t = open([{ name: "Ann" }], { waves: 5 }, undefined, scores);
  const end = t.game.end.bind(t.game);
  let tries = 0;
  t.game.end = async (result) => {
    if (++tries === 1) throw new WordBombError("TIMEOUT", "no answer");
    return end(result);
  };
  await play(t);
  await advanceUntil(t, () => tries === 1, () => shootEverything(t, ["s1"]));
  assert.deepEqual([t.result, scores.saved], [null, []]);
  await advanceUntil(t, () => t.result !== null);
  t.advance(10_000);
  await t.settle();
  assert.equal(tries, 2);
  assert.deepEqual(scores.saved, [{ id: "u1", board: "waves", variant: "normal-solo", waves: 5 }]);
});

test("a match the host stops or that is called off saves no waves", async () => {
  const scores = createScores();
  let quota = true;
  const words = createTestWords({ syllables: (query) => (quota ? lettered(query) : spent()) });
  const t = open([{ name: "Ann" }], {}, words, scores);
  const clearOne = () => advanceUntil(t, () => t.game.state.wave === 1 && t.game.state.phase === "calm", () => shootEverything(t, ["s1"]));
  await play(t);
  await clearOne();
  t.stop();
  await t.settle();
  t.start();
  await t.settle();
  await clearOne();
  quota = false;
  t.change("s1", { language: "pt-BR" });
  await advanceUntil(t, () => t.result !== null, () => shootEverything(t, ["s1"]));
  assert.equal(t.result, "aborted");
  assert.deepEqual(scores.saved, []);
});

test("the crew size stays when a helper leaves, and a restart keeps it and the waves each player cleared", async () => {
  const t = open([{ name: "Ann" }, { name: "Bob" }]);
  await play(t);
  await advanceUntil(t, () => t.game.state.wave === 2 && t.game.state.phase === "calm", () => shootEverything(t, ["s1"]));
  t.leave("s2");
  t.advance(200);
  assert.equal(restoreSky(JSON.parse(JSON.stringify(t.game.state)), t.game.now())?.crew, 2);
  assert.equal(readMe(t.view("s1")).cleared, 2);
});

test("the match keeps its wave total in the state, so the client counts waves to it on a game server without options", async () => {
  const t = open([{ name: "Ann" }], { waves: 10 });
  await play(t);
  assert.equal(t.game.state.waves, 10);
  t.advance(CALM_MS.first + 1000);
  const client = loadClient("s1");
  client.state(t.game.state);
  client.frame();
  assert.deepEqual([client.hud?.wave, client.hud?.waves], [1, 10]);
});

test("the Sound and Screen shake buttons start on and turn their own thing off", () => {
  const client = loadClient("s1");
  assert.deepEqual([...client.buttons].map((b) => [b.id, b.on]), [["sound", true], ["shake", true]]);
  for (const { icon } of client.buttons) assert.ok(existsSync(new URL(`../client/${icon}`, import.meta.url)), icon);
  client.buttons[0].onClick(false);
  assert.deepEqual([client.muted, client.steady], [true, null]);
  client.buttons[1].onClick(false);
  client.buttons[0].onClick(true);
  assert.deepEqual([client.muted, client.steady], [false, true]);
});

test("clicking a turret opens its player's profile, but never for someone who is playing, and an older page without profiles shows nothing to click", async () => {
  const t = open([{ name: "Ann" }, { name: "Bob" }]);
  await play(t);
  t.advance(CALM_MS.first + 1000);
  const opened: string[] = [];
  const profile = (sid: string) => opened.push(sid);
  const tryOn = (client: ReturnType<typeof loadClient>, phase: string) => {
    client.state({ ...t.game.state, phase });
    opened.length = 0;
    client.mouse("pointermove");
    client.mouse("click");
    return [client.cursor(), ...opened];
  };
  const player = loadClient("s1", { profile });
  assert.deepEqual(tryOn(player, "over"), ["pointer", "s2"]);
  assert.deepEqual(tryOn(player, "wave"), [""]);
  assert.deepEqual(tryOn(loadClient("s1", { profile, started: false }), "wait"), ["pointer", "s2"]);
  assert.deepEqual(tryOn(loadClient("s9", { profile }), "wave"), ["pointer", "s2"]);
  assert.deepEqual(tryOn(loadClient("s1", { started: false }), "wait"), [""]);
});

test("the difficulty option shifts the window each tier rolls from, with 2 to 3 letters for easy and mid and up to 4 for hard", async () => {
  const tiers: Record<Difficulty, Record<Tier, number>> = {
    easy: { easy: 0, mid: 0, hard: 1 },
    normal: { easy: 0, mid: 1, hard: 2 },
    hard: { easy: 1, mid: 2, hard: 3 },
  };
  const lengths: Record<Tier, number[]> = { easy: [2, 3], mid: [2, 3], hard: [2, 3, 4] };
  for (const difficulty of ["easy", "normal", "hard"] as const) {
    const pools = new Supply(createTestWords()).pools(difficulty);
    for (const tier of ["easy", "mid", "hard"] as const) {
      await pools[tier].ready("en-US");
      const rolled = Array.from({ length: 12 }, () => pools[tier].take("en-US")?.syllable ?? "");
      assert.deepEqual(new Set(rolled.map(windowOf)), new Set([tiers[difficulty][tier]]), `${difficulty} ${tier}`);
      assert.deepEqual(new Set(rolled.map((syllable) => syllable.length)), new Set(lengths[tier]), `${difficulty} ${tier}`);
    }

    const t = open([{ name: "Ann" }], { difficulty });
    await play(t);
    t.advance(CALM_MS.first + 3000);
    const firstWave = Object.values(t.game.state.rocks).map((rock) => windowOf(rock.s));
    assert.ok(firstWave.length > 0);
    assert.deepEqual(new Set(firstWave), new Set([tiers[difficulty].easy]), `${difficulty}: the first wave is all easy tier`);
  }
});

test("changing the difficulty between matches warms the new windows", async () => {
  const words = createTestWords();
  const t = open([{ name: "Ann" }], {}, words);
  await t.settle();
  const expert = () => asked(words).some((query) => query.difficulty?.[0] === 0.9);
  assert.equal(expert(), false);
  t.setOptions({ difficulty: "hard" });
  await t.settle();
  assert.equal(expert(), true);
});

test("a tier whose window can't roll borrows from the next one", async () => {
  const real = createTestWords();
  const words = createTestWords({ syllables: (query) => (query.difficulty?.[0] === 0 ? spent() : real.syllables(query)) });
  const t = open([{ name: "Ann" }], {}, words);
  await play(t);
  t.advance(CALM_MS.first + 1000);
  assert.deepEqual(Object.values(t.game.state.rocks).map((rock) => windowOf(rock.s)), [1]);
  assert.deepEqual(words.errors.map((e) => (e as WordBombError).code), ["QUOTA_SPENT"]);
});

test("a match with nothing to roll is called off", async () => {
  const t = open([{ name: "Ann" }], {}, createTestWords({ syllables: spent }));
  await play(t);
  assert.equal(t.result, "aborted");
});

test("a match is called off when the quota is spent and the only one still playing has a language the pools know nothing of", async () => {
  let quota = true;
  const words = createTestWords({ syllables: (query) => (quota ? lettered(query) : spent()) });
  const t = open([{ name: "Ann" }], {}, words);
  await play(t);
  t.advance(CALM_MS.first + 1000);
  assert.ok(Object.keys(t.game.state.rocks).length > 0);
  quota = false;
  t.join({ name: "Pia", language: "pt-BR" });
  await t.settle();
  t.leave("s1");
  await t.settle();
  assert.equal(t.result, null);
  await advanceUntil(t, () => t.result !== null);
  assert.equal(t.result, "aborted");
  assert.ok(!t.events.some((e) => e.name === "fall"));
  assert.ok(asked(words).some((query) => query.language === "pt-BR"));
  assert.deepEqual(new Set(words.errors.map((e) => (e as WordBombError).code)), new Set(["QUOTA_SPENT"]));
});

test("a word hits every meteor whose syllable sits anywhere in it, as the client predicts, and misses the rest", async () => {
  const words = createTestWords({ syllables: () => ["TER", "ION", "QUA"].map((syllable) => ({ syllable, count: 100 })) });
  const t = open([{ name: "Ann" }], {}, words);
  await play(t);
  const onScreen = () => Object.values(t.game.state.rocks).map((rock) => rock.s).sort().join(" ");
  await advanceUntil(t, () => onScreen() === "ION QUA TER");
  const idOf = (syllable: string) => Object.keys(t.game.state.rocks).find((id) => t.game.state.rocks[id].s === syllable) ?? "";
  const [ter, ion, qua] = [idOf("TER"), idOf("ION"), idOf("QUA")];
  const quaHp = t.game.state.rocks[qua].h;

  const client = loadClient("s1");
  client.state(t.game.state);
  assert.deepEqual(client.alive, [ter, ion, qua].sort());
  client.verdict("INTERNATIONAL");
  assert.deepEqual(client.alive, [qua]);

  t.submit("s1", "international");
  const zap = t.events.find((e) => e.name === "zap")?.data as { b: string; w: string; h: [string, number][] } | undefined;
  assert.deepEqual([zap?.b, zap?.w], ["s1", "INTERNATIONAL"]);
  assert.deepEqual(new Map(zap?.h.map(([id, hp]) => [id, hp])), new Map([[ter, 0], [ion, 0]]));
  assert.deepEqual(Object.keys(t.game.state.rocks), [qua]);
  assert.ok(t.game.state.turrets.s1.s > 0);
  assert.equal(t.view("s1")?.streak, 1);

  t.submit("s1", "QQQQ");
  t.submit("s1", "INTERNATIONAL");
  t.submit("s1", "QQQZ", { valid: false });
  assert.deepEqual(
    t.events.filter((e) => e.name === "nope"),
    [
      { name: "nope", data: { w: "QQQQ", r: "miss" }, to: ["s1"] },
      { name: "nope", data: { w: "INTERNATIONAL", r: "used" }, to: ["s1"] },
      { name: "nope", data: { w: "QQQZ", r: "word" }, to: ["s1"] },
    ],
  );
  assert.equal(t.game.state.rocks[qua]?.h, quaHp);
  assert.equal(t.view("s1")?.streak, 0);
});

test("a player who leaves loses their turret and their place in the results", async () => {
  const t = open([{ name: "Ann" }, { name: "Bob" }]);
  await play(t);
  t.advance(CALM_MS.first + 1000);
  const rock = Object.values(t.game.state.rocks)[0];
  assert.ok(rock);
  t.submit("s1", `${rock.s}QQ`);
  t.leave("s2");
  assert.deepEqual(Object.keys(t.game.state.turrets), ["s1"]);
  await advanceUntil(t, () => t.result !== null);
  const score = t.game.state.turrets.s1.s;
  assert.ok(score > 0);
  assert.deepEqual(t.result, { ranking: ["s1"], outcome: "loss", scores: { s1: score } });
});

test("the match is aborted when nobody is left to rank", async () => {
  const t = open([{ name: "Ann" }, { name: "Cat", spectating: true }]);
  await play(t);
  t.leave("s1");
  await advanceUntil(t, () => t.result !== null);
  assert.equal(t.result, "aborted");
});

test("pools warm for every seated language before the match and when a new one sits down, and meteors follow how many play each", async () => {
  const words = bigDictionary();
  const players = [{ name: "Ann" }, { name: "Bob" }, { name: "Cy" }, { name: "Eli", language: "fr-FR" }, { name: "Cat", language: "de-DE", spectating: true }];
  const t = open(players, {}, words);
  await t.settle();
  const languages = () => new Set(asked(words).map((query) => query.language));
  assert.deepEqual(languages(), new Set(["en-US", "fr-FR"]));
  t.join({ name: "Pia", language: "pt-BR" });
  await t.settle();
  assert.deepEqual(languages(), new Set(["en-US", "fr-FR", "pt-BR"]));
  t.start();
  await t.settle();
  const seen = new Map<string, string>();
  await advanceUntil(t, () => seen.size >= 200, () => {
    for (const [id, rock] of Object.entries(t.game.state.rocks)) if (!seen.has(id)) seen.set(id, rock.s.slice(0, 2));
    shootEverything(t, ["s1", "s2", "s3", "s4", "s6"]);
  });
  const english = [...seen.values()].filter((tag) => tag === "EN").length;
  assert.deepEqual(new Set(seen.values()), new Set(["EN", "FR", "PT"]));
  assert.ok(english > 90 && english < 150, `${english} of 200 meteors were English, with 3 of 5 players on it`);
  assert.deepEqual([...t.errors, ...words.errors], []);
});
