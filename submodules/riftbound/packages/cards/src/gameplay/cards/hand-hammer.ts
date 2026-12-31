import type { CanonicalCardDefinition } from "../definition.ts";

/** Hand Hammer */
export const card: CanonicalCardDefinition = {
  id: "ven-027-166",
  printings: ["ven-027-166"],
  behavior: {
    effects: [],
    activated: [
      {
        keyword: "equip",
        cost: { energy: 0, power: 1, domains: ["calm"] },
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [{ type: "attach", to: "self", unit: { target: 0 } }],
      },
    ],
    attachment: {
      conditionalMight: [
        {
          condition: {
            controlledCount: {
              kind: "unit",
              here: true,
              other: true,
              atBattlefield: true,
              minimum: 1,
              maximum: 1,
            },
          },
          amount: 2,
        },
      ],
    },
  },
};
