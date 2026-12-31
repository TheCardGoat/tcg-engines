import type { CanonicalCardDefinition } from "../definition.ts";
import { target, spell } from "../behaviors-helpers.ts";

/** Mystic Reversal */
export const card: CanonicalCardDefinition = {
  id: "ogn-080-298",
  printings: ["ogn-080-298"],
  behavior: spell(
    [{ type: "takeSpellControl", to: target, remakeChoices: true }],
    [{ kind: "spell" }],
    "reaction",
  ),
};
