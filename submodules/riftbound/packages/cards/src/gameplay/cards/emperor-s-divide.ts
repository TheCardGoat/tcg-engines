import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Emperor's Divide */
export const card: CanonicalCardDefinition = {
  id: "sfd-043-221",
  printings: ["sfd-043-221"],
  behavior: {
    timing: "action",
    keywords: { hidden: 1 },
    targets: [{ ...friendly, battlefield: true, min: 0, max: "any" }],
    targetGroups: [{ targets: [0], sameLocation: true }],
    effects: [{ type: "moveToBase", to: { target: 0 } }],
  },
};
