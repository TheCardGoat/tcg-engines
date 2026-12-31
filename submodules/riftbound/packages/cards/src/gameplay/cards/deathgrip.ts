import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Deathgrip */
export const card: CanonicalCardDefinition = {
  id: "sfd-163-221",
  printings: ["sfd-163-221"],
  // Errata: the kill is an instruction, and the Might grant requires an actual kill.
  behavior: {
    timing: "reaction",
    targets: [friendly, { ...friendly, differentFrom: 0 }],
    effects: [
      {
        type: "kill",
        to: { target: 0 },
        remember: "sacrifice",
        ifKilled: [
          { type: "modify", to: { target: 1 }, amount: { remembered: "sacrifice", stat: "might" } },
        ],
      },
      { type: "draw", amount: 1 },
    ],
  },
};
