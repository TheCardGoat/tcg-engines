import type { CanonicalCardDefinition } from "../definition.ts";
import { goldOffer } from "../spiritforged-helpers.ts";

/** Card Sharp */
export const card: CanonicalCardDefinition = {
  id: "sfd-081-221",
  printings: ["sfd-081-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        effects: [
          {
            type: "if",
            condition: "opponentsTurn",
            effects: [goldOffer("opponent"), goldOffer("self")],
            otherwise: [goldOffer("self"), goldOffer("opponent")],
          },
          {
            type: "token",
            cardId: "sfd-t03",
            amount: { selectedCount: { key: "opponentGold", maximum: 1 } },
            location: "base",
            exhausted: true,
          },
        ],
      },
    ],
  },
};
