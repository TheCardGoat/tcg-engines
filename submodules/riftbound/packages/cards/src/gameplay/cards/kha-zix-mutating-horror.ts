import type { CanonicalCardDefinition } from "../definition.ts";
import { xp } from "../unleashed-helpers.ts";

/** Kha'Zix, Mutating Horror */
export const card: CanonicalCardDefinition = {
  id: "unl-143-219",
  printings: ["unl-143-219", "unl-143a-219"],
  behavior: {
    effects: [],
    keywords: { ambush: 1 },
    triggers: [
      {
        event: "attack",
        additionalEvents: ["defend"],
        condition: "enemyAloneHere",
        effects: [{ type: "modify", amount: 2, to: "self" }, xp(2)],
      },
    ],
  },
};
