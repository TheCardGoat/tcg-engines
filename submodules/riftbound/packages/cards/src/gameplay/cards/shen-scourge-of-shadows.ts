import type { CanonicalCardDefinition } from "../definition.ts";

/** Shen, Scourge of Shadows */
export const card: CanonicalCardDefinition = {
  id: "ven-042-166",
  printings: ["ven-042-166", "ven-042a-166", "ven-170-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "hold",
        condition: {
          controlledCount: { kind: "unit", here: true, other: true, minimum: 1, maximum: 1 },
        },
        effects: [{ type: "draw", amount: 1 }],
      },
    ],
  },
};
