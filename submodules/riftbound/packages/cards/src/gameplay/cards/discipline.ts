import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, draw, spell } from "../behaviors-helpers.ts";

/** Discipline */
export const card: CanonicalCardDefinition = {
  id: "ogn-058-298",
  printings: ["ogn-058-298"],
  behavior: spell([{ type: "modify", amount: 2, to: target }, draw()], [unit], "reaction"),
};
