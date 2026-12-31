import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, draw, trigger } from "../behaviors-helpers.ts";

/** Kadregrin the Infernal */
export const card: CanonicalCardDefinition = {
  id: "ogn-038-298",
  printings: ["ogn-038-298"],
  behavior: trigger("play", [{ type: "draw", amount: { count: { ...friendly, minMight: 5 } } }]),
};
