import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Yordle Explorer */
export const card: CanonicalCardDefinition = {
  id: "sfd-100-221",
  printings: ["sfd-100-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        scope: "friendly",
        subject: { card: true, minPower: 2 },
        effects: [{ type: "draw", amount: 1 }],
      },
    ],
  },
};
