import type { CanonicalCardDefinition } from "../definition.ts";

/** Corrupt Enforcer */
export const card: CanonicalCardDefinition = {
  id: "sfd-123-221",
  printings: ["sfd-123-221"],
  behavior: {
    effects: [],
    triggers: [
      { event: "move", condition: "moveBattlefield", effects: [{ type: "discard", amount: 1 }] },
      { event: "winCombat", effects: [{ type: "draw", amount: 1 }] },
    ],
  },
};
