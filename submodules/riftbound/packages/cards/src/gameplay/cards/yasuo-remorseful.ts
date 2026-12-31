import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, trigger, damage } from "../behaviors-helpers.ts";

/** Yasuo, Remorseful */
export const card: CanonicalCardDefinition = {
  id: "ogn-076-298",
  printings: ["ogn-076-298", "ogn-076a-298"],
  behavior: trigger(
    "attack",
    [{ type: "damage", amount: { might: "self" }, to: target }],
    [{ ...unit, relation: "enemy", here: true }],
  ),
};
