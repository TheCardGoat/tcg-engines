import type { CanonicalCardDefinition } from "../definition.ts";

/** Resplendent Rostrum */
export const card: CanonicalCardDefinition = {
  id: "rad-046-167",
  printings: ["rad-046-167"],
  behavior: {
    effects: [],
    activated: [
      {
        exhaust: true,
        effects: [
          { type: "draw", amount: 1 },
          { type: "channel", amount: 1, exhausted: true },
        ],
      },
    ],
    triggers: [
      {
        event: "exhaust",
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [{ type: "modify", amount: 3, to: { target: 0 } }],
      },
    ],
  },
};
