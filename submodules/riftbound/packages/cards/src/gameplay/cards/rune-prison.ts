import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, spell } from "../behaviors-helpers.ts";

/** Rune Prison */
export const card: CanonicalCardDefinition = {
  id: "ogn-050-298",
  printings: ["ogn-050-298"],
  behavior: spell([{ type: "stun", to: target }], [unit], "action"),
};
