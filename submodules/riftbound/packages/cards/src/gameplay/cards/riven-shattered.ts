import type { CanonicalCardDefinition } from "../definition.ts";

/** Riven, Shattered */
export const card: CanonicalCardDefinition = {
  id: "ven-041-166",
  printings: ["ven-041-166", "ven-171-166"],
  behavior: {
    effects: [],
    keywords: { weaponmaster: 1 },
    triggers: [
      {
        event: "attack",
        targets: [{ kind: "unit", relation: "enemy", here: true }],
        effects: [
          {
            type: "damage",
            to: { target: 0 },
            amount: {
              count: { kind: "gear", tag: "Equipment", attachedToSource: true },
              multiplier: 2,
            },
          },
        ],
      },
    ],
  },
};
