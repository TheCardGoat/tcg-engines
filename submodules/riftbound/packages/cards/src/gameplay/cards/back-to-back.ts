import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, target, spell } from "../behaviors-helpers.ts";

/** Back to Back */
export const card: CanonicalCardDefinition = {
  id: "ogn-206-298",
  printings: ["ogn-206-298"],
  behavior: spell(
    [{ type: "modify", amount: 2, to: target }],
    [{ ...friendly, min: 2, max: 2 }],
    "reaction",
  ),
};
