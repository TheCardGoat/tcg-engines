import type { CanonicalCardDefinition } from "../definition.ts";

/** Skystrike Squadron */
export const card: CanonicalCardDefinition = {
  id: "rad-075-167",
  printings: ["rad-075-167"],
  behavior: {
    effects: [],
    keywords: { deflect: 1 },
    cardCosts: [
      { type: "return", amount: 1, kinds: ["gear"], optional: true, discount: { energy: 2 } },
    ],
  },
};
