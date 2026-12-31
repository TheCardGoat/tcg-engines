import type { CanonicalCardDefinition } from "../definition.ts";

/** Steadfast Outrider */
export const card: CanonicalCardDefinition = {
  id: "rad-128-167",
  printings: ["rad-128-167"],
  behavior: {
    effects: [],
    keywords: { tank: 1 },
    conditionalMight: [
      {
        condition: {
          controlledCount: {
            kinds: ["unit", "gear"],
            other: true,
            here: true,
            atBattlefield: true,
            minimum: 2,
          },
        },
        amount: 2,
      },
    ],
  },
};
