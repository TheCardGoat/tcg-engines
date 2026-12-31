import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, friendly, target } from "../behaviors-helpers.ts";

/** Baited Hook */
export const card: CanonicalCardDefinition = {
  id: "ogn-242-298",
  printings: ["ogn-242-298"],
  behavior: {
    effects: [],
    activated: [
      {
        exhaust: true,
        cost: { energy: 1, power: 1, domains: ["order"] },
        targets: [friendly],
        effects: [
          { type: "kill", to: target, remember: "killed" },
          {
            type: "inspectDeck",
            amount: 5,
            remainder: "rest",
            select: {
              key: "selected",
              kind: "unit",
              optional: true,
              maxMight: { sum: [{ remembered: "killed", stat: "might" }, 1] },
              destination: "banished",
            },
          },
          { type: "playCard", to: { selected: "selected" }, ignoreCost: "base" },
          { type: "recycleCards", to: { selected: "rest" } },
        ],
      },
    ],
  },
};
