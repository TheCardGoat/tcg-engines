import type { CanonicalCardDefinition } from "../definition.ts";

/** Consuming Curse */
export const card: CanonicalCardDefinition = {
  id: "ven-010-166",
  printings: ["ven-010-166"],
  behavior: {
    timing: "action",
    targets: [{ kind: "unit", battlefield: true }],
    effects: [
      { type: "damage", amount: 2, bonusDamage: { sameNameInTrash: true }, to: { target: 0 } },
    ],
  },
};
