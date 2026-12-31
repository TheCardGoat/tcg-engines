import type { CanonicalCardDefinition } from "../definition.ts";
import { battlefield, target, trigger, damage } from "../behaviors-helpers.ts";

/** Riptide Rex */
export const card: CanonicalCardDefinition = {
  id: "ogn-092-298",
  printings: ["ogn-092-298"],
  behavior: trigger(
    "play",
    [{ type: "damage", amount: 6, to: target }],
    [{ ...battlefield, relation: "enemy" }],
  ),
};
