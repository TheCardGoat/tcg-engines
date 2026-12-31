import type { CanonicalCardDefinition } from "../definition.ts";
import { sacrifice } from "../unleashed-helpers.ts";

/** Safety Inspector */
export const card: CanonicalCardDefinition = {
  id: "unl-164-219",
  printings: ["unl-164-219"],
  behavior: {
    effects: [],
    additionalXpCost: { amount: 3 },
    triggers: [
      { event: "play", requiresAdditionalCost: true, effects: sacrifice("opponent") },
      {
        event: "play",
        requiresAdditionalCost: false,
        effects: [
          {
            type: "if",
            condition: "opponentsTurn",
            effects: [...sacrifice("opponent"), ...sacrifice("self")],
            otherwise: [...sacrifice("self"), ...sacrifice("opponent")],
          },
        ],
      },
    ],
  },
};
