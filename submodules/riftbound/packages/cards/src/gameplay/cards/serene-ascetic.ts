import type { CanonicalCardDefinition } from "../definition.ts";

/** Serene Ascetic */
export const card: CanonicalCardDefinition = {
  id: "ven-030-166",
  printings: ["ven-030-166"],
  behavior: {
    effects: [],
    activated: [
      {
        keyword: "empower",
        cost: { energy: 3, power: 0, domains: [] },
        effects: [{ type: "empower", to: "self" }],
      },
    ],
    empoweredBonus: { keywords: { deflect: 1, shield: 3 } },
  },
};
