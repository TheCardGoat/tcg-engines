import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Loyal Pup */
export const card: CanonicalCardDefinition = {
  id: "sfd-126-221",
  printings: ["sfd-126-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "playerDefend",
        scope: "friendly",
        optional: true,
        effects: [{ type: "moveToEventLocation", to: "self" }],
      },
    ],
  },
};
