import type { CanonicalCardDefinition } from "../definition.ts";

/** Parallel Convergence */
export const card: CanonicalCardDefinition = {
  id: "rad-051-167",
  printings: ["rad-051-167"],
  behavior: {
    cardCosts: [{ type: "return", amount: 1, kinds: ["unit"] }],
    targets: [{ kind: "unit", battlefield: true }],
    effects: [{ type: "damage", amount: 5, to: { target: 0 } }],
  },
};
