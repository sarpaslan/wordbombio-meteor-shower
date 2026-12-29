import { WordBomb } from "@wordbombio/sdk";
import { options, type Game } from "./src/options.js";
import { MeteorRoom } from "./src/room.js";
import { boards } from "./src/standings.js";
import { Supply } from "./src/supply.js";

const bot = await WordBomb.connect();
const supply = new Supply(bot.words);

bot.mode({ client: new URL("./client", import.meta.url), watch: process.argv.includes("--watch"), options }, (game: Game) => {
  console.log(`[meteor] hosting room ${game.key}`);
  new MeteorRoom(game, supply, bot.boards);
});

bot.on("error", (e) => console.error("[meteor]", e));
bot.stopWith();
bot.boards.set(boards).catch((e: unknown) => console.error("[meteor] could not set up the leaderboard:", e instanceof Error ? e.message : e));
console.log(`[meteor] ${bot.me.name} is hosting Meteor Shower`);
