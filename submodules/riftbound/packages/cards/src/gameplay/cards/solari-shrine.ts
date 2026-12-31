import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, friendly, draw } from "../behaviors-helpers.ts";

/** Solari Shrine */
export const card: CanonicalCardDefinition = {
  id: "ogn-072-298",
  printings: ["ogn-072-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "kill",
        scope: "friendly",
        subject: { kind: "unit", relation: "enemy", stunned: true },
        optional: true,
        exhaust: true,
        effects: [draw()],
      },
    ],
  },
};
