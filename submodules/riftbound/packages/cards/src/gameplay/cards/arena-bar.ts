import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, target } from "../behaviors-helpers.ts";

/** Arena Bar */
export const card: CanonicalCardDefinition = {
  id: "ogn-124-298",
  printings: ["ogn-124-298"],
  behavior: {
    effects: [],
    activated: [
      {
        exhaust: true,
        targets: [{ ...friendly, exhausted: true }],
        effects: [{ type: "buff", to: target }],
      },
    ],
  },
};
