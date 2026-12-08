import type { HostedGame } from "@wordbombio/sdk";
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
} as const;

export type Difficulty = (typeof options.difficulty.choices)[number]["value"];

export type Game = HostedGame<Sky, Partial<Me>, typeof options>;
