import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, target } from "../behaviors-helpers.ts";

/** Unforgiven */
export const card: CanonicalCardDefinition = {
  id: "ogn-259-298",
  printings: ["ogn-259-298", "ogn-305-298", "ogn-305-star-298"],
  behavior: {
    effects: [],
    activated: [
      {
        exhaust: true,
        cost: { energy: 2, power: 0, domains: [] },
        targets: [friendly],
        effects: [{ type: "move", to: target, choice: 0, restriction: "baseLink" }],
      },
    ],
  },
};
