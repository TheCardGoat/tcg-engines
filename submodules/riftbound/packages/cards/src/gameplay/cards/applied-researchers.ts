import type { CanonicalCardDefinition } from "../definition.ts";

/** Applied Researchers */
export const card: CanonicalCardDefinition = {
  id: "ven-055-166",
  printings: ["ven-055-166"],
  behavior: {
    effects: [],
    activated: [
      {
        keyword: "empower",
        cost: { energy: 3, power: 0, domains: [] },
        effects: [{ type: "empower", to: "self" }],
      },
    ],
    spellCostModifiers: [
      {
        relation: "friendly",
        condition: "sourceEmpowered",
        energy: -1,
        power: -1,
        minimumEnergy: 1,
      },
    ],
  },
};
