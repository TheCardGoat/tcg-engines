import type { CanonicalCardDefinition } from "../definition.ts";

/** Storm Raptor */
export const card: CanonicalCardDefinition = {
  id: "rad-036-167",
  printings: ["rad-036-167"],
  behavior: {
    effects: [],
    keywords: { deflect: 1 },
    triggers: [
      {
        event: "death",
        scope: "enemy",
        subject: { kind: "unit", stunned: true, here: true },
        effects: [{ type: "draw", amount: 1 }],
      },
    ],
  },
};
