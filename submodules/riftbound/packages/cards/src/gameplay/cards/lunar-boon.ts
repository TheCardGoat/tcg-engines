import type { CanonicalCardDefinition } from "../definition.ts";

/** Lunar Boon */
export const card: CanonicalCardDefinition = {
  id: "unl-125-219",
  printings: ["unl-125-219"],
  behavior: {
    timing: "reaction",
    effects: [
      { type: "discard", amount: 1 },
      { type: "draw", amount: 2 },
    ],
  },
};
