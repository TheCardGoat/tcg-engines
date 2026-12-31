import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, spell } from "../behaviors-helpers.ts";

/** Primal Strength */
export const card: CanonicalCardDefinition = {
  id: "ogn-154-298",
  printings: ["ogn-154-298"],
  behavior: spell([{ type: "modify", amount: 7, to: target }], [unit], "action"),
};
