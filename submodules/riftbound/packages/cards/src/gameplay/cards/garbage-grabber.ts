import type { CanonicalCardDefinition } from "../definition.ts";
import { draw } from "../behaviors-helpers.ts";

/** Garbage Grabber */
export const card: CanonicalCardDefinition = {
  id: "ogn-099-298",
  printings: ["ogn-099-298"],
  behavior: {
    effects: [],
    activated: [
      {
        exhaust: true,
        cost: { energy: 1, power: 0, domains: [] },
        cardCosts: [{ type: "recycle", amount: 3 }],
        effects: [draw()],
      },
    ],
  },
};
