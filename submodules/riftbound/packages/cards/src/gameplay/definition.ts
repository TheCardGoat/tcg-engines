import type { CardBehavior } from "@tcg/riftbound-types";

/** One executable definition and the official printing IDs that use it. */
export interface CanonicalCardDefinition {
  id: string;
  printings: readonly string[];
  behavior?: CardBehavior;
}
