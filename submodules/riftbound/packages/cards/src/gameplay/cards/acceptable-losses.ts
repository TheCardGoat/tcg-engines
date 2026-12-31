import type { CanonicalCardDefinition } from "../definition.ts";
import { spell, eachSacrifices } from "../behaviors-helpers.ts";

/** Acceptable Losses */
export const card: CanonicalCardDefinition = {
  id: "ogn-179-298",
  printings: ["ogn-179-298"],
  behavior: spell(eachSacrifices("gear"), [], "action"),
};
