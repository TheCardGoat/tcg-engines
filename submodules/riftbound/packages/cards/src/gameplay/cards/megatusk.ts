import type { CanonicalCardDefinition } from "../definition.ts";

/** Megatusk */
export const card: CanonicalCardDefinition = {
  id: "unl-126-219",
  printings: ["unl-126-219"],
  behavior: {
    effects: [],
    activated: [
      {
        xpCost: 3,
        effects: [
          {
            type: "keyword",
            keyword: "ganking",
            amount: 1,
            to: { all: { kind: "unit", relation: "friendly", here: true } },
          },
        ],
      },
    ],
  },
};
