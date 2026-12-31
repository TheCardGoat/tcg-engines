import type { CanonicalCardDefinition } from "../definition.ts";
import { keywords } from "../behaviors-helpers.ts";

/** Garen, Rugged */
export const card: CanonicalCardDefinition = {
  id: "ogs-007-024",
  printings: ["ogs-007-024"],
  behavior: keywords({ assault: 2, shield: 2 }),
};
