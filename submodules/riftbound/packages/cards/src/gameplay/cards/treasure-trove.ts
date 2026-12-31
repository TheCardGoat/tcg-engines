import type { CanonicalCardDefinition } from "../definition.ts";
import { draw, channel, trigger } from "../behaviors-helpers.ts";

/** Treasure Trove */
export const card: CanonicalCardDefinition = {
  id: "ogn-186-298",
  printings: ["ogn-186-298"],
  behavior: {
    ...trigger("leaveBoard", [draw(), { type: "channel", amount: 1, exhausted: true }]),
    activated: [
      {
        exhaust: true,
        cost: { energy: 0, power: 1, domains: ["chaos"] },
        effects: [{ type: "kill", to: "self" }],
      },
    ],
  },
};
