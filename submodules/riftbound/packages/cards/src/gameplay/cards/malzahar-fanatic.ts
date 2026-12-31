import type { CanonicalCardDefinition } from "../definition.ts";
import { unit } from "../behaviors-helpers.ts";

/** Malzahar, Fanatic */
export const card: CanonicalCardDefinition = {
  id: "ogn-113-298",
  printings: ["ogn-113-298"],
  behavior: {
    effects: [],
    activated: [
      {
        timing: "action",
        exhaust: true,
        cardCosts: [{ type: "kill", amount: 1, kinds: ["unit", "gear"] }],
        effects: [{ type: "add", power: "universal", amount: 2 }],
      },
    ],
  },
};
