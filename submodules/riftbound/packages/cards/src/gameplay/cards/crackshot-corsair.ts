import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, trigger, damage } from "../behaviors-helpers.ts";

/** Crackshot Corsair */
export const card: CanonicalCardDefinition = {
  id: "ogn-130-298",
  printings: ["ogn-130-298"],
  behavior: trigger(
    "attack",
    [{ type: "damage", amount: 1, to: target }],
    [{ ...unit, relation: "enemy", here: true }],
  ),
};
