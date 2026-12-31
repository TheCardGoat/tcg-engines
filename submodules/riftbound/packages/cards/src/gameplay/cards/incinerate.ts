import type { CanonicalCardDefinition } from "../definition.ts";
import { damage } from "../behaviors-helpers.ts";

/** Incinerate */
export const card: CanonicalCardDefinition = {
  id: "ogs-003-024",
  printings: ["ogs-003-024"],
  behavior: damage(2),
};
