import type { CanonicalCardDefinition } from "../definition.ts";
import { keywords } from "../behaviors-helpers.ts";

/** Sett, Kingpin */
export const card: CanonicalCardDefinition = {
  id: "ogn-240-298",
  printings: ["ogn-240-298", "ogn-240a-298", "rad-183-167"],
  behavior: { effects: [], keywords: { tank: 1 }, passive: "buffedHereCountMight" },
};
