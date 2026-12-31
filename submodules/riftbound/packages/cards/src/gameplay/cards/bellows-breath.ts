import type { CanonicalCardDefinition } from "../definition.ts";
import { repeat } from "../spiritforged-helpers.ts";

/** Bellows Breath */
export const card: CanonicalCardDefinition = {
  id: "sfd-080-221",
  printings: ["sfd-080-221"],
  behavior: {
    timing: "action",
    repeat: repeat(1, 1, ["mind"]),
    targets: [{ kind: "unit", min: 0, max: 3 }],
    targetGroups: [{ targets: [0], sameLocation: true }],
    effects: [{ type: "damage", amount: 1, to: { target: 0 } }],
  },
};
