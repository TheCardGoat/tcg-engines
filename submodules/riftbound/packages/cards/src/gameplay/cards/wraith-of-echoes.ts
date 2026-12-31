import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, friendly, draw } from "../behaviors-helpers.ts";

/** Wraith of Echoes */
export const card: CanonicalCardDefinition = {
  id: "ogn-118-298",
  printings: ["ogn-118-298"],
  // Core Rules 383.1.b explicitly specifies another friendly unit.
  behavior: {
    effects: [],
    triggers: [
      {
        event: "death",
        scope: "friendly",
        firstFriendlyUnitDeath: true,
        subject: { kind: "unit", other: true },
        effects: [draw()],
      },
    ],
  },
};
