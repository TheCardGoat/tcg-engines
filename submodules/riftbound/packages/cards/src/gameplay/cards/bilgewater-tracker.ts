import type { CanonicalCardDefinition } from "../definition.ts";

/** Bilgewater Tracker */
export const card: CanonicalCardDefinition = {
  id: "rad-003-167",
  printings: ["rad-003-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        targets: [{ kind: "unit", min: 0, max: 2 }],
        effects: [{ type: "damage", amount: 1, to: { target: 0 } }],
      },
    ],
  },
};
