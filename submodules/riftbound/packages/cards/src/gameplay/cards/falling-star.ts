import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, spell, damage } from "../behaviors-helpers.ts";

/** Falling Star */
export const card: CanonicalCardDefinition = {
  id: "ogn-029-298",
  printings: ["ogn-029-298"],
  behavior: spell(
    [
      { type: "damage", amount: 3, to: target },
      { type: "damage", amount: 3, to: { target: 1 } },
    ],
    [unit, unit],
  ),
};
