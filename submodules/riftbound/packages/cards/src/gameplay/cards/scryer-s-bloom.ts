import type { CanonicalCardDefinition } from "../definition.ts";
import { xp } from "../unleashed-helpers.ts";

/** Scryer's Bloom */
export const card: CanonicalCardDefinition = {
  id: "unl-136-219",
  printings: ["unl-136-219"],
  behavior: {
    effects: [],
    entersExhausted: true,
    activated: [
      {
        cost: { energy: 1, power: 0, domains: [] },
        exhaust: true,
        cardCosts: [{ type: "kill", amount: 1, self: true }],
        effects: [
          {
            type: "inspectDeck",
            amount: 2,
            remainder: "bloom",
            orderRemainder: true,
            select: { optional: true, max: 2, destination: "recycle" },
          },
          { type: "draw", amount: 1 },
          xp(),
        ],
      },
    ],
  },
};
