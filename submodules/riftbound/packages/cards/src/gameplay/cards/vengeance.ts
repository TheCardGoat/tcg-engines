import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, spell } from "../behaviors-helpers.ts";

/** Vengeance */
export const card: CanonicalCardDefinition = {
  id: "ogn-229-298",
  printings: ["ogn-229-298"],
  behavior: spell([{ type: "kill", to: target }], [unit]),
};
