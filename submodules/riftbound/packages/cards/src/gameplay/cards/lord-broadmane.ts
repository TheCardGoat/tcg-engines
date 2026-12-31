import type { CanonicalCardDefinition } from "../definition.ts";

/** Lord Broadmane */
export const card: CanonicalCardDefinition = {
  id: "unl-012-219",
  printings: ["unl-012-219"],
  behavior: {
    effects: [],
    keywords: { ambush: 1 },
    triggers: [
      {
        event: "play",
        effects: [
          {
            type: "keyword",
            keyword: "assault",
            amount: 1,
            to: { all: { kind: "unit", relation: "friendly", here: true, other: true } },
          },
        ],
      },
    ],
  },
};
