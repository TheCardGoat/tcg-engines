import type { CanonicalCardDefinition } from "../definition.ts";

/** Sacrifice */
export const card: CanonicalCardDefinition = {
  id: "unl-173-219",
  printings: ["unl-173-219"],
  behavior: {
    timing: "reaction",
    cardCosts: [{ type: "kill", amount: 1, kinds: ["unit"], minMight: 5 }],
    effects: [
      { type: "draw", amount: 2 },
      { type: "channel", amount: 1, exhausted: true },
    ],
  },
};
