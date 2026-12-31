import type { CanonicalCardDefinition } from "../definition.ts";

/** Life from Stone */
export const card: CanonicalCardDefinition = {
  id: "rad-029-167",
  printings: ["rad-029-167"],
  behavior: {
    timing: "reaction",
    cardCosts: [{ type: "exhaust", amount: 1, kinds: ["unit"] }],
    effects: [
      { type: "draw", amount: 1 },
      { type: "channel", amount: 1, exhausted: true },
    ],
  },
};
