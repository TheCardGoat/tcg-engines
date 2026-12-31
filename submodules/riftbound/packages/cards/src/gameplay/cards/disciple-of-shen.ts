import type { CanonicalCardDefinition } from "../definition.ts";

/** Disciple of Shen */
export const card: CanonicalCardDefinition = {
  id: "ven-117-166",
  printings: ["ven-117-166"],
  behavior: {
    effects: [],
    keywords: { hidden: 1 },
    conditionalKeywords: [
      {
        condition: {
          all: [
            "sourceAtBattlefield",
            { controlledCount: { kind: "unit", here: true, other: true, minimum: 1, maximum: 1 } },
          ],
        },
        keywords: { shield: 3 },
      },
    ],
  },
};
