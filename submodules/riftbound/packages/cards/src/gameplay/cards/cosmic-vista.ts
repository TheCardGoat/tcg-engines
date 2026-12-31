import type { CanonicalCardDefinition } from "../definition.ts";

/** Cosmic Vista */
export const card: CanonicalCardDefinition = {
  id: "rad-160-167",
  printings: ["rad-160-167"],
  behavior: {
    effects: [],
    triggers: [
      { event: "hold", condition: "runeDeckEmpty", effects: [{ type: "points", amount: 1 }] },
    ],
  },
};
