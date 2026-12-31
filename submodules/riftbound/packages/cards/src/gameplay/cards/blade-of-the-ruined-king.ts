import type { CanonicalCardDefinition } from "../definition.ts";
import { equip } from "../spiritforged-helpers.ts";

/** Blade of the Ruined King */
export const card: CanonicalCardDefinition = {
  id: "sfd-178-221",
  printings: ["sfd-178-221"],
  // Sterak's Gage
  behavior: {
    // Blade of the Ruined King
    effects: [],
    activated: [{ ...equip("order"), cardCosts: [{ type: "kill", amount: 1, kinds: ["unit"] }] }],
  },
};
