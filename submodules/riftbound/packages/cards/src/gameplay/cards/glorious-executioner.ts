import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Glorious Executioner */
export const card: CanonicalCardDefinition = {
  id: "sfd-185-221",
  printings: ["sfd-185-221", "sfd-242-221"],
  behavior: {
    effects: [],
    triggers: [{ event: "winCombat", scope: "friendly", effects: [{ type: "draw", amount: 1 }] }],
  },
};
