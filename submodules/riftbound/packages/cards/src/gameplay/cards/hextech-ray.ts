import type { CanonicalCardDefinition } from "../definition.ts";
import { damage } from "../behaviors-helpers.ts";

/** Hextech Ray */
export const card: CanonicalCardDefinition = {
  id: "ogn-009-298",
  printings: ["ogn-009-298"],
  behavior: damage(3),
};
