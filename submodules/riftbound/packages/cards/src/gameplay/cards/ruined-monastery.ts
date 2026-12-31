import type { CanonicalCardDefinition } from "../definition.ts";

/** Ruined Monastery */
export const card: CanonicalCardDefinition = {
  id: "rad-166-167",
  printings: ["rad-166-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "conquer",
        optional: true,
        effects: [
          { type: "discard", amount: 1 },
          { type: "channel", amount: 1, exhausted: true },
        ],
      },
    ],
  },
};
