import type { CanonicalCardDefinition } from "../definition.ts";

/** Evershade Stalker */
export const card: CanonicalCardDefinition = {
  id: "unl-123-219",
  printings: ["unl-123-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        effects: [
          { type: "discard", amount: 1 },
          { type: "draw", amount: 1 },
        ],
      },
    ],
  },
};
