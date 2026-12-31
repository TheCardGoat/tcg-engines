import type { CanonicalCardDefinition } from "../definition.ts";

/** Hextech Disc */
export const card: CanonicalCardDefinition = {
  id: "ven-087-166",
  printings: ["ven-087-166"],
  behavior: {
    effects: [],
    activated: [
      { keyword: "empower", exhaust: true, effects: [{ type: "empower", to: "self" }] },
      {
        exhaust: true,
        cost: { energy: 1, power: 0, domains: [] },
        cardCosts: [{ type: "disempower", amount: 1, self: true }],
        effects: [{ type: "token", cardId: "token:mech", amount: 1, location: "base" }],
      },
    ],
  },
};
