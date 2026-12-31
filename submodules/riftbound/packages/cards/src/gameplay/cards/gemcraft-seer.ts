import type { CanonicalCardDefinition } from "../definition.ts";
import { keywords } from "../behaviors-helpers.ts";

/** Gemcraft Seer */
export const card: CanonicalCardDefinition = {
  id: "ogn-100-298",
  printings: ["ogn-100-298"],
  behavior: { effects: [], keywords: { vision: 1 }, passive: "friendlyVision" },
};
