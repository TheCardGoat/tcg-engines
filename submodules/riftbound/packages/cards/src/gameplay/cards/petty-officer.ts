import type { CanonicalCardDefinition } from "../definition.ts";
import { keywords } from "../behaviors-helpers.ts";

/** Petty Officer */
export const card: CanonicalCardDefinition = {
  id: "ogn-215-298",
  printings: ["ogn-215-298"],
  behavior: keywords({ assault: 1 }),
};
