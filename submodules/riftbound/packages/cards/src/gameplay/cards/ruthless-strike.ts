import type { CanonicalCardDefinition } from "../definition.ts";

/** Ruthless Strike */
export const card: CanonicalCardDefinition = {
  id: "ven-008-166",
  printings: ["ven-008-166"],
  behavior: {
    timing: "action",
    cardCosts: [{ type: "discard", amount: 1, optional: true }],
    targets: [{ kind: "unit", battlefield: true }],
    effects: [
      { type: "damage", amount: { additionalCost: { paid: 5, unpaid: 3 } }, to: { target: 0 } },
    ],
  },
};
