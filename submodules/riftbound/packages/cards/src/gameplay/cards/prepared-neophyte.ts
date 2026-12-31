import type { CanonicalCardDefinition } from "../definition.ts";

/** Prepared Neophyte */
export const card: CanonicalCardDefinition = {
  id: "unl-004-219",
  printings: ["unl-004-219"],
  behavior: {
    effects: [],
    conditionalMight: [{ condition: { minimumSpellEnergySpent: 4 }, amount: 4 }],
  },
};
