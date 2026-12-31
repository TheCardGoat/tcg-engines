import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, trigger } from "../behaviors-helpers.ts";

/** Solari Shieldbearer */
export const card: CanonicalCardDefinition = {
  id: "ogn-051-298",
  printings: ["ogn-051-298"],
  behavior: trigger("play", [{ type: "stun", to: target }], [unit]),
};
