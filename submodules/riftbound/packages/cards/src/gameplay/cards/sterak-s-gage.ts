import type { CanonicalCardDefinition } from "../definition.ts";
import { equipment } from "../spiritforged-helpers.ts";

/** Sterak's Gage */
export const card: CanonicalCardDefinition = {
  id: "sfd-056-221",
  printings: ["sfd-056-221"],
  // Long Sword
  behavior: equipment("calm", true),
};
