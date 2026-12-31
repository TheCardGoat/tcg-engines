import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../behaviors-helpers.ts";

/** Pit Crew */
export const card: CanonicalCardDefinition = {
  id: "ogn-091-298",
  printings: ["ogn-091-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        scope: "friendly",
        subject: { kind: "gear" },
        effects: [{ type: "ready", to: "self" }],
      },
    ],
  },
};
