import type { CanonicalCardDefinition } from "../definition.ts";

/** Crumbling Sands */
export const card: CanonicalCardDefinition = {
  id: "ven-039-166",
  printings: ["ven-039-166"],
  behavior: {
    timing: "reaction",
    targets: [{ kind: "spell" }],
    effects: [{ type: "counter", to: { target: 0 }, requiresOtherOpponentSpell: true }],
  },
};
