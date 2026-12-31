import type { CanonicalCardDefinition } from "../definition.ts";
import { equipment } from "../spiritforged-helpers.ts";

/** B.F. Sword */
export const card: CanonicalCardDefinition = {
  id: "sfd-161-221",
  printings: ["sfd-161-221"],
  // Doran's Blade
  behavior: equipment("order"),
};
