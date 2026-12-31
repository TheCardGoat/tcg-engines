import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../behaviors-helpers.ts";

/** Darius, Trifarian */
export const card: CanonicalCardDefinition = {
  id: "ogn-027-298",
  printings: ["ogn-027-298", "ogn-027a-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        scope: "friendly",
        condition: "secondCard",
        subject: { card: true },
        effects: [
          { type: "modify", amount: 2, to: "self" },
          { type: "ready", to: "self" },
        ],
      },
    ],
  },
};
