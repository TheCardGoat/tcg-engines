import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, friendly, target } from "../behaviors-helpers.ts";

/** Radiant Dawn */
export const card: CanonicalCardDefinition = {
  id: "ogn-261-298",
  printings: ["ogn-261-298", "ogn-306-298", "ogn-306-star-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "stun",
        scope: "friendly",
        subject: { kind: "unit", relation: "enemy" },
        oncePerEvent: true,
        targets: [friendly],
        effects: [{ type: "buff", to: target }],
      },
    ],
  },
};
