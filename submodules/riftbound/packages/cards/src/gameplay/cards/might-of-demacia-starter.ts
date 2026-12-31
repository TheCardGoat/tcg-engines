import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, draw } from "../behaviors-helpers.ts";

/** Might of Demacia, Starter */
export const card: CanonicalCardDefinition = {
  id: "ogs-023-024",
  printings: ["ogs-023-024"],
  behavior: {
    effects: [],
    triggers: [
      { event: "conquer", scope: "friendly", condition: "fourUnitsHere", effects: [draw(2)] },
    ],
  },
};
