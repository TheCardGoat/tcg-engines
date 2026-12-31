import type { CanonicalCardDefinition } from "../definition.ts";

/** Blossoming Dreamroot */
export const card: CanonicalCardDefinition = {
  id: "rad-024-167",
  printings: ["rad-024-167"],
  behavior: {
    effects: [],
    keywords: { deploy: 1 },
    triggers: [
      {
        event: "winCombat",
        scope: "friendly",
        eventHere: true,
        effects: [{ type: "draw", amount: 1 }],
      },
    ],
  },
};
