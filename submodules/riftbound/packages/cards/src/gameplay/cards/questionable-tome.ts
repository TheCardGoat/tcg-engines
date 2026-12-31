import type { CanonicalCardDefinition } from "../definition.ts";

/** Questionable Tome */
export const card: CanonicalCardDefinition = {
  id: "ven-054-166",
  printings: ["ven-054-166"],
  behavior: {
    effects: [],
    activated: [
      { keyword: "empower", exhaust: true, effects: [{ type: "empower", to: "self" }] },
      {
        exhaust: true,
        cost: { energy: 1, power: 0, domains: [] },
        cardCosts: [{ type: "disempower", amount: 1, self: true }],
        effects: [{ type: "draw", amount: 1 }],
      },
    ],
  },
};
