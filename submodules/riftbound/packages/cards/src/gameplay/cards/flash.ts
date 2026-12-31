import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, battlefield, target, spell } from "../behaviors-helpers.ts";

/** Flash */
export const card: CanonicalCardDefinition = {
  id: "ogs-011-024",
  printings: ["ogs-011-024"],
  behavior: spell(
    [{ type: "moveToBase", to: target }],
    [{ ...friendly, battlefield: true, min: 0, max: 2 }],
    "reaction",
  ),
};
