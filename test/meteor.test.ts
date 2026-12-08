import assert from "node:assert/strict";
import { test } from "node:test";
import { WordBombError, type OptionValues, type SyllableQuery, type SyllableRoll } from "@wordbombio/sdk";
import { createTestGame, createTestWords, type TestPlayer, type TestWords } from "@wordbombio/sdk/testing";
import { options, type Difficulty, type Game } from "../src/options.js";
import { MeteorRoom } from "../src/room.js";
import { Supply } from "../src/supply.js";
import { CALM_MS, END_DELAY_MS, type Tier } from "../src/tuning.js";

type Meteor = ReturnType<typeof open>;

function open(players: TestPlayer[], values: Partial<OptionValues<typeof options>> = {}, words: TestWords = createTestWords()) {
  const supply = new Supply(words);
  return createTestGame((game: Game) => new MeteorRoom(game, supply), { players, options: { defs: options, values } });
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

async function play(t: Meteor): Promise<void> {
  await settle();
  t.start();
  await settle();
}

function advanceUntil(t: Meteor, done: () => boolean, each: () => void = () => {}): void {
  for (let ms = 0; !done(); ms += 100) {
    assert.ok(ms < 30 * 60_000, "the match should be over within half an hour");
    each();
    t.advance(100);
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

const asked = (words: TestWords) => words.calls.map((call) => call.query as SyllableQuery);

const LETTERS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];

function lettered(first: string, n: number, exclude: readonly string[]): SyllableRoll[] {
  return LETTERS.flatMap((a) => LETTERS.map((b) => first + a + b))
    .filter((syllable) => !exclude.includes(syllable))
    .slice(0, n)
    .map((syllable) => ({ syllable, count: 100 }));
}

const spent = (): never => {
  throw new WordBombError("QUOTA_SPENT", "the daily syllables quota is spent");
};

test("the crew wins by clearing every wave, and the end carries everyone's scores", async () => {
  const t = open([{ name: "Ann" }, { name: "Bob" }], { waves: 5 });
  await play(t);
  advanceUntil(t, () => t.game.state.phase === "won" || t.game.state.phase === "over", () => shootEverything(t, ["s1", "s2"]));
  assert.equal(t.game.state.phase, "won");
  assert.equal(t.game.state.wave, 5);
  const scores = { s1: t.game.state.turrets.s1.s, s2: t.game.state.turrets.s2.s };
  assert.ok(scores.s1 > 0 && scores.s2 > 0);
  t.advance(END_DELAY_MS);
  assert.deepEqual(t.result, { ranking: scores.s1 >= scores.s2 ? ["s1", "s2"] : ["s2", "s1"], outcome: "win", scores });
  assert.deepEqual(t.errors, []);
});

test("the crew loses when the city falls, with its scores", async () => {
  const t = open([{ name: "Ann" }]);
  await play(t);
  advanceUntil(t, () => t.game.state.phase === "over");
  assert.ok(t.events.some((e) => e.name === "fall"));
  t.advance(END_DELAY_MS);
  assert.deepEqual(t.result, { ranking: ["s1"], outcome: "loss", scores: { s1: 0 } });
  assert.deepEqual(t.errors, []);
});

test("the difficulty option shifts the window each tier rolls from", async () => {
  const prefix: Record<string, string> = { "0": "E", "0.5": "M", "0.75": "H", "0.9": "X" };
  const tiers: Record<Difficulty, Record<Tier, string>> = {
    easy: { easy: "E", mid: "E", hard: "M" },
    normal: { easy: "E", mid: "M", hard: "H" },
    hard: { easy: "M", mid: "H", hard: "X" },
  };
  for (const difficulty of ["easy", "normal", "hard"] as const) {
    const words = createTestWords({ syllables: ({ difficulty: window, n, exclude }) => lettered(prefix[String(window?.[0])] ?? "?", n, exclude) });
    const pools = new Supply(words).pools(difficulty);
    await Promise.all(Object.values(pools).map((pool) => pool.ready("en-US")));
    const first = (tier: Tier) => pools[tier].take("en-US")?.syllable[0];
    assert.deepEqual({ easy: first("easy"), mid: first("mid"), hard: first("hard") }, tiers[difficulty], difficulty);

    const t = open([{ name: "Ann" }], { difficulty }, words);
    await play(t);
    assert.deepEqual(new Set(asked(words).map((query) => prefix[String(query.difficulty?.[0])])), new Set(Object.values(tiers[difficulty])), difficulty);
    t.advance(CALM_MS.first + 3000);
    const firstWave = Object.values(t.game.state.rocks).map((rock) => rock.s[0]);
    assert.ok(firstWave.length > 0);
    assert.deepEqual(new Set(firstWave), new Set([tiers[difficulty].easy]), `${difficulty}: the first wave is all easy tier`);
  }
});

test("changing the difficulty between matches warms the new windows", async () => {
  const words = createTestWords();
  const t = open([{ name: "Ann" }], {}, words);
  await settle();
  const expert = () => asked(words).some((query) => query.difficulty?.[0] === 0.9);
  assert.equal(expert(), false);
  t.setOptions({ difficulty: "hard" });
  await settle();
  assert.equal(expert(), true);
});

test("a tier whose window can't roll borrows from the next one", async () => {
  const words = createTestWords({ syllables: ({ difficulty, n, exclude }) => (difficulty?.[0] === 0 ? spent() : lettered("M", n, exclude)) });
  const t = open([{ name: "Ann" }], {}, words);
  await play(t);
  t.advance(CALM_MS.first + 1000);
  assert.deepEqual(Object.values(t.game.state.rocks).map((rock) => rock.s[0]), ["M"]);
  assert.deepEqual(words.errors.map((e) => (e as WordBombError).code), ["QUOTA_SPENT"]);
});

test("a match with nothing to roll is called off", async () => {
  const t = open([{ name: "Ann" }], {}, createTestWords({ syllables: spent }));
  await play(t);
  assert.equal(t.result, "aborted");
});

test("a word hits the meteors whose syllable it holds, and misses the rest", async () => {
  const t = open([{ name: "Ann" }]);
  await play(t);
  advanceUntil(t, () => Object.keys(t.game.state.rocks).length >= 2);
  const [[id, target], [otherId, other]] = Object.entries(t.game.state.rocks);
  const hit = `${target.s}QQ`;
  const miss = "QQQQ";
  assert.ok(!hit.includes(other.s) && !miss.includes(other.s));

  t.submit("s1", hit);
  const zap = t.events.find((e) => e.name === "zap")?.data as { b: string; w: string; h: [string, number][] } | undefined;
  assert.deepEqual([zap?.b, zap?.w, zap?.h.map(([rockId, hp]) => [rockId, hp])], ["s1", hit, [[id, 0]]]);
  assert.equal(t.game.state.rocks[id], undefined);
  assert.equal(t.game.state.rocks[otherId]?.h, 1);
  assert.ok(t.game.state.turrets.s1.s > 0);
  assert.equal(t.view("s1")?.streak, 1);

  t.submit("s1", miss);
  t.submit("s1", hit);
  t.submit("s1", "QQQZ", { valid: false });
  assert.deepEqual(
    t.events.filter((e) => e.name === "nope"),
    [
      { name: "nope", data: { w: miss, r: "miss" }, to: ["s1"] },
      { name: "nope", data: { w: hit, r: "used" }, to: ["s1"] },
      { name: "nope", data: { w: "QQQZ", r: "word" }, to: ["s1"] },
    ],
  );
  assert.equal(t.game.state.rocks[otherId]?.h, 1);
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
  advanceUntil(t, () => t.result !== null);
  const score = t.game.state.turrets.s1.s;
  assert.ok(score > 0);
  assert.deepEqual(t.result, { ranking: ["s1"], outcome: "loss", scores: { s1: score } });
});

test("the match is aborted when nobody is left to rank", async () => {
  const t = open([{ name: "Ann" }, { name: "Cat", spectating: true }]);
  await play(t);
  t.leave("s1");
  advanceUntil(t, () => t.result !== null);
  assert.equal(t.result, "aborted");
});

test("pools warm for every seated language before the match and when a new one sits down, and meteors follow how many play each", async () => {
  const words = createTestWords({ syllables: ({ language, n, exclude }) => lettered(language[0]?.toUpperCase() ?? "?", n, exclude) });
  const players = [{ name: "Ann" }, { name: "Bob" }, { name: "Cy" }, { name: "Eli", language: "fr-FR" }, { name: "Cat", language: "de-DE", spectating: true }];
  const t = open(players, {}, words);
  await settle();
  const languages = () => new Set(asked(words).map((query) => query.language));
  assert.deepEqual(languages(), new Set(["en-US", "fr-FR"]));
  t.join({ name: "Pia", language: "pt-BR" });
  await settle();
  assert.deepEqual(languages(), new Set(["en-US", "fr-FR", "pt-BR"]));
  t.start();
  await settle();
  const seen = new Map<string, string>();
  advanceUntil(t, () => seen.size >= 200, () => {
    for (const [id, rock] of Object.entries(t.game.state.rocks)) if (!seen.has(id)) seen.set(id, rock.s[0] ?? "");
    shootEverything(t, ["s1", "s2", "s3", "s4", "s6"]);
  });
  const english = [...seen.values()].filter((first) => first === "E").length;
  assert.deepEqual(new Set(seen.values()), new Set(["E", "F", "P"]));
  assert.ok(english > 90 && english < 150, `${english} of 200 meteors were English, with 3 of 5 players on it`);
  assert.deepEqual([...t.errors, ...words.errors], []);
});
