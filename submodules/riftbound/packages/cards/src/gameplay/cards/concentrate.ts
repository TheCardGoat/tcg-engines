import type { CanonicalCardDefinition } from "../definition.ts";

/** Concentrate */
export const card: CanonicalCardDefinition = {
  id: "unl-091-219",
  printings: ["unl-091-219"],
  behavior: {
    effects: [{ type: "draw", amount: 2 }],
    keywords: { level: 1 },
    xpDiscounts: [
      { minimum: 6, energy: 2 },
      { minimum: 11, energy: 4 },
    ],
  },
};
