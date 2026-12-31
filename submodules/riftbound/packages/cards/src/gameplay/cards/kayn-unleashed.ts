import type { CanonicalCardDefinition } from "../definition.ts";
import { keywords } from "../behaviors-helpers.ts";

/** Kayn, Unleashed */
export const card: CanonicalCardDefinition = {
  id: "ogn-189-298",
  printings: ["ogn-189-298", "rad-182-167"],
  behavior: { effects: [], keywords: { ganking: 1 }, passive: "movedTwiceImmune" },
};
