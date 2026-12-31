import type { CanonicalCardDefinition } from "../definition.ts";
import { xp } from "../unleashed-helpers.ts";

/** Nilah, Joyful Ascetic */
export const card: CanonicalCardDefinition = {
  id: "unl-115-219",
  printings: ["unl-115-219"],
  behavior: {
    effects: [],
    keywords: { accelerate: 1, ganking: 1 },
    triggers: [{ event: "move", effects: [xp()] }],
  },
};
