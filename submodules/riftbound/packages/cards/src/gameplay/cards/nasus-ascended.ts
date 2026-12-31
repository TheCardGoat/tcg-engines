import type { CanonicalCardDefinition } from "../definition.ts";

/** Nasus, Ascended */
export const card: CanonicalCardDefinition = {
  id: "ven-046-166",
  printings: ["ven-046-166", "ven-046a-166"],
  behavior: {
    effects: [],
    keywords: { deflect: 2 },
    activated: [
      {
        keyword: "empower",
        cost: { energy: 8, power: 0, domains: [] },
        effects: [{ type: "empower", to: "self" }],
      },
    ],
    empoweredTriggers: [{ event: "conquer", effects: [{ type: "points", amount: 1 }] }],
  },
};
