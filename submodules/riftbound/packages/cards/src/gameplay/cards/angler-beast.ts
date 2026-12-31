import type { CanonicalCardDefinition } from "../definition.ts";

/** Angler Beast */
export const card: CanonicalCardDefinition = {
  id: "unl-132-219",
  printings: ["unl-132-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        effects: [{ type: "return", to: { all: { kind: "unit", maxMight: 2 } } }],
      },
    ],
  },
};
