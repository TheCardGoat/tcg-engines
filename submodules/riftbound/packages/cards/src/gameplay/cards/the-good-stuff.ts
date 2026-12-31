import type { CanonicalCardDefinition } from "../definition.ts";

/** The Good Stuff */
export const card: CanonicalCardDefinition = {
  id: "rad-106-167",
  printings: ["rad-106-167"],
  behavior: {
    effects: [],
    keywords: { deploy: 1 },
    triggers: [
      {
        event: "play",
        effects: [
          { type: "discard", amount: 1 },
          { type: "draw", amount: 3 },
        ],
      },
      { event: "hold", effects: [{ type: "return", to: "self" }] },
    ],
  },
};
