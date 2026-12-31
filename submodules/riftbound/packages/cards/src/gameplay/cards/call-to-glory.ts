import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, spell } from "../behaviors-helpers.ts";

/** Call to Glory */
export const card: CanonicalCardDefinition = {
  id: "ogn-207-298",
  printings: ["ogn-207-298"],
  behavior: {
    ...spell([{ type: "modify", amount: 3, to: target }], [unit], "reaction"),
    cardCosts: [{ type: "spendBuff", amount: 1, optional: true, discount: { ignoreBase: true } }],
  },
};
