import type { CanonicalCardDefinition } from "../definition.ts";
import { repeat } from "../spiritforged-helpers.ts";

/** Feral Strength */
export const card: CanonicalCardDefinition = {
  id: "sfd-034-221",
  printings: ["sfd-034-221"],
  behavior: {
    timing: "reaction",
    repeat: repeat(2),
    targets: [{ kind: "unit" }],
    effects: [{ type: "modify", amount: 2, to: { target: 0 } }],
  },
};
