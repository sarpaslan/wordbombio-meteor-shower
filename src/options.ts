import type { HostedGame, OptionValues } from "@wordbombio/sdk";
import type { Me, Sky } from "./sky.js";

export const options = {
  difficulty: {
    type: "choice",
    label: "Difficulty",
    choices: [
      { value: "easy", label: "Easy" },
      { value: "normal", label: "Normal" },
      { value: "hard", label: "Hard" },
    ],
    default: "normal",
  },
  waves: { type: "number", label: "Waves", min: 5, max: 50, step: 5, default: 15 },
} as const;

export type Difficulty = OptionValues<typeof options>["difficulty"];

export type Game = HostedGame<Sky, Partial<Me>, typeof options>;
