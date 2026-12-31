import type { CanonicalCardDefinition } from "../definition.ts";
import { draw } from "../behaviors-helpers.ts";

/** Poro Herder */
export const card: CanonicalCardDefinition = {
  id: "ogn-061-298",
  printings: ["ogn-061-298"],
  behavior: {
    effects: [],
    triggers: [
      { event: "play", condition: "friendlyPoro", effects: [{ type: "buff", to: "self" }, draw()] },
    ],
  },
};
