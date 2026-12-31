import type { CanonicalCardDefinition } from "../definition.ts";

/** Shadow Order Disciple */
export const card: CanonicalCardDefinition = {
  id: "ven-095-166",
  printings: ["ven-095-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "move",
        optional: true,
        cardCosts: [{ type: "burn", amount: 1 }],
        effects: [{ type: "modify", to: "self", amount: 1 }],
      },
    ],
  },
};
