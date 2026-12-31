import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target } from "../behaviors-helpers.ts";

/** Dangerous Duo */
export const card: CanonicalCardDefinition = {
  id: "ogn-016-298",
  printings: ["ogn-016-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        condition: "legion",
        targets: [unit],
        effects: [{ type: "modify", amount: 2, to: target }],
      },
    ],
  },
};
