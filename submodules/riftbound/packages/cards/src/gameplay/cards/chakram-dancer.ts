import type { CanonicalCardDefinition } from "../definition.ts";

/** Chakram Dancer */
export const card: CanonicalCardDefinition = {
  id: "unl-071-219",
  printings: ["unl-071-219"],
  behavior: {
    effects: [],
    keywords: { ambush: 1 },
    triggers: [
      {
        event: "play",
        effects: [
          {
            type: "keyword",
            keyword: "shield",
            amount: 1,
            to: { all: { kind: "unit", relation: "friendly", here: true, other: true } },
          },
        ],
      },
    ],
  },
};
