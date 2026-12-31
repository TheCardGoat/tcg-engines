import type { CanonicalCardDefinition } from "../definition.ts";

/** Master of Shadows */
export const card: CanonicalCardDefinition = {
  id: "ven-143-166",
  printings: ["ven-143-166", "ven-191-166", "ven-191-star-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "banish",
        scope: "friendly",
        subject: { owner: "self", card: true },
        effects: [{ type: "empower", to: "self" }],
      },
    ],
    activated: [
      {
        timing: "action",
        exhaust: true,
        cardCosts: [{ type: "disempower", amount: 1, self: true }],
        effects: [
          { type: "discard", amount: 1 },
          { type: "draw", amount: 1 },
        ],
      },
    ],
  },
};
