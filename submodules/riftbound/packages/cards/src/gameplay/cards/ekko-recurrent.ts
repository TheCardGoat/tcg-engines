import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, deathknell, keywords } from "../behaviors-helpers.ts";

/** Ekko, Recurrent */
export const card: CanonicalCardDefinition = {
  id: "ogn-110-298",
  printings: ["ogn-110-298"],
  behavior: {
    effects: [],
    keywords: { accelerate: 1 },
    triggers: [
      {
        event: "death",
        deathknell: true,
        cardCosts: [{ type: "recycle", amount: 1, self: true }],
        effects: [{ type: "ready", to: { all: { kind: "rune", relation: "friendly" } } }],
      },
    ],
  },
};
