import type { CanonicalCardDefinition } from "../definition.ts";

/** Seraphine, Inspiring */
export const card: CanonicalCardDefinition = {
  id: "rad-065-167",
  printings: ["rad-065-167", "rad-065a-167"],
  behavior: {
    effects: [],
    keywords: { disarm: 2 },
    triggers: [
      {
        event: "exhaust",
        scope: "friendly",
        byController: true,
        minimumExhaustedUnits: 3,
        oncePerEvent: true,
        oncePerTurn: true,
        optional: true,
        effects: [{ type: "draw", amount: 1 }],
      },
    ],
  },
};
