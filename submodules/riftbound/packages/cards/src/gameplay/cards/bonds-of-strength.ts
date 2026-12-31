import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, repeat } from "../spiritforged-helpers.ts";

/** Bonds of Strength */
export const card: CanonicalCardDefinition = {
  id: "sfd-151-221",
  printings: ["sfd-151-221"],
  behavior: {
    timing: "reaction",
    repeat: repeat(2),
    targets: [{ ...friendly, min: 2, max: 2 }],
    effects: [{ type: "modify", amount: 1, to: { target: 0 } }],
  },
};
