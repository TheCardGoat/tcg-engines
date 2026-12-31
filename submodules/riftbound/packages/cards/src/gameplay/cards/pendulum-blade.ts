import type { CanonicalCardDefinition } from "../definition.ts";

/** Pendulum Blade */
export const card: CanonicalCardDefinition = {
  id: "ven-011-166",
  printings: ["ven-011-166"],
  behavior: {
    effects: [],
    activated: [
      {
        keyword: "equip",
        cost: { energy: 0, power: 1, domains: ["fury"] },
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [{ type: "attach", to: "self", unit: { target: 0 } }],
      },
    ],
    attachment: {
      triggers: [
        {
          event: "move",
          condition: "moveBattlefield",
          effects: [{ type: "modify", amount: 2, to: "self" }],
        },
      ],
    },
  },
};
