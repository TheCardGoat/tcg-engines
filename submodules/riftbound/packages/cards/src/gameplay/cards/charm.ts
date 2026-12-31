import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, spell } from "../behaviors-helpers.ts";

/** Charm */
export const card: CanonicalCardDefinition = {
  id: "ogn-043-298",
  printings: ["ogn-043-298"],
  behavior: spell([{ type: "move", to: target, choice: 0 }], [{ ...unit, relation: "enemy" }]),
};
