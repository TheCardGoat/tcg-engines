import type { CanonicalCardDefinition } from "../definition.ts";
import { repeat } from "../spiritforged-helpers.ts";

/** Blood Rush */
export const card: CanonicalCardDefinition = {
  id: "sfd-003-221",
  printings: ["sfd-003-221"],
  // Spiritforged errata makes Blood Rush's grant last only this turn.
  behavior: {
    timing: "action",
    repeat: repeat(1),
    targets: [{ kind: "unit" }],
    effects: [{ type: "keyword", keyword: "assault", amount: 2, to: { target: 0 } }],
  },
};
