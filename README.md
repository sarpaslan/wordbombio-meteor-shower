# Meteor Shower

A co-op word defense game for Word Bomb. Meteors rain down on a pixel city, each one carrying a syllable. Type a word that contains it and your turret shoots it down. The whole room shares one shield: clear every wave to save the city, and it falls when the shield breaks.

<img src="docs/wave.webp" width="480" alt="Meteor Shower in wave 1">

*Wave 1: every meteor carries a syllable. Typing LION locks your turret on the ION meteor.*

<img src="docs/phone.webp" width="240" alt="Meteor Shower on a phone">

*On a phone in wave 3: two meteors burst as players shoot them down, with Rosa on a streak of 6.*

## Run it

You need Node 22.12 or newer.

1. Make an application at https://wordbomb.io/bots and turn on **Game mode** in its settings.
2. Copy `.env.example` to `.env` and paste the application's key in:

   ```
   WORDBOMB_KEY=wbb_...
   ```

3. Install and start it:

   ```sh
   npm install
   npm start
   ```

4. In Word Bomb, open a room, pick **App** mode and your application in the room settings, and start the game.

## Live reload

```sh
npm run dev
```

Same as `npm start`, but it uploads `client/` again every time you save a file in it, and open rooms reload the game right away. Changes to `server.ts` or `src/` still need a restart.

## Test it

```sh
npm test
npm run typecheck
```

The tests play whole matches on `@wordbombio/sdk/testing`, with a clock they move by hand and made-up Words answers from `createTestWords`, so they need no key and never connect: a win, a loss, the difficulty windows and lengths, a window that can't roll, a spent quota when the only one left playing sat down after it ran out, which waves reach the leaderboard, hits wherever the syllable sits in a word, matching what the client predicts, misses, players leaving, opening profiles, and warm-up per language.

## How it plays

- Everyone in the room gets a turret on the skyline with their name and avatar. Spectators watch.
- Meteors fall with a syllable on them. Any real word that contains it hits them, and one word hits every meteor it fits, so `INTERNATIONAL` can take out `IN`, `TER` and `ION` at once.
- Small meteors take one hit, medium two, large three. Words of 8+ letters hit for 2, and 12+ for 3.
- Every word works once per game, for anyone.
- A meteor that reaches the dome hurts the shield. Clearing a wave patches it up a bit.
- Every 5th wave is a boss: a huge meteor whose syllable changes every time it's hit, and which splits off two shards at half health. Killing it restores a big chunk of shield.
- Waves get bigger, faster and harder. Clear the last one and the whole crew wins together, and if the shield breaks first the city falls and everyone loses. The results show each player's score: points per hit, a bonus per kill, times your hit streak.
- Click a turret to open that player's profile, between matches or while you watch. While you play, clicks only go to the word box.
- Players who join mid-game get a turret right away, and leaving and coming back keeps your score.

## Leaderboard

`server.ts` defines one leaderboard, **Most waves cleared**, which Word Bomb shows on the application's profile. It ranks waves instead of scores: wave 7 is the same wave whether the host picked 10 waves or 50, while a score also depends on how many players share the meteors. More players also make a wave easier for each of them, so there's one ranking per difficulty for playing alone and one for a crew. A match is a crew's as soon as a second player had a turret in it, even if they left again.

A player's result is the number of waves that were cleared while they had a turret, but never more than the words they hit something with, so nobody gets a wave for watching. It's saved once per player, when the match has ended with a win or a loss. A match that the host stops, that everyone leaves or that is called off saves nothing, and neither do guests or players who left before the end.

## Options

Hosts pick these in room settings before a match. The waiting screen shows both from `wb.options`. A match keeps its wave total in the state, and the wave counter shows how far you are from there (`wave 3/15`), so it works on a game server without options too.

| Option | |
|---|---|
| Difficulty | `easy`, `normal` (default) or `hard`: which syllables the meteors carry |
| Waves | How many waves to survive, 5 to 50 in steps of 5, 15 by default. Every 5th wave is a boss, so a match always ends on one |

Easy and mid tier syllables are 2 or 3 letters, and hard ones 2 to 4. Within those lengths they're ranked by Word Bomb's difficulty from 0 (the most common) to 1 (the rarest), the same rank in every language. The mode rolls from four windows: 0 to 0.5 is the easy common end, 0.5 to 0.75 plays like Word Bomb's usual prompts, 0.75 to 0.9 is hard, and past 0.9 is for experts. Each meteor tier rolls from one window. On `normal` the easy tier (big meteors, bosses and early small ones) rolls from the first, the mid tier from the second and the hard tier from the third. `hard` moves every tier one window up, and `easy` one down, with the easy tier staying on the first.

## How the code is laid out

The server owns the whole game. The client only draws it and sends what players type.

| | |
|---|---|
| `server.ts` | Connects with the key from `.env`, declares the options and runs a `MeteorRoom` for every room that picks the app |
| `src/options.ts` | The host options, and the `Game` type they give `game.options` |
| `src/room.ts` | Start, stop, warming the syllable pools, picking up after a restart, ending, and what players type and submit |
| `src/match.ts` | The simulation: waves, spawns, hits and impacts |
| `src/waves.ts` | Wave plans and difficulty curves |
| `src/crew.ts` | Turrets, scores, streaks and each player's private view |
| `src/standings.ts` | The leaderboard, and saving results to it |
| `src/supply.ts` | One `bot.words.pool` per difficulty window and syllable length, and the ones each tier rolls from at each difficulty |
| `src/sky.ts` | The state shape, and reading it back after a restart |
| `src/coerce.ts` | Cleans up anything that comes from players |
| `src/tuning.ts` | Every number worth tweaking |
| `client/` | The page players see. `js/main.js` wires `wb` to the other modules, and they all draw through `js/pix.js` and `js/font.js`. `icons/` holds the icons of its two buttons |
| `test/` | Tests on the SDK's testing kit |

