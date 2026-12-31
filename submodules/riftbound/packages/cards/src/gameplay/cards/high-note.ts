import type { CanonicalCardDefinition } from "../definition.ts";

/** High Note */
export const card: CanonicalCardDefinition = {
  id: "rad-048-167",
  printings: ["rad-048-167"],
  behavior: {
    timing: "reaction",
    targets: [{ kind: "unit" }],
    effects: [
      {
        type: "modify",
        to: { target: 0 },
        amount: { count: { kind: "unit", relation: "friendly", exhausted: true }, multiplier: -1 },
      },
    ],
  },
};
