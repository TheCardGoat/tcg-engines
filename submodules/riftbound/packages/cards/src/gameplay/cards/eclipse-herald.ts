import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, friendly } from "../behaviors-helpers.ts";

/** Eclipse Herald */
export const card: CanonicalCardDefinition = {
  id: "ogn-059-298",
  printings: ["ogn-059-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "stun",
        scope: "friendly",
        subject: { kind: "unit", relation: "enemy" },
        effects: [
          { type: "ready", to: "self" },
          { type: "modify", amount: 1, to: "self" },
        ],
      },
    ],
  },
};
