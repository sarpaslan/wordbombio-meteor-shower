# Meteor Shower

A co-op word defense game for Word Bomb. Meteors rain down on a pixel city, each one carrying a syllable. Type a word that contains it and your turret shoots it down. The whole room shares one shield, and the game's over when it breaks.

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

## How it plays

- Everyone in the room gets a turret on the skyline with their name and avatar. Spectators watch.
- Meteors fall with a syllable on them. Any real word that contains it hits them, and one word hits every meteor it fits, so `INTERNATIONAL` can take out `IN`, `TER` and `ION` at once.
- Small meteors take one hit, medium two, large three. Words of 8+ letters hit for 2, and 12+ for 3.
- Every word works once per game, for anyone.
- A meteor that reaches the dome hurts the shield. Clearing a wave patches it up a bit.
- Every 5th wave is a boss: a huge meteor whose syllable changes every time it's hit, and which splits off two shards at half health. Killing it restores a big chunk of shield.
- Waves get bigger, faster and harder until the city falls. You're ranked by score: points per hit, a bonus per kill, times your hit streak.
- Players who join mid-game get a turret right away, and leaving and coming back keeps your score.

## How the code is laid out

The server owns the whole game. The client only draws it and sends what players type.

| | |
|---|---|
| `server.ts` | Connects with the key from `.env` and runs a `MeteorRoom` for every room that picks the app |
| `src/room.ts` | Start, stop, picking up after a restart, ending, and what players type and submit |
| `src/match.ts` | The simulation: waves, spawns, hits and impacts |
| `src/waves.ts` | Wave plans and difficulty curves |
| `src/crew.ts` | Turrets, scores, streaks and each player's private view |
| `src/supply.ts` | Syllables per language from the Words API, in three difficulty tiers sized to the dictionary |
| `src/sky.ts` | The state shape, and reading it back after a restart |
| `src/coerce.ts` | Cleans up anything that comes from players |
| `src/tuning.ts` | Every number worth tweaking |
| `client/` | The page players see. `js/main.js` wires `wb` to the other modules, and they all draw through `js/pix.js` and `js/font.js` |

A few things worth knowing:

- Meteors go out once, as a spawn time and a path. Times are on the shared clock (`game.now()` on the server, `wb.now()` in the client), so every client animates the meteors at 60 fps and the server never sends positions.
- Rocks and turrets are objects keyed by id, so a spawn, hit or kill goes out as a tiny patch.
- The game loop runs on `game.every` and the end of the game on `game.after`, so both stop on their own when the match ends.
- Live typing is a throttled `type` input that the server puts on your turret, so teammates see what you're going for.
- Your own shots don't wait for the server. The moment Word Bomb checks your word, the client gets its verdict (`wb.on("verdict")`), fires the laser and blows up the meteors the word would hit on its own copy of the state. When the server's `zap` for your word arrives it settles the guess, and a `nope` (or no answer within 2 seconds) rolls it back. It's all in `client/js/main.js`: `guesses`, `predicted` and `settle`.
- If the process restarts mid-game, the match picks up from the last state. Meteors still in the air keep falling, and any that landed while the host was away burn up without hurting the shield.

### The look

Everything is pixel art drawn in code, with no image files. The client paints into a small buffer, about 320x180 on a desktop and 190 wide on a phone, and scales it up by a whole number so every pixel stays square. There's one 16-color palette with dithered fades, two bitmap fonts kept as rows of `#` and `.` in `client/js/font.js`, and sprites kept as short rows of palette numbers next to the code that draws them. Sound is synthesized with WebAudio and follows Word Bomb's volume setting.

### What goes over the wire

State, seen by everyone:

| Field | |
|---|---|
| `phase` | `wait`, `warm`, `calm`, `wave` or `over` |
| `wave` | The wave number |
| `boss` | The current or next wave is a boss wave |
| `next` | When the next wave starts, on the shared clock |
| `left` | Meteors still to spawn this wave |
| `shield` | 0 to 100 |
| `rocks` | By id: `{ s, k, x, y, e, t, d, h, m }`, the syllable, kind 0 to 3, start x and y, end x, spawn time, fall time, hp and max hp |
| `turrets` | By session id: `{ n, o, s, w }`, the name, join order, score and live typing |

Each player's view: `{ streak, words, best }`.

Events: `zap { b, w, h }`, `boom { id, k, x, d }`, `wave { n, boss }`, `clear { n, heal }` and `fall { n }` go to everyone, and `nope { w, r }` goes only to the player whose word missed.

Inputs: `type { w }` while typing, and `wb.submit(word)`.

## Troubleshooting

- **The app shows as offline in the room.** The process isn't running or couldn't log in, so check the terminal. If it says `MODE_OFF`, turn on Game mode in the application's settings and leave the process running. It starts hosting on its own a few seconds later. `FORBIDDEN` means the game server refused it: Game mode is off, the application is deleted or banned, or its owner's account can't run applications.
- **Key errors.** `INVALID` means `WORDBOMB_KEY` is missing or doesn't look like a key, and `AUTH_FAILED` means the key is wrong or was reset. Copy it again from https://wordbomb.io/bots into `.env` in this folder.
- **Nothing happens when the game starts.** Make sure the room has App mode and your application picked, and that the terminal printed `hosting room ...`. The first wave needs syllables from the Words API, so if the terminal says none came back, wait a minute and start again.
