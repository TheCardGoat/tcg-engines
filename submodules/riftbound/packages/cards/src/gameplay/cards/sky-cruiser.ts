import type { CanonicalCardDefinition } from "../definition.ts";

/** Sky Cruiser */
export const card: CanonicalCardDefinition = {
  id: "ven-060-166",
  printings: ["ven-060-166"],
  behavior: {
    effects: [],
    activated: [
      {
        cost: { energy: 1, power: 0, domains: [] },
        exhaust: true,
        cardCosts: [{ type: "discard", amount: 1, kinds: ["gear"] }],
        targets: [{ kind: "unit", battlefield: true }],
        effects: [{ type: "damage", amount: 4, to: { target: 0 } }],
      },
    ],
  },
};
