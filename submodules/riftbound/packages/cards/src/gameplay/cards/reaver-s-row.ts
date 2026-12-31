import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, target } from "../behaviors-helpers.ts";

/** Reaver's Row */
export const card: CanonicalCardDefinition = {
  id: "ogn-285-298",
  printings: ["ogn-285-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "defend",
        optional: true,
        targets: [{ ...friendly, here: true }],
        effects: [{ type: "moveToBase", to: target }],
      },
    ],
  },
};
