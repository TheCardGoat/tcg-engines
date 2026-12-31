import type { CanonicalCardDefinition } from "../definition.ts";

/** Escaped Grayback */
export const card: CanonicalCardDefinition = {
  id: "ven-124-166",
  printings: ["ven-124-166"],
  behavior: {
    effects: [],
    activated: [
      {
        keyword: "empower",
        cardCosts: [{ type: "kill", amount: 1, kinds: ["unit"] }],
        effects: [{ type: "empower", to: "self" }],
      },
    ],
    empoweredBonus: { might: 2 },
  },
};
