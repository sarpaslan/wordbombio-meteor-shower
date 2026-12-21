import type { BoardDef, Boards, HostedPlayer } from "@wordbombio/sdk";
import type { Difficulty } from "./options.js";

export type Scores = Pick<Boards, "submit">;

export interface Standing {
  player: HostedPlayer;
  waves: number;
}

const BOARD = "waves";

export const boards: BoardDef[] = [
  {
    id: BOARD,
    name: "Most waves cleared",
    variants: [
      { id: "normal-solo", name: "Normal, solo" },
      { id: "normal-crew", name: "Normal, crew" },
      { id: "hard-solo", name: "Hard, solo" },
      { id: "hard-crew", name: "Hard, crew" },
      { id: "easy-solo", name: "Easy, solo" },
      { id: "easy-crew", name: "Easy, crew" },
    ],
  },
];

export function save(scores: Scores, standings: readonly Standing[], difficulty: Difficulty, crew: number): void {
  const variant = `${difficulty}-${crew > 1 ? "crew" : "solo"}`;
  for (const { player, waves } of standings) if (waves > 0) void scores.submit(BOARD, player, waves, { variant });
}
