import type { CanonicalCardDefinition } from "../definition.ts";
import { sprite } from "../unleashed-helpers.ts";

/** Sprite Queen */
export const card: CanonicalCardDefinition = {
  id: "unl-084-219",
  printings: ["unl-084-219"],
  behavior: {
    effects: [],
    triggers: [{ event: "play", additionalEvents: ["begin"], effects: [sprite("base")] }],
  },
};
