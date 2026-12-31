import type { CanonicalCardDefinition } from "../definition.ts";

/** Renekton, Rage Fueled */
export const card: CanonicalCardDefinition = {
  id: "ven-019-166",
  printings: ["ven-019-166", "ven-019a-166"],
  behavior: {
    effects: [],
    keywords: { accelerate: 1 },
    triggers: [
      {
        event: "attack",
        condition: { controlledCount: { kind: "rune", minimum: 0, maximum: 4 } },
        effects: [
          {
            type: "damage",
            to: { all: { kind: "unit", relation: "enemy", here: true } },
            amount: 2,
          },
        ],
      },
    ],
  },
};