A few things worth knowing:

- Meteors go out once, as a spawn time and a path. Times are on the shared clock (`game.now()` on the server, `wb.now()` in the client), so every client animates the meteors at 60 fps and the server never sends positions.
- Rocks and turrets are objects keyed by id, so a spawn, hit or kill goes out as a tiny patch.
- The game loop runs on `game.every` and the end of the game on `game.after`, so both stop on their own when the match ends.
- Syllables come from pools the whole process shares, one per window and length. Each keeps 64 rolls per language, refills 32 at a time in the background, and deals syllables it already knows while its queue is empty. A full room's late waves spawn up to about six meteors a second, spread over three tiers, so the 32 left when a refill starts last several seconds, plenty for one call. The pools skip recent repeats and back off on errors by themselves, the match skips syllables already on screen, and a tier whose pool has nothing to deal borrows from the next one.
- The room warms the pools for `game.languages` as soon as it opens, again when that list changes (`languages`) or the host picks another difficulty (`options`), and starts the match once every seated language has syllables, or calls it off. In a room with several languages each meteor rolls in a random seated player's language, so everyone gets their share of meteors they can hit.
- A word hits a meteor when the SDK's `solves(word, syllable)` says so, and the client predicts with `wb.solves`, the same rule. While you type, `wb.spell` reads the word as Word Bomb will judge it, so `été` locks on to an `ETE` meteor in French. Words already used this match are in `game.used`, which lives in memory, so a restart mid-match forgets them.
- The match ends with `game.end({ ranking, outcome, scores })`, or `game.abort()` when nobody is left to rank. The wave it reached goes to the match's history page with `game.details`, set at the start of every wave, so it's there when the host stops the match too. The package tries again by itself while the game server is down, busy or slow to answer, and the waves are saved once the match has ended, even when that answer got lost.
- Live typing is a throttled `type` input that the server puts on your turret, so teammates see what you're going for. The word box only lights up while your keys reach the game (`wb.focused`), so it goes dim when you click into chat.
- Your own shots don't wait for the server. The moment Word Bomb checks your word, the client gets its verdict (`wb.on("verdict")`), fires the laser and blows up the meteors the word would hit on its own copy of the state. When the server's `zap` for your word arrives it settles the guess, and a `nope` (or no answer within 2 seconds) rolls it back. It's all in `client/js/main.js`: `guesses`, `predicted` and `settle`.
- The Sound and Screen shake buttons sit in Word Bomb's own bar, under the game. `client/js/main.js` adds them with one `wb.setButtons` call: `on` makes each a toggle that flips by itself, and `onClick` gets the new value. They only change the player's own page, so the server never hears about them.
- If the process restarts mid-game, the match picks up from the last state. Meteors still in the air keep falling, and any that landed while the host was away burn up without hurting the shield.

### The look

Everything is pixel art drawn in code, with no image files besides the two button icons. The client paints into a small buffer, about 320x180 on a desktop and 190 wide on a phone, and scales it up by a whole number so every pixel stays square. While a phone's keyboard covers part of the page (`wb.insets`), the whole game is drawn in the part that's left. There's one 16-color palette with dithered fades, two bitmap fonts kept as rows of `#` and `.` in `client/js/font.js`, and sprites kept as short rows of palette numbers next to the code that draws them. Sound is synthesized with WebAudio and follows Word Bomb's volume setting.

### What goes over the wire

State, seen by everyone:

| Field | |
|---|---|
| `phase` | `wait`, `warm`, `calm`, `wave`, `over` (the city fell) or `won` |
| `wave` | The wave number |
| `waves` | The running match's wave total |
| `boss` | The current or next wave is a boss wave |
| `next` | When the next wave starts, on the shared clock |
| `left` | Meteors still to spawn this wave |
| `crew` | The most turrets at once in the running match |
| `shield` | 0 to 100 |
| `rocks` | By id: `{ s, k, x, y, e, t, d, h, m }`, the syllable, kind 0 to 3, start x and y, end x, spawn time, fall time, hp and max hp |
| `turrets` | By session id: `{ n, o, s, w }`, the name, join order, score and live typing |

Each player's view: `{ streak, words, best, cleared }`.

Events: `zap { b, w, h }`, `boom { id, k, x, d }`, `wave { n, boss }`, `clear { n, heal }` and `fall { n }` go to everyone, and `nope { w, r }` goes only to the player whose word missed.

Inputs: `type { w }` while typing, and `wb.submit(word)`.

## Troubleshooting

- **The app shows as offline in the room.** The process isn't running or couldn't log in, so check the terminal. If it says `MODE_OFF`, turn on Game mode in the application's settings and leave the process running. It starts hosting on its own a few seconds later. `FORBIDDEN` means the game server refused it: Game mode is off, the application is deleted or banned, or its owner's account can't run applications. It tries again every 5 minutes, and at once when the application's settings change.
- **Key errors.** `INVALID` means `WORDBOMB_KEY` is missing or doesn't look like a key, and `AUTH_FAILED` means the key is wrong or was reset. Copy it again from https://wordbomb.io/bots into `.env` in this folder.
- **Nothing happens when the game starts.** Make sure the room has App mode and your application picked, and that the terminal printed `hosting room ...`. The first wave needs syllables from the Words API, so if the terminal says none came back, the match is called off: wait a minute and start again. `QUOTA_SPENT` means the application's daily Words quota is used up until 00:00 UTC. A match already running keeps dealing the syllables its pools already know, each for up to 30 minutes since Words last returned it, and is called off if the languages being played have none left, like when the only one still playing sat down after the quota ran out.
