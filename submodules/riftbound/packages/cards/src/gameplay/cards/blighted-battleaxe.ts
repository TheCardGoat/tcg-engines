import type { CanonicalCardDefinition } from "../definition.ts";

/** Blighted Battleaxe */
export const card: CanonicalCardDefinition = {
  id: "unl-019-219",
  printings: ["unl-019-219"],
  behavior: {
    effects: [],
    activated: [
      {
        keyword: "equip",
        cost: { energy: 1, power: 1, domains: ["fury"] },
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [{ type: "attach", to: "self", unit: { target: 0 } }],
      },
    ],
    attachment: {
      triggers: [
        {
          event: "end",
          condition: "notConqueredThisTurn",
          effects: [
            { type: "detach", to: "grantingEquipment" },
            { type: "damage", amount: 4, to: "self" },
          ],
        },
      ],
    },
  },
};
