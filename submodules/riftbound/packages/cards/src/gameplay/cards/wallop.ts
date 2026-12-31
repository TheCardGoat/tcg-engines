import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, spell } from "../behaviors-helpers.ts";

/** Wallop */
export const card: CanonicalCardDefinition = {
  id: "ogn-146-298",
  printings: ["ogn-146-298"],
  behavior: {
    ...spell([{ type: "ready", to: target }], [unit], "action"),
    cardCosts: [{ type: "spendBuff", amount: 1, optional: true, discount: { ignoreBase: true } }],
  },
};
