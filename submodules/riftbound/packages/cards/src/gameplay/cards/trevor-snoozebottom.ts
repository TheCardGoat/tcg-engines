import type { CanonicalCardDefinition } from "../definition.ts";
import { sprite } from "../unleashed-helpers.ts";

/** Trevor Snoozebottom */
export const card: CanonicalCardDefinition = {
  id: "unl-048-219",
  printings: ["unl-048-219"],
  behavior: {
    effects: [],
    keywords: { shield: 1 },
    triggers: [{ event: "hold", effects: [sprite("here")] }],
  },
};
