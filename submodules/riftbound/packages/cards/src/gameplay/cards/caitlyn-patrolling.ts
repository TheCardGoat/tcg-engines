import type { CanonicalCardDefinition } from "../definition.ts";
import { battlefield, target, keywords, damage } from "../behaviors-helpers.ts";

/** Caitlyn, Patrolling */
export const card: CanonicalCardDefinition = {
  id: "ogn-068-298",
  printings: ["ogn-068-298"],
  behavior: {
    effects: [],
    keywords: { backline: 1 },
    activated: [
      {
        exhaust: true,
        condition: "sourceAtBattlefield",
        targets: [battlefield],
        effects: [{ type: "damage", amount: { might: "self" }, to: target }],
      },
    ],
  },
};
