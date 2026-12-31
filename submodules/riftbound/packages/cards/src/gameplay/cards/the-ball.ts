import type { CanonicalCardDefinition } from "../definition.ts";

/** The Ball */
export const card: CanonicalCardDefinition = {
  id: "rad-146-167",
  printings: ["rad-146-167"],
  behavior: {
    effects: [],
    keywords: { deploy: 1, ganking: 1 },
    triggers: [
      {
        event: "play",
        additionalEvents: ["move"],
        effects: [],
        modes: [
          { label: "Draw 1", effects: [{ type: "draw", amount: 1 }] },
          {
            label: "Deal 2 to enemy units here",
            effects: [
              {
                type: "damage",
                amount: 2,
                to: { all: { kind: "unit", relation: "enemy", here: true } },
              },
            ],
          },
        ],
      },
    ],
  },
};
