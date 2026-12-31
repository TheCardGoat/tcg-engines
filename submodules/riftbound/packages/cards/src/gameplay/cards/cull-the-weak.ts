import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, spell, eachSacrifices } from "../behaviors-helpers.ts";

/** Cull the Weak */
export const card: CanonicalCardDefinition = {
  id: "ogn-209-298",
  printings: ["ogn-209-298"],
  behavior: spell(eachSacrifices("unit")),
};
