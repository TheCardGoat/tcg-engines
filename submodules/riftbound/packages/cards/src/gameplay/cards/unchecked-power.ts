import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, battlefield, spell, damage } from "../behaviors-helpers.ts";

/** Unchecked Power */
export const card: CanonicalCardDefinition = {
  id: "ogn-123-298",
  printings: ["ogn-123-298"],
  behavior: spell([
    { type: "exhaust", to: { all: friendly } },
    { type: "damage", amount: 12, to: { all: battlefield } },
  ]),
};
