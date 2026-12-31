import type { CanonicalCardDefinition } from "../definition.ts";
import { xp } from "../unleashed-helpers.ts";

/** Mister Root */
export const card: CanonicalCardDefinition = {
  id: "unl-127-219",
  printings: ["unl-127-219"],
  behavior: {
    effects: [],
    keywords: { accelerate: 1 },
    triggers: [{ event: "move", condition: "moveBattlefield", effects: [xp(2)] }],
  },
};
