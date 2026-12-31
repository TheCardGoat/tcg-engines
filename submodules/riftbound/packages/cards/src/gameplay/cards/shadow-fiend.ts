import type { CanonicalCardDefinition } from "../definition.ts";

/** Shadow Fiend */
export const card: CanonicalCardDefinition = {
  id: "ven-014-166",
  printings: ["ven-014-166"],
  behavior: {
    effects: [],
    activated: [
      {
        keyword: "empower",
        cost: { energy: 2, power: 1, domains: ["fury"] },
        effects: [{ type: "empower", to: "self" }],
      },
    ],
    empoweredBonus: { keywords: { assault: 3 } },
  },
};
