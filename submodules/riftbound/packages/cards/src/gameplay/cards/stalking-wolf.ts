import type { CanonicalCardDefinition } from "../definition.ts";

/** Stalking Wolf */
export const card: CanonicalCardDefinition = {
  id: "unl-166-219",
  printings: ["unl-166-219"],
  behavior: {
    effects: [],
    keywords: { ambush: 1 },
    cardCosts: [
      {
        type: "kill",
        amount: 1,
        kinds: ["unit"],
        tags: ["Bird", "Cat", "Dog", "Poro"],
        grantsPlayLocation: true,
      },
    ],
  },
};
