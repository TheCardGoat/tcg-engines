import type { CanonicalCardDefinition } from "../definition.ts";

/** Helm of Suppression */
export const card: CanonicalCardDefinition = {
  id: "ven-045-166",
  printings: ["ven-045-166"],
  behavior: {
    effects: [],
    activated: [
      {
        keyword: "empower",
        cost: { energy: 4, power: 1, domains: ["calm"] },
        effects: [{ type: "empower", to: "self" }],
      },
    ],
    spellCostModifiers: [
      { relation: "enemy", energy: 1 },
      { relation: "enemy", condition: "sourceEmpowered", power: 1 },
    ],
  },
};
