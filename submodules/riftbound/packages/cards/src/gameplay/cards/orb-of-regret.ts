import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target } from "../behaviors-helpers.ts";

/** Orb of Regret */
export const card: CanonicalCardDefinition = {
  id: "ogn-090-298",
  printings: ["ogn-090-298"],
  behavior: {
    effects: [],
    activated: [
      {
        exhaust: true,
        targets: [unit],
        effects: [{ type: "modify", amount: -1, minimum: 1, to: target }],
      },
    ],
  },
};
