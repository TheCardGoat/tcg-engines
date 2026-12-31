import type { CanonicalCardDefinition } from "../definition.ts";
import { trigger } from "../behaviors-helpers.ts";

/** Raging Firebrand */
export const card: CanonicalCardDefinition = {
  id: "ogn-031-298",
  printings: ["ogn-031-298"],
  behavior: trigger("play", [{ type: "nextSpell", energyDiscount: 5 }]),
};
