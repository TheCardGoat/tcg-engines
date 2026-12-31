import type { CanonicalCardDefinition } from "../definition.ts";
import { draw, spell, keywords } from "../behaviors-helpers.ts";

/** Consult the Past */
export const card: CanonicalCardDefinition = {
  id: "ogn-083-298",
  printings: ["ogn-083-298"],
  behavior: { ...spell([draw(2)], [], "reaction"), keywords: { hidden: 1 } },
};
