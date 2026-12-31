import type { CanonicalCardDefinition } from "../definition.ts";
import { damage } from "../behaviors-helpers.ts";

/** Sky Splitter */
export const card: CanonicalCardDefinition = {
  id: "ogn-014-298",
  printings: ["ogn-014-298"],
  behavior: { ...damage(5), discount: "highestMight" },
};
