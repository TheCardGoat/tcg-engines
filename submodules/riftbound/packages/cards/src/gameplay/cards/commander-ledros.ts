import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, keywords } from "../behaviors-helpers.ts";

/** Commander Ledros */
export const card: CanonicalCardDefinition = {
  id: "ogn-231-298",
  printings: ["ogn-231-298"],
  behavior: {
    effects: [],
    keywords: { deflect: 1, ganking: 1 },
    cardCosts: [{ type: "kill", amount: "any", kinds: ["unit"], discount: { power: 1 } }],
  },
};
