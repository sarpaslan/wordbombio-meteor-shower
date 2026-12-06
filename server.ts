import { fileURLToPath } from "node:url";
import { WordBomb } from "@wordbombio/sdk";
import { MeteorRoom } from "./src/room.js";
import { Supply } from "./src/supply.js";

const bot = await WordBomb.connect();
const supply = new Supply(bot.words);

bot.mode({ client: fileURLToPath(new URL("./client", import.meta.url)), watch: process.argv.includes("--watch") }, (game) => {
  console.log(`[meteor] hosting room ${game.key}`);
  new MeteorRoom(game, supply);
});

bot.on("error", (e) => console.error("[meteor]", e));
console.log(`[meteor] ${bot.me.name} is hosting Meteor Shower`);
