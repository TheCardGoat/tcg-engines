import type { CanonicalCardDefinition } from "../definition.ts";

/** Master Yi, Unstoppable */
export const card: CanonicalCardDefinition = {
  id: "unl-059-219",
  printings: ["unl-059-219", "unl-059a-219"],
  behavior: {
    effects: [],
    keywords: { level: 1 },
    xpDiscounts: [
      { minimum: 3, energy: 2, power: 1 },
      { minimum: 6, energy: 4, power: 2 },
      { minimum: 11, energy: 6, power: 3 },
    ],
    xpBonuses: [{ minimum: 16, enemyUntargetable: true }],
  },
};
