import type { CanonicalCardDefinition } from "../definition.ts";
import { draw } from "../behaviors-helpers.ts";

/** Monastery of Hirana */
export const card: CanonicalCardDefinition = {
  id: "ogn-282-298",
  printings: ["ogn-282-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "conquer",
        optional: true,
        cardCosts: [{ type: "spendBuff", amount: 1 }],
        effects: [draw()],
      },
    ],
  },
};
