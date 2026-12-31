import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, friendly } from "../behaviors-helpers.ts";

/** Pirate's Haven */
export const card: CanonicalCardDefinition = {
  id: "ogn-143-298",
  printings: ["ogn-143-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "ready",
        scope: "friendly",
        subject: { kind: "unit", relation: "friendly" },
        effects: [{ type: "modify", amount: 1, to: "subject" }],
      },
    ],
  },
};
