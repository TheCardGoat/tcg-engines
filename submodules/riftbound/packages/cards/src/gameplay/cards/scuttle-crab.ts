import type { CanonicalCardDefinition } from "../definition.ts";
import { xp } from "../unleashed-helpers.ts";

/** Scuttle Crab */
export const card: CanonicalCardDefinition = {
  id: "unl-053-219",
  printings: ["unl-053-219"],
  behavior: {
    effects: [],
    triggers: [
      { event: "play", effects: [{ type: "draw", amount: 1 }] },
      {
        event: "death",
        deathknell: true,
        effects: [
          { type: "revealHand", player: "opponent" },
          { type: "lookAtHidden", player: "opponent" },
          xp(),
        ],
      },
    ],
  },
};
