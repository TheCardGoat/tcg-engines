import type { CanonicalCardDefinition } from "../definition.ts";

/** LeBlanc, Fragmented */
export const card: CanonicalCardDefinition = {
  id: "unl-172-219",
  printings: ["unl-172-219", "unl-172a-219"],
  behavior: {
    effects: [],
    keywords: { assault: 1 },
    triggers: [
      {
        event: "death",
        deathknell: true,
        effects: [
          {
            type: "if",
            condition: "yourBeginning",
            effects: [{ type: "draw", amount: 2 }],
            otherwise: [{ type: "draw", amount: 1 }],
          },
        ],
      },
    ],
  },
};
