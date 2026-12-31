import type { CanonicalCardDefinition } from "../definition.ts";

/** Elnuk Herd */
export const card: CanonicalCardDefinition = {
  id: "rad-081-167",
  printings: ["rad-081-167"],
  behavior: {
    effects: [],
    keywords: { hidden: 1 },
    triggers: [
      {
        event: "play",
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [
          { type: "modify", to: { target: 0 }, amount: 3 },
          {
            type: "if",
            condition: "playedFromHidden",
            effects: [{ type: "recycleCards", to: "self" }],
          },
        ],
      },
    ],
  },
};
