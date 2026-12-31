import type { CanonicalCardDefinition } from "../definition.ts";

/** Bandle Scouts' Academy */
export const card: CanonicalCardDefinition = {
  id: "rad-157-167",
  printings: ["rad-157-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "hide",
        eventHere: true,
        effects: [
          { type: "token", cardId: "sfd-t03", amount: 1, location: "base", exhausted: true },
        ],
      },
    ],
  },
};
