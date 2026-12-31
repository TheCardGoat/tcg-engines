import type { CanonicalCardDefinition } from "../definition.ts";
import { battlefield, target, damage } from "../behaviors-helpers.ts";

/** Iron Ballista */
export const card: CanonicalCardDefinition = {
  id: "ogn-017-298",
  printings: ["ogn-017-298"],
  behavior: {
    effects: [],
    entersExhausted: true,
    activated: [
      {
        exhaust: true,
        targets: [battlefield],
        effects: [{ type: "damage", amount: 2, to: target }],
      },
    ],
  },
};
