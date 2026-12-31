import type { CanonicalCardDefinition } from "../definition.ts";

/** Iron Revenant */
export const card: CanonicalCardDefinition = {
  id: "rad-143-167",
  printings: ["rad-143-167", "rad-170-167"],
  behavior: {
    effects: [],
    activated: [
      {
        timing: "reaction",
        exhaust: true,
        cardCosts: [{ type: "banish", amount: 1, kinds: ["unit", "gear"], from: "trash" }],
        effects: [{ type: "add", power: "universal", unitOrGearPlaysOnly: true }],
      },
    ],
  },
};
