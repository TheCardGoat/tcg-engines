import type { CanonicalCardDefinition } from "../definition.ts";

/** Concert Poster */
export const card: CanonicalCardDefinition = {
  id: "rad-116-167",
  printings: ["rad-116-167"],
  behavior: {
    effects: [],
    keywords: { deploy: 1 },
    triggers: [
      {
        event: "play",
        additionalEvents: ["conquer"],
        optional: true,
        cost: { energy: 1, power: 0, domains: [] },
        effects: [{ type: "token", cardId: "ven-t04", amount: 1, location: "base" }],
      },
    ],
  },
};
