import type { CanonicalCardDefinition } from "../definition.ts";

/** Mesmerize */
export const card: CanonicalCardDefinition = {
  id: "ven-052-166",
  printings: ["ven-052-166"],
  behavior: {
    timing: "reaction",
    effects: [],
    modes: [
      {
        label: "Return a friendly unit",
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [{ type: "return", to: { target: 0 } }],
      },
      {
        label: "Give an enemy unit -2 Might",
        targets: [{ kind: "unit", relation: "enemy" }],
        effects: [{ type: "modify", amount: -2, to: { target: 0 } }],
      },
    ],
  },
};
