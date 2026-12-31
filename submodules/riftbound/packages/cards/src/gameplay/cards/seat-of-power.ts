import type { CanonicalCardDefinition } from "../definition.ts";

/** Seat of Power */
export const card: CanonicalCardDefinition = {
  id: "sfd-217-221",
  printings: ["sfd-217-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "conquer",
        effects: [{ type: "draw", amount: { controlledBattlefields: { otherThanHere: true } } }],
      },
    ],
  },
};
