import type { CanonicalCardDefinition } from "../definition.ts";

/** Shen, Leader of the Kinkou Order */
export const card: CanonicalCardDefinition = {
  id: "ven-138-166",
  printings: ["ven-138-166", "ven-138a-166"],
  behavior: {
    effects: [],
    keywords: { shield: 1 },
    triggers: [
      {
        event: "hold",
        condition: {
          controlledCount: { kind: "unit", here: true, other: true, minimum: 1, maximum: 1 },
        },
        effects: [{ type: "points", amount: 1 }],
      },
    ],
  },
};
