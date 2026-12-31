import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, repeat } from "../spiritforged-helpers.ts";

/** Danger Zone */
export const card: CanonicalCardDefinition = {
  id: "sfd-182-221",
  printings: ["sfd-182-221"],
  behavior: {
    timing: "reaction",
    repeat: repeat(1, 1),
    effects: [{ type: "modify", amount: 1, to: { all: { ...friendly, tag: "Mech" } } }],
  },
};
