import type { CanonicalCardDefinition } from "../definition.ts";
import { sprite } from "../unleashed-helpers.ts";

/** Lillia, Fae Fawn */
export const card: CanonicalCardDefinition = {
  id: "unl-082-219",
  printings: ["unl-082-219", "unl-082a-219"],
  behavior: {
    effects: [],
    keywords: { accelerate: 1 },
    triggers: [{ event: "move", effects: [sprite("moveOrigin")] }],
  },
};
