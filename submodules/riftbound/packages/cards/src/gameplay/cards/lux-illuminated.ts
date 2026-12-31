import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../behaviors-helpers.ts";

/** Lux, Illuminated */
export const card: CanonicalCardDefinition = {
  id: "ogs-006-024",
  printings: ["ogs-006-024"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        scope: "friendly",
        condition: "spell5",
        effects: [{ type: "modify", amount: 3, to: "self" }],
      },
    ],
  },
};
