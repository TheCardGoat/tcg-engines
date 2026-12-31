import type { CanonicalCardDefinition } from "../definition.ts";

/** Soul's Reflection */
export const card: CanonicalCardDefinition = {
  id: "ven-151-166",
  printings: ["ven-151-166", "ven-195-166", "ven-195-star-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "empower",
        scope: "friendly",
        subject: { other: true },
        effects: [{ type: "empower", to: "self" }],
      },
    ],
    activated: [
      {
        exhaust: true,
        cardCosts: [{ type: "disempower", amount: 1, self: true }],
        targets: [{ kind: "unit", battlefield: true }],
        effects: [{ type: "modify", amount: -2, to: { target: 0 } }],
      },
    ],
  },
};
