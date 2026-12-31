import type { CanonicalCardDefinition } from "../definition.ts";
import { gold } from "../spiritforged-helpers.ts";

/** Wages of Pain */
export const card: CanonicalCardDefinition = {
  id: "sfd-070-221",
  printings: ["sfd-070-221"],
  behavior: {
    timing: "action",
    keywords: { hidden: 1 },
    targets: [{ kind: "unit", battlefield: true }],
    effects: [{ type: "damage", amount: 3, to: { target: 0 } }, gold()],
  },
};
