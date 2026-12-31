import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, friendly, spell } from "../behaviors-helpers.ts";

/** Challenge */
export const card: CanonicalCardDefinition = {
  id: "ogn-128-298",
  printings: ["ogn-128-298"],
  behavior: spell(
    [{ type: "fight", first: 0, second: 1 }],
    [friendly, { ...unit, relation: "enemy" }],
    "action",
  ),
};
