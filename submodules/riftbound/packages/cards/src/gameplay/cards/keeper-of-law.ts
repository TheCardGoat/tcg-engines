import type { CanonicalCardDefinition } from "../definition.ts";

/** Keeper of Law */
export const card: CanonicalCardDefinition = {
  id: "ven-119-166",
  printings: ["ven-119-166"],
  behavior: {
    effects: [],
    conditionalCostDiscounts: [
      { condition: { controlledBattlefieldUnitCount: 2 }, energy: 2, power: 1 },
    ],
  },
};
