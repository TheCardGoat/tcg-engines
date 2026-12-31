import type { CanonicalCardDefinition } from "../definition.ts";

/** Momentary Companion */
export const card: CanonicalCardDefinition = {
  id: "rad-095-167",
  printings: ["rad-095-167"],
  behavior: {
    effects: [],
    keywords: { hidden: 1 },
    triggers: [
      {
        event: "play",
        condition: "opponentsTurn",
        effects: [
          { type: "keyword", keyword: "temporary", amount: 1, duration: "permanent", to: "self" },
        ],
      },
    ],
  },
};
