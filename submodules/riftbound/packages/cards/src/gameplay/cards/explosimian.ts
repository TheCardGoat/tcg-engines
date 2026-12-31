import type { CanonicalCardDefinition } from "../definition.ts";

/** Explosimian */
export const card: CanonicalCardDefinition = {
  id: "rad-094-167",
  printings: ["rad-094-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "hold",
        effects: [
          {
            type: "token",
            cardId: "token:bomb",
            amount: 3,
            location: "choose",
            singleLocation: true,
          },
        ],
      },
    ],
  },
};
