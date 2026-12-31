import type { CanonicalCardDefinition } from "../definition.ts";

/** Decree of Discord */
export const card: CanonicalCardDefinition = {
  id: "ven-107-166",
  printings: ["ven-107-166"],
  behavior: {
    targets: [{ kind: "unit", relation: "enemy", domain: "order", min: 0, max: "any" }],
    targetGroups: [{ targets: [0], maxTotalMight: 5 }],
    effects: [{ type: "return", to: { target: 0 } }],
  },
};
