import type { CanonicalCardDefinition } from "../definition.ts";

/** Enthusiastic Promoter */
export const card: CanonicalCardDefinition = {
  id: "unl-043-219",
  printings: ["unl-043-219"],
  behavior: {
    effects: [],
    keywords: { backline: 1 },
    triggers: [
      { event: "hold", effects: [{ type: "buff", to: { all: { kind: "unit", here: true } } }] },
    ],
  },
};
