import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, target } from "../behaviors-helpers.ts";

/** Unlicensed Armory */
export const card: CanonicalCardDefinition = {
  id: "ogn-023-298",
  printings: ["ogn-023-298"],
  behavior: {
    effects: [],
    activated: [
      {
        exhaust: true,
        cardCosts: [{ type: "discard", amount: 1 }],
        targets: [friendly],
        effects: [
          { type: "recallOnDeath", to: target, cost: { energy: 0, power: 1, domains: ["fury"] } },
        ],
      },
    ],
  },
};
