import type { CanonicalCardDefinition } from "../definition.ts";

/** Evelynn, In Control */
export const card: CanonicalCardDefinition = {
  id: "rad-109-167",
  printings: ["rad-109-167", "rad-109a-167", "rad-sp3-005"],
  behavior: {
    effects: [],
    keywords: { disarm: 1 },
    triggers: [
      { event: "hold", condition: "hiddenHere", effects: [{ type: "points", amount: 1 }] },
    ],
  },
};
