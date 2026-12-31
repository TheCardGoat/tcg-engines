import type { CanonicalCardDefinition } from "../definition.ts";
import { keywords } from "../behaviors-helpers.ts";

/** Sunlit Guardian */
export const card: CanonicalCardDefinition = {
  id: "ogn-054-298",
  printings: ["ogn-054-298"],
  behavior: keywords({ shield: 1, tank: 1 }),
};
