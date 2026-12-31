import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, battlefield, target } from "../behaviors-helpers.ts";

/** The Syren */
export const card: CanonicalCardDefinition = {
  id: "ogn-184-298",
  printings: ["ogn-184-298"],
  behavior: {
    effects: [],
    activated: [
      {
        exhaust: true,
        cost: { energy: 1, power: 0, domains: [] },
        targets: [{ ...friendly, battlefield: true }],
        effects: [{ type: "moveToBase", to: target }],
      },
    ],
  },
};
