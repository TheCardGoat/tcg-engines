import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, spell, damage } from "../behaviors-helpers.ts";

/** Singularity */
export const card: CanonicalCardDefinition = {
  id: "ogn-105-298",
  printings: ["ogn-105-298"],
  behavior: spell([{ type: "damage", amount: 6, to: target }], [{ ...unit, min: 0, max: 2 }]),
};
