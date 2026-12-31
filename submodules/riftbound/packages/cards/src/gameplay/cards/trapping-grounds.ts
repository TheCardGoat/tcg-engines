import type { CanonicalCardDefinition } from "../definition.ts";

/** Trapping Grounds */
export const card: CanonicalCardDefinition = {
  id: "unl-217-219",
  printings: ["unl-217-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "conquer",
        condition: { minimumExcessCombatDamage: 3 },
        effects: [{ type: "token", cardId: "unl-t02", amount: 1, location: "choose" }],
      },
    ],
  },
};
