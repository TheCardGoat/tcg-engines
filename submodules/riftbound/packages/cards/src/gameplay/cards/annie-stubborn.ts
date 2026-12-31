import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, target, spell, trigger } from "../behaviors-helpers.ts";

/** Annie, Stubborn */
export const card: CanonicalCardDefinition = {
  id: "ogs-010-024",
  printings: ["ogs-010-024"],
  behavior: trigger(
    "play",
    [{ type: "return", to: target }],
    [{ kind: "spell", relation: "friendly", zone: "trash" }],
  ),
};
