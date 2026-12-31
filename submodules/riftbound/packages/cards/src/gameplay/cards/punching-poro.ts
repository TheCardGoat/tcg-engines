import type { CanonicalCardDefinition } from "../definition.ts";

/** Punching Poro */
export const card: CanonicalCardDefinition = {
  id: "ven-007-166",
  printings: ["ven-007-166"],
  behavior: {
    effects: [],
    activated: [
      {
        keyword: "empower",
        cardCosts: [{ type: "discard", amount: 1 }],
        effects: [{ type: "empower", to: "self" }],
      },
    ],
    empoweredBonus: { might: 1 },
  },
};
