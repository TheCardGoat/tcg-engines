import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../behaviors-helpers.ts";

/** Viktor, Innovator */
export const card: CanonicalCardDefinition = {
  id: "ogn-117-298",
  printings: ["ogn-117-298", "ogn-117a-298", "ven-176-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        scope: "friendly",
        condition: "opponentsTurn",
        subject: { card: true },
        effects: [{ type: "token", cardId: "ogn-271-298", amount: 1, location: "base" }],
      },
    ],
  },
};
