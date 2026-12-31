import type { CanonicalCardDefinition } from "../definition.ts";

/** Fate Weaver */
export const card: CanonicalCardDefinition = {
  id: "unl-064-219",
  printings: ["unl-064-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        effects: [
          {
            type: "inspectDeck",
            amount: 4,
            remainder: "fate",
            select: {
              kind: "spell",
              minEnergy: 4,
              optional: true,
              reveal: true,
              destination: "draw",
            },
          },
          { type: "recycleCards", to: { selected: "fate" } },
        ],
      },
    ],
  },
};
