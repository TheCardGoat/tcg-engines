import type { CanonicalCardDefinition } from "../definition.ts";
import { draw, channel, spell } from "../behaviors-helpers.ts";

/** Find Your Center */
export const card: CanonicalCardDefinition = {
  id: "ogn-047-298",
  printings: ["ogn-047-298"],
  behavior: {
    ...spell([draw(), { type: "channel", amount: 1, exhausted: true }], [], "action"),
    discount: "enemyNearVictory",
  },
};
