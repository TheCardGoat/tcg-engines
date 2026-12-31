import type { CanonicalCardDefinition } from "../definition.ts";
import { battlefield, target, spell } from "../behaviors-helpers.ts";

/** Possession */
export const card: CanonicalCardDefinition = {
  id: "ogn-203-298",
  printings: ["ogn-203-298"],
  behavior: spell(
    [{ type: "takeControl", to: target, recall: true }],
    [{ ...battlefield, relation: "enemy" }],
    "action",
  ),
};
