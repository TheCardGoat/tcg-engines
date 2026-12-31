import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, spell } from "../behaviors-helpers.ts";

/** Cleave */
export const card: CanonicalCardDefinition = {
  id: "ogn-004-298",
  printings: ["ogn-004-298"],
  behavior: spell(
    [{ type: "keyword", keyword: "assault", amount: 3, to: target }],
    [unit],
    "action",
  ),
};
