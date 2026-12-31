import type { CanonicalCardDefinition } from "../definition.ts";

/** Boy Who Shattered Time */
export const card: CanonicalCardDefinition = {
  id: "rad-139-167",
  printings: ["rad-139-167", "rad-168-167"],
  behavior: {
    effects: [],
    activated: [
      {
        keyword: "empower",
        exhaust: true,
        cost: { energy: 1, power: 0, domains: [] },
        effects: [{ type: "empower", to: "self" }],
      },
      {
        exhaust: true,
        cardCosts: [{ type: "disempower", amount: 1, self: true }],
        effects: [
          {
            type: "nextUnit",
            energyDiscount: 2,
            powerDiscount: 1,
            trigger: { event: "end", scope: "any", effects: [{ type: "kill", to: "self" }] },
          },
        ],
      },
    ],
  },
};
