import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../behaviors-helpers.ts";

/** Ember Monk */
export const card: CanonicalCardDefinition = {
  id: "ogn-167-298",
  printings: ["ogn-167-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        scope: "friendly",
        subject: { card: true, fromHidden: true },
        effects: [{ type: "modify", amount: 2, to: "self" }],
      },
    ],
  },
};
