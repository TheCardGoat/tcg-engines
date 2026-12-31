import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Bard, Mercurial */
export const card: CanonicalCardDefinition = {
  id: "sfd-079-221",
  printings: ["sfd-079-221", "sfd-228-221", "sfd-228-star-221"],
  behavior: {
    effects: [],
    cardCosts: [{ type: "exhaust", amount: 1, kinds: ["legend"], optional: true }],
    triggers: [
      {
        event: "play",
        requiresAdditionalCost: true,
        targets: [{ ...friendly, min: 0, max: "any" }],
        effects: [{ type: "move", to: { target: 0 }, choice: 0, restriction: "open" }],
      },
    ],
  },
};
