import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, draw } from "../behaviors-helpers.ts";

/** Lady of Luminosity, Starter */
export const card: CanonicalCardDefinition = {
  id: "ogs-021-024",
  printings: ["ogs-021-024"],
  behavior: {
    effects: [],
    triggers: [{ event: "play", scope: "friendly", condition: "spell5", effects: [draw()] }],
  },
};
