import type { CanonicalCardDefinition } from "../definition.ts";
import { spell } from "../behaviors-helpers.ts";

/** Unyielding Spirit */
export const card: CanonicalCardDefinition = {
  id: "ogn-145-298",
  printings: ["ogn-145-298"],
  behavior: spell([{ type: "preventEffectDamage" }], [], "reaction"),
};
