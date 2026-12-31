import type { CanonicalCardDefinition } from "../definition.ts";

/** Reckless Innovator */
export const card: CanonicalCardDefinition = {
  id: "rad-105-167",
  printings: ["rad-105-167"],
  behavior: {
    effects: [],
    keywords: { accelerate: 1 },
    triggers: [
      {
        event: "exhaust",
        effects: [],
        modes: [
          {
            label: "Play a Gold exhausted",
            effects: [
              { type: "token", cardId: "unl-t05", amount: 1, exhausted: true, location: "base" },
            ],
          },
          {
            label: "Pay Chaos Power to draw",
            effects: [
              {
                type: "payCost",
                cost: { energy: 0, power: 1, domains: ["chaos"] },
                effects: [{ type: "draw", amount: 1 }],
              },
            ],
          },
        ],
      },
    ],
  },
};
