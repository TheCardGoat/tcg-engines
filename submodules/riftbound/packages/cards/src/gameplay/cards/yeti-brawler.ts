import type { CanonicalCardDefinition } from "../definition.ts";

/** Yeti Brawler */
export const card: CanonicalCardDefinition = {
  id: "unl-018-219",
  printings: ["unl-018-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "conquer",
        condition: { minimumExcessCombatDamage: 3 },
        effects: [
          { type: "token", cardId: "unl-t05", amount: 2, location: "base", exhausted: true },
        ],
      },
    ],
  },
};
