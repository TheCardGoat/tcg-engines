import type { CanonicalCardDefinition } from "../definition.ts";
import { target, spell } from "../behaviors-helpers.ts";

/** Defy */
export const card: CanonicalCardDefinition = {
  id: "ogn-045-298",
  printings: ["ogn-045-298"],
  behavior: spell(
    [{ type: "counter", to: target }],
    [{ kind: "spell", maxEnergy: 4, maxPower: 1 }],
    "reaction",
  ),
};
