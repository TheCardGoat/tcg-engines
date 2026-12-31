import type { CanonicalCardDefinition } from "../definition.ts";

/** Steel Paws */
export const card: CanonicalCardDefinition = {
  id: "ven-043-166",
  printings: ["ven-043-166"],
  behavior: {
    effects: [],
    keywords: { deflect: 1 },
    activated: [
      {
        keyword: "empower",
        cost: { energy: 7, power: 0, domains: [] },
        effects: [{ type: "empower", to: "self" }],
      },
    ],
    empoweredBonus: { might: 7 },
  },
};
