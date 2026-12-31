import type { CanonicalCardDefinition } from "../definition.ts";

/** Swain, Visionary */
export const card: CanonicalCardDefinition = {
  id: "ven-065-166",
  printings: ["ven-065-166", "ven-173-166"],
  behavior: {
    effects: [],
    keywords: { vision: 1 },
    triggers: [
      {
        event: "conquer",
        condition: {
          all: [{ finalizedKind: "unit" }, { finalizedKind: "gear" }, { finalizedKind: "spell" }],
        },
        effects: [{ type: "points", amount: 1 }],
      },
    ],
  },
};
