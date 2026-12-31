import type { CanonicalCardDefinition } from "../definition.ts";

/** Rousing Display */
export const card: CanonicalCardDefinition = {
  id: "rad-127-167",
  printings: ["rad-127-167"],
  behavior: {
    keywords: { showOff: 1 },
    showOff: [{ card: true, minEnergy: 7 }],
    effects: [
      {
        type: "ifShowedOff",
        instance: 0,
        effects: [{ type: "token", cardId: "ogn-271-298", amount: 4, location: "base" }],
        otherwise: [{ type: "token", cardId: "ogn-271-298", amount: 2, location: "base" }],
      },
    ],
  },
};
