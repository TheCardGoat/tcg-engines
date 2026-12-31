import type { CanonicalCardDefinition } from "../definition.ts";
import { hunt } from "../unleashed-helpers.ts";

/** Wuju Apprentice */
export const card: CanonicalCardDefinition = {
  id: "unl-040-219",
  printings: ["unl-040-219"],
  behavior: {
    effects: [],
    keywords: { hunt: 1, level: 1 },
    triggers: [
      { event: "play", condition: { minimumXp: 6 }, effects: [{ type: "draw", amount: 1 }] },
    ],
  },
};
