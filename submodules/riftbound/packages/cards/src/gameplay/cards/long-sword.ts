import type { CanonicalCardDefinition } from "../definition.ts";
import { equipment } from "../spiritforged-helpers.ts";

/** Long Sword */
export const card: CanonicalCardDefinition = {
  id: "sfd-022-221",
  printings: ["sfd-022-221"],
  // B.F. Sword
  behavior: equipment("fury", true),
};
