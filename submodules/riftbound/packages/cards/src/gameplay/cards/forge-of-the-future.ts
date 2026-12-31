import type { CanonicalCardDefinition } from "../definition.ts";
import { target, trigger } from "../behaviors-helpers.ts";

/** Forge of the Future */
export const card: CanonicalCardDefinition = {
  id: "ogn-212-298",
  printings: ["ogn-212-298"],
  behavior: {
    ...trigger("play", [{ type: "token", cardId: "ogn-271-298", amount: 1, location: "base" }]),
    activated: [
      {
        cardCosts: [{ type: "kill", amount: 1, self: true }],
        targets: [{ kind: "card", zone: "trash", min: 0, max: 4 }],
        effects: [{ type: "recycleCards", to: target }],
      },
    ],
  },
};
