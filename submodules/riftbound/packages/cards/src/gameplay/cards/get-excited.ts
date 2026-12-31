import type { CanonicalCardDefinition } from "../definition.ts";
import { battlefield, target, spell, damage } from "../behaviors-helpers.ts";

/** Get Excited! */
export const card: CanonicalCardDefinition = {
  id: "ogn-008-298",
  printings: ["ogn-008-298"],
  behavior: spell(
    [
      { type: "discard", amount: 1, remember: "discarded" },
      { type: "damage", amount: { remembered: "discarded", stat: "energy" }, to: target },
    ],
    [battlefield],
    "action",
  ),
};
