import type { CanonicalCardDefinition } from "../definition.ts";

/** Loyal Poro */
export const card: CanonicalCardDefinition = {
  id: "unl-156-219",
  printings: ["unl-156-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "death",
        deathknell: true,
        condition: { controlledCount: { kind: "unit", other: true, here: true, minimum: 1 } },
        effects: [{ type: "draw", amount: 1 }],
      },
    ],
  },
};
