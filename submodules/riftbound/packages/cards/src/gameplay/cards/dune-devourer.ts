import type { CanonicalCardDefinition } from "../definition.ts";

/** Dune Devourer */
export const card: CanonicalCardDefinition = {
  id: "rad-125-167",
  printings: ["rad-125-167"],
  behavior: {
    effects: [],
    keywords: { deflect: 1 },
    cardCosts: [
      { type: "kill", amount: 1, kinds: ["unit"], optional: true, discount: { energy: 2 } },
    ],
  },
};
