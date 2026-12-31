import type { CanonicalCardDefinition } from "../definition.ts";

/** Sumpworks Map */
export const card: CanonicalCardDefinition = {
  id: "unl-085-219",
  printings: ["unl-085-219"],
  behavior: {
    effects: [],
    timing: "reaction",
    keywords: { temporary: 1 },
    triggers: [
      {
        event: "conquer",
        additionalEvents: ["hold"],
        scope: "enemy",
        effects: [{ type: "draw", amount: 1 }],
      },
    ],
  },
};
