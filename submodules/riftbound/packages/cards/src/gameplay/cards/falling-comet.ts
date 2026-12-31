import type { CanonicalCardDefinition } from "../definition.ts";
import { damage } from "../behaviors-helpers.ts";

/** Falling Comet */
export const card: CanonicalCardDefinition = {
  id: "ogn-085-298",
  printings: ["ogn-085-298"],
  behavior: damage(6),
};
