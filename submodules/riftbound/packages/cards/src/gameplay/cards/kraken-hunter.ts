import type { CanonicalCardDefinition } from "../definition.ts";
import { keywords } from "../behaviors-helpers.ts";

/** Kraken Hunter */
export const card: CanonicalCardDefinition = {
  id: "ogn-150-298",
  printings: ["ogn-150-298"],
  behavior: {
    effects: [],
    keywords: { accelerate: 1, assault: 1 },
    cardCosts: [{ type: "spendBuff", amount: "any", discount: { power: 1 } }],
  },
};
