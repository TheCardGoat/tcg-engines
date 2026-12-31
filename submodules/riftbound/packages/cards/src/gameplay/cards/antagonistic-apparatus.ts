import type { CanonicalCardDefinition } from "../definition.ts";

/** Antagonistic Apparatus */
export const card: CanonicalCardDefinition = {
  id: "rad-009-167",
  printings: ["rad-009-167"],
  behavior: {
    effects: [],
    entersReady: true,
    triggers: [
      {
        event: "play",
        effects: [
          { type: "token", cardId: "token:mech", amount: 1, location: "here", ready: true },
        ],
      },
    ],
  },
};
