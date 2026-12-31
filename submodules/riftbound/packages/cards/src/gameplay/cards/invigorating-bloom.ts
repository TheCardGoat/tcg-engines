import type { CanonicalCardDefinition } from "../definition.ts";

/** Invigorating Bloom */
export const card: CanonicalCardDefinition = {
  id: "rad-035-167",
  printings: ["rad-035-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [{ type: "modify", amount: 3, to: { target: 0 } }],
      },
    ],
    activated: [
      {
        exhaust: true,
        cardCosts: [{ type: "exhaust", amount: 1, kinds: ["unit"], minMight: 5 }],
        effects: [{ type: "draw", amount: 1 }],
      },
    ],
  },
};
