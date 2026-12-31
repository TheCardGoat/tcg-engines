import type { CanonicalCardDefinition } from "../definition.ts";
import { draw } from "../behaviors-helpers.ts";

/** Loose Cannon */
export const card: CanonicalCardDefinition = {
  id: "ogn-251-298",
  printings: ["ogn-251-298", "ogn-301-298", "ogn-301-star-298"],
  behavior: {
    effects: [],
    triggers: [
      { event: "begin", effects: [{ type: "if", condition: "lowHand", effects: [draw()] }] },
    ],
  },
};
