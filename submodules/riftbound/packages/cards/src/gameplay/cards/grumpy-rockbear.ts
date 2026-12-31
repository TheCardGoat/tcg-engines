import type { CanonicalCardDefinition } from "../definition.ts";

/** Grumpy Rockbear */
export const card: CanonicalCardDefinition = {
  id: "ven-050-166",
  printings: ["ven-050-166"],
  behavior: {
    effects: [],
    activated: [
      {
        keyword: "empower",
        cost: { energy: 12, power: 0, domains: [] },
        energyDiscount: { count: { kind: "rune", relation: "friendly" } },
        effects: [{ type: "empower", to: "self" }],
      },
    ],
    empoweredBonus: { keywords: { deflect: 1, shield: 3 } },
  },
};
