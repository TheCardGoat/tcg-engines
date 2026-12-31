import type { CanonicalCardDefinition } from "../definition.ts";

/** Scorched Earth */
export const card: CanonicalCardDefinition = {
  id: "rad-006-167",
  printings: ["rad-006-167"],
  behavior: {
    timing: "action",
    targets: [{ kind: "unit", battlefield: true, min: 0, max: { splitDamage: 5 } }],
    targetGroups: [{ targets: [0], sameLocation: true }],
    effects: [{ type: "splitDamage", amount: 5, to: { target: 0 } }],
  },
};
