import type { CanonicalCardDefinition } from "../definition.ts";

/** Decree of Rage */
export const card: CanonicalCardDefinition = {
  id: "ven-015-166",
  printings: ["ven-015-166"],
  behavior: {
    timing: "action",
    cannotBeCountered: true,
    targets: [{ kind: "unit", relation: "enemy", domain: "calm" }],
    effects: [{ type: "damage", amount: 4, to: { target: 0 } }],
  },
};
