import type { CanonicalCardDefinition } from "../definition.ts";

/** Trifarian Captain */
export const card: CanonicalCardDefinition = {
  id: "rad-129-167",
  printings: ["rad-129-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        effects: [
          {
            type: "inspectDeck",
            amount: 4,
            remainder: "captainRest",
            select: {
              kinds: ["unit", "gear"],
              maxEnergy: 3,
              maxPower: 1,
              optional: true,
              destination: "draw",
              reveal: true,
            },
          },
          { type: "recycleCards", to: { selected: "captainRest" } },
        ],
      },
    ],
  },
};
