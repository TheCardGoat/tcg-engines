import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, spell, damage } from "../behaviors-helpers.ts";

/** Icathian Rain, Kai'Sa */
export const card: CanonicalCardDefinition = {
  id: "ogn-248-298",
  printings: ["ogn-248-298"],
  behavior: spell(
    Array.from({ length: 6 }, (_, target) => ({ type: "damage", amount: 2, to: { target } })),
    Array.from({ length: 6 }, () => unit),
  ),
};
