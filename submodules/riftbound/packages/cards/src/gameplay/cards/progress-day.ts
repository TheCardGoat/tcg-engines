import type { CanonicalCardDefinition } from "../definition.ts";
import { draw, spell } from "../behaviors-helpers.ts";

/** Progress Day */
export const card: CanonicalCardDefinition = {
  id: "ogn-114-298",
  printings: ["ogn-114-298"],
  behavior: spell([draw(4)]),
};
