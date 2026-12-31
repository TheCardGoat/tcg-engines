import type { CanonicalCardDefinition } from "../definition.ts";

/** Overloaded Traveler */
export const card: CanonicalCardDefinition = {
  id: "rad-072-167",
  printings: ["rad-072-167"],
  behavior: {
    effects: [],
    conditionalMight: [
      {
        condition: {
          controlledCount: {
            kind: "gear",
            keyword: "deploy",
            here: true,
            atBattlefield: true,
            minimum: 1,
          },
        },
        amount: 1,
      },
    ],
  },
};
