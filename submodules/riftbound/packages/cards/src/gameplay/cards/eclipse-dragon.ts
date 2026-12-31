import type { CanonicalCardDefinition } from "../definition.ts";

/** Eclipse Dragon */
export const card: CanonicalCardDefinition = {
  id: "ven-016-166",
  printings: ["ven-016-166"],
  behavior: {
    effects: [],
    keywords: { accelerate: 1 },
    triggers: [
      {
        event: "move",
        condition: { controlledCount: { kind: "rune", minimum: 0, maximum: 4 } },
        effects: [{ type: "draw", amount: 1 }],
      },
    ],
  },
};
