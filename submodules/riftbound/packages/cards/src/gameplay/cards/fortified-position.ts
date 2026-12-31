import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, trigger } from "../behaviors-helpers.ts";

/** Fortified Position */
export const card: CanonicalCardDefinition = {
  id: "ogn-279-298",
  printings: ["ogn-279-298"],
  behavior: trigger(
    "defend",
    [{ type: "keyword", keyword: "shield", amount: 2, duration: "combat", to: target }],
    [unit],
  ),
};
