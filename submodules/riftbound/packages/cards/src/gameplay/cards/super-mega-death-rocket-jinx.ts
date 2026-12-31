import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, friendly, target, spell, damage } from "../behaviors-helpers.ts";

/** Super Mega Death Rocket!, Jinx */
export const card: CanonicalCardDefinition = {
  id: "ogn-252-298",
  printings: ["ogn-252-298"],
  behavior: {
    ...spell([{ type: "damage", amount: 5, to: target }], [unit]),
    triggers: [
      {
        event: "conquer",
        scope: "friendly",
        activeZone: "trash",
        optional: true,
        cardCosts: [{ type: "discard", amount: 1 }],
        effects: [{ type: "return", to: { selfIn: "trash" } }],
      },
    ],
  },
};
