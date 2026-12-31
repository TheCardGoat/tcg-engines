import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, draw, spell } from "../behaviors-helpers.ts";

/** Meditation */
export const card: CanonicalCardDefinition = {
  id: "ogn-048-298",
  printings: ["ogn-048-298"],
  behavior: {
    ...spell([draw()], [], "reaction"),
    cardCosts: [{ type: "exhaust", amount: 1, optional: true, kinds: ["unit"], effects: [draw()] }],
  },
};
