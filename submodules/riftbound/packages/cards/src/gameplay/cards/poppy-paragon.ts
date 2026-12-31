import type { CanonicalCardDefinition } from "../definition.ts";
import { xp } from "../unleashed-helpers.ts";

/** Poppy, Paragon */
export const card: CanonicalCardDefinition = {
  id: "unl-116-219",
  printings: ["unl-116-219", "unl-116a-219"],
  behavior: {
    effects: [],
    keywords: { deflect: 1 },
    triggers: [
      {
        event: "play",
        condition: "enemyNearVictory",
        effects: [{ type: "ready", to: "self" }, xp(3)],
      },
    ],
  },
};
