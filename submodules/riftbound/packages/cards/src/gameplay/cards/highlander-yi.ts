import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, target, spell } from "../behaviors-helpers.ts";

/** Highlander, Yi */
export const card: CanonicalCardDefinition = {
  id: "ogs-020-024",
  printings: ["ogs-020-024"],
  behavior: spell([{ type: "recallOnDeath", to: target }], [friendly], "reaction"),
};
