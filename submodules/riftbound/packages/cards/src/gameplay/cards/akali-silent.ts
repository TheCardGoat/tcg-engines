import type { CanonicalCardDefinition } from "../definition.ts";

/** Akali, Silent */
export const card: CanonicalCardDefinition = {
  id: "ven-038-166",
  printings: ["ven-038-166", "ven-038a-166"],
  behavior: {
    effects: [],
    passive: "enemyUntargetableOutsideCombat",
    triggers: [
      {
        event: "move",
        condition: "moveBattlefield",
        effects: [{ type: "modify", amount: 2, to: "self" }],
      },
    ],
  },
};
