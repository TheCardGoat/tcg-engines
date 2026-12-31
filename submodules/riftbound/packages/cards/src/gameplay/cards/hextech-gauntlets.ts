import type { CanonicalCardDefinition } from "../definition.ts";

/** Hextech Gauntlets */
export const card: CanonicalCardDefinition = {
  id: "unl-188-219",
  printings: ["unl-188-219"],
  behavior: {
    effects: [],
    activated: [
      {
        keyword: "equip",
        cost: { energy: 3, power: 1, domains: [] },
        energyDiscount: { targetMight: 0 },
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [{ type: "attach", to: "self", unit: { target: 0 } }],
      },
    ],
    attachment: {
      triggers: [
        {
          event: "conquer",
          condition: { minimumExcessCombatDamage: 3 },
          effects: [{ type: "draw", amount: 1 }],
        },
      ],
    },
  },
};
