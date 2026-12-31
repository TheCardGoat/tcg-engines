import type { CanonicalCardDefinition } from "../definition.ts";
import { channel } from "../behaviors-helpers.ts";

/** Obelisk of Power */
export const card: CanonicalCardDefinition = {
  id: "ogn-284-298",
  printings: ["ogn-284-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "begin",
        condition: "firstBeginning",
        effects: [{ type: "channel", amount: 1, player: "eventPlayer" }],
      },
    ],
  },
};
