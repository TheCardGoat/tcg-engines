import type { CanonicalCardDefinition } from "../definition.ts";

/** Tricksy Tentacles */
export const card: CanonicalCardDefinition = {
  id: "unl-054-219",
  printings: ["unl-054-219"],
  behavior: {
    targets: [{ kind: "unit", relation: "enemy", min: 0, max: "any" }],
    targetGroups: [{ targets: [0], sameController: true, maxTotalMight: 8 }],
    effects: [{ type: "move", to: { target: 0 }, choice: 0 }],
  },
};
