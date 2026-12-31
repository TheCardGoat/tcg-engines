import type { CanonicalCardDefinition } from "../definition.ts";

/** Baccai Sandspinner */
export const card: CanonicalCardDefinition = {
  id: "ven-001-166",
  printings: ["ven-001-166"],
  behavior: {
    effects: [],
    activated: [
      {
        keyword: "empower",
        cost: { energy: 5, power: 0, domains: [] },
        energyDiscount: {
          condition: { controlledCount: { kind: "rune", minimum: 0, maximum: 4 } },
          amount: 3,
        },
        effects: [{ type: "empower", to: "self" }],
      },
    ],
    empoweredBonus: { keywords: { deflect: 1, assault: 2 } },
  },
};
