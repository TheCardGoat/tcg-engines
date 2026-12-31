import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, target } from "../behaviors-helpers.ts";

/** Blind Monk */
export const card: CanonicalCardDefinition = {
  id: "ogn-257-298",
  printings: ["ogn-257-298", "ogn-304-298", "ogn-304-star-298"],
  behavior: {
    effects: [],
    activated: [
      {
        exhaust: true,
        cost: { energy: 1, power: 0, domains: [] },
        targets: [friendly],
        effects: [{ type: "buff", to: target }],
      },
    ],
  },
};
