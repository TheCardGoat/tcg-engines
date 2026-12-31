import type { CanonicalCardDefinition } from "../definition.ts";
import { draw } from "../behaviors-helpers.ts";

/** Scrapyard Champion */
export const card: CanonicalCardDefinition = {
  id: "ogn-020-298",
  printings: ["ogn-020-298"],
  behavior: {
    effects: [],
    triggers: [
      { event: "play", condition: "legion", effects: [{ type: "discard", amount: 2 }, draw(2)] },
    ],
  },
};
