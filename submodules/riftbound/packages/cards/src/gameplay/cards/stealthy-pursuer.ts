import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, friendly } from "../behaviors-helpers.ts";

/** Stealthy Pursuer */
export const card: CanonicalCardDefinition = {
  id: "ogn-177-298",
  printings: ["ogn-177-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "move",
        scope: "friendly",
        subject: { kind: "unit" },
        moveFromHere: true,
        optional: true,
        effects: [{ type: "moveToEventDestination", to: "self" }],
      },
    ],
  },
};
