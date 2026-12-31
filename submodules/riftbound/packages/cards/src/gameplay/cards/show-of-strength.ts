import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Show of Strength */
export const card: CanonicalCardDefinition = {
  id: "sfd-106-221",
  printings: ["sfd-106-221"],
  behavior: {
    timing: "reaction",
    effects: [{ type: "draw", amount: { count: { ...friendly, minMight: 5 } } }],
  },
};
