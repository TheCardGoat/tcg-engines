import type { CanonicalCardDefinition } from "../definition.ts";
import { sprite } from "../unleashed-helpers.ts";

/** Sprite Fountain */
export const card: CanonicalCardDefinition = {
  id: "unl-078-219",
  printings: ["unl-078-219"],
  behavior: {
    effects: [],
    keywords: { temporary: 1 },
    triggers: [
      { event: "play", effects: [sprite("base")] },
      { event: "death", deathknell: true, effects: [sprite("base")] },
    ],
  },
};
