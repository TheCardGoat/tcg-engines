import type { CanonicalCardDefinition } from "../definition.ts";

/** Blue Sentinel */
export const card: CanonicalCardDefinition = {
  id: "unl-087-219",
  printings: ["unl-087-219", "unl-087a-219"],
  behavior: {
    effects: [],
    keywords: { shield: 2 },
    extraScoringTriggers: "hold",
    triggers: [
      {
        event: "hold",
        effects: [
          {
            type: "delay",
            event: "main",
            ability: { effects: [{ type: "add", power: "universal" }] },
          },
        ],
      },
    ],
  },
};
