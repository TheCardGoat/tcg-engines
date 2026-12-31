import type { CanonicalCardDefinition } from "../definition.ts";
import { equipment } from "../spiritforged-helpers.ts";

/** Experimental Hexplate */
export const card: CanonicalCardDefinition = {
  id: "sfd-073-221",
  printings: ["sfd-073-221"],
  behavior: { ...equipment("mind"), attachment: { tags: ["Mech"] } },
};
