import type { CanonicalCardDefinition } from "../definition.ts";
import { draw } from "../behaviors-helpers.ts";

/** The Dreaming Tree */
export const card: CanonicalCardDefinition = {
  id: "ogn-292-298",
  printings: ["ogn-292-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "spellTarget",
        firstFriendlySpellTargetHere: true,
        effects: [{ type: "draw", amount: 1, player: "eventPlayer" }],
      },
    ],
  },
};
