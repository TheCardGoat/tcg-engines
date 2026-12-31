import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, spell } from "../behaviors-helpers.ts";

/** Smoke Screen */
export const card: CanonicalCardDefinition = {
  id: "ogn-093-298",
  printings: ["ogn-093-298"],
  behavior: spell([{ type: "modify", amount: -4, minimum: 1, to: target }], [unit], "reaction"),
};
