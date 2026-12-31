import type { CanonicalCardDefinition } from "../definition.ts";

/** Amateur Demolitionist */
export const card: CanonicalCardDefinition = {
  id: "rad-001-167",
  printings: ["rad-001-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        effects: [{ type: "token", cardId: "token:bomb", amount: 1, location: "choose" }],
      },
    ],
  },
};
