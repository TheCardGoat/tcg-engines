import type { CanonicalCardDefinition } from "../definition.ts";
import { keywords } from "../behaviors-helpers.ts";

/** Vi, Destructive */
export const card: CanonicalCardDefinition = {
  id: "ogn-036-298",
  printings: ["ogn-036-298", "ven-167-166"],
  behavior: {
    effects: [],
    keywords: { ganking: 1 },
    activated: [
      {
        cardCosts: [{ type: "recycle", amount: 1 }],
        effects: [{ type: "modify", amount: 1, to: "self" }],
      },
    ],
  },
};
