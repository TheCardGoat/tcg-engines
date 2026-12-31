import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../behaviors-helpers.ts";

/** Jinx, Rebel */
export const card: CanonicalCardDefinition = {
  id: "ogn-202-298",
  printings: ["ogn-202-298", "ogn-202a-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "discard",
        scope: "friendly",
        oncePerEvent: true,
        effects: [
          { type: "ready", to: "self" },
          { type: "modify", amount: 1, to: "self" },
        ],
      },
    ],
  },
};
