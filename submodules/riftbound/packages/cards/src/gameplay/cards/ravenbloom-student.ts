import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, spell } from "../behaviors-helpers.ts";

/** Ravenbloom Student */
export const card: CanonicalCardDefinition = {
  id: "ogn-103-298",
  printings: ["ogn-103-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        scope: "friendly",
        subject: { kind: "spell" },
        effects: [{ type: "modify", amount: 1, to: "self" }],
      },
    ],
  },
};
