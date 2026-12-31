import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, target, spell } from "../behaviors-helpers.ts";

/** The Harrowing */
export const card: CanonicalCardDefinition = {
  id: "ogn-198-298",
  printings: ["ogn-198-298"],
  behavior: spell(
    [{ type: "playCard", to: target, ignoreCost: "energy" }],
    [{ ...friendly, zone: "trash" }],
  ),
};
