import type { CanonicalCardDefinition } from "../definition.ts";

/** Akali, Deadly Weapon */
export const card: CanonicalCardDefinition = {
  id: "ven-021-166",
  printings: ["ven-021-166", "ven-021a-166"],
  behavior: {
    effects: [],
    activated: [
      {
        keyword: "empower",
        cost: { energy: 2, power: 1, domains: ["fury"] },
        effects: [{ type: "empower", to: "self" }],
      },
    ],
    empoweredBonus: { might: 1 },
    triggers: [
      {
        event: "move",
        optional: true,
        targets: [{ kind: "unit", battlefield: true, movementEndpoint: true }],
        effects: [
          {
            type: "if",
            condition: "sourceEmpowered",
            effects: [{ type: "damage", to: { target: 0 }, amount: 2 }],
            otherwise: [{ type: "damage", to: { target: 0 }, amount: 1 }],
          },
        ],
      },
    ],
  },
};
