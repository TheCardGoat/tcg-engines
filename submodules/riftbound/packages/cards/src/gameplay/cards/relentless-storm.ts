import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, friendly, channel } from "../behaviors-helpers.ts";

/** Relentless Storm */
export const card: CanonicalCardDefinition = {
  id: "ogn-249-298",
  printings: ["ogn-249-298", "ogn-300-298", "ogn-300-star-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        scope: "friendly",
        subject: { kind: "unit", minMight: 5 },
        optional: true,
        exhaust: true,
        effects: [{ type: "channel", amount: 1, exhausted: true }],
      },
    ],
  },
};
