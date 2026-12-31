import type { CanonicalCardDefinition } from "../definition.ts";

/** Frostcoat Mother */
export const card: CanonicalCardDefinition = {
  id: "ven-032-166",
  printings: ["ven-032-166"],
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
    empoweredBonus: { might: 3 },
  },
};
