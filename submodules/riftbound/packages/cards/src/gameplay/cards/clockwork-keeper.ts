import type { CanonicalCardDefinition } from "../definition.ts";
import { draw } from "../behaviors-helpers.ts";

/** Clockwork Keeper */
export const card: CanonicalCardDefinition = {
  id: "ogn-044-298",
  printings: ["ogn-044-298"],
  behavior: {
    effects: [],
    additionalCost: { power: 1 },
    triggers: [
      { event: "play", requiresAdditionalCost: true, effects: [{ type: "draw", amount: 1 }] },
    ],
  },
};
