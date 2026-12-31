import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Arise! */
export const card: CanonicalCardDefinition = {
  id: "sfd-198-221",
  printings: ["sfd-198-221"],
  behavior: {
    effects: [
      {
        type: "token",
        cardId: "token:sand-soldier",
        amount: { count: { kind: "gear", relation: "friendly", tag: "Equipment" } },
        location: "choose",
        remember: "soldiers",
      },
      {
        type: "reflexive",
        selection: "soldiers",
        ability: {
          targets: [{ kind: "unit", linkedCards: true, min: 0, max: 2 }],
          effects: [{ type: "ready", to: { target: 0 } }],
        },
      },
    ],
  },
};
