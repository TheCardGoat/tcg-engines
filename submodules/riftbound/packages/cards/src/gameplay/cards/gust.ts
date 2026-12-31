import type { CanonicalCardDefinition } from "../definition.ts";
import { battlefield, target, spell } from "../behaviors-helpers.ts";

/** Gust */
export const card: CanonicalCardDefinition = {
  id: "ogn-169-298",
  printings: ["ogn-169-298"],
  behavior: spell([{ type: "return", to: target }], [{ ...battlefield, maxMight: 3 }], "reaction"),
};
