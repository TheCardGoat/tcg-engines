import type { CanonicalCardDefinition } from "../definition.ts";

/** Dramatic Visionary */
export const card: CanonicalCardDefinition = {
  id: "unl-062-219",
  printings: ["unl-062-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "death",
        deathknell: true,
        effects: [
          {
            type: "inspectDeck",
            amount: 2,
            remainder: "visionary",
            orderRemainder: true,
            select: { optional: true, max: 2, destination: "recycle" },
          },
        ],
      },
    ],
  },
};
