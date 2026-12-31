import type { CanonicalCardDefinition } from "../definition.ts";

/** Red Brambleback */
export const card: CanonicalCardDefinition = {
  id: "unl-029-219",
  printings: ["unl-029-219", "unl-029a-219"],
  behavior: {
    effects: [],
    keywords: { accelerate: 1 },
    extraScoringTriggers: "conquer",
    triggers: [
      {
        event: "conquer",
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [{ type: "buff", to: { target: 0 } }],
      },
    ],
  },
};
