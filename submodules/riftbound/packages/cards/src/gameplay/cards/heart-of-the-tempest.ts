import type { CanonicalCardDefinition } from "../definition.ts";

/** Heart of the Tempest */
export const card: CanonicalCardDefinition = {
  id: "ven-155-166",
  printings: ["ven-155-166", "ven-197-166", "ven-197-star-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        scope: "friendly",
        subject: { card: true, outsideHand: true },
        effects: [{ type: "empower", to: "self" }],
      },
    ],
    activated: [
      {
        timing: "action",
        exhaust: true,
        cardCosts: [{ type: "disempower", amount: 1, self: true }],
        targets: [{ kind: "unit" }],
        effects: [{ type: "keyword", to: { target: 0 }, keyword: "assault", amount: 2 }],
      },
    ],
  },
};
