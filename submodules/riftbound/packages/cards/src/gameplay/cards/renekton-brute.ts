import type { CanonicalCardDefinition } from "../definition.ts";

/** Renekton, Brute */
export const card: CanonicalCardDefinition = {
  id: "ven-092-166",
  printings: ["ven-092-166", "ven-092a-166", "ven-177-166"],
  behavior: {
    effects: [],
    activated: [
      {
        cost: { energy: 1, power: 0, domains: [] },
        effects: [{ type: "modify", amount: 1, to: "self" }],
      },
    ],
    triggers: [
      { event: "mightIncrease", mightThreshold: 10, effects: [{ type: "empower", to: "self" }] },
    ],
    empoweredBonus: { keywords: { deflect: 1, ganking: 1 } },
  },
};
