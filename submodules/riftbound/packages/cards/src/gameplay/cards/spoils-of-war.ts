import type { CanonicalCardDefinition } from "../definition.ts";
import { draw, spell } from "../behaviors-helpers.ts";

/** Spoils of War */
export const card: CanonicalCardDefinition = {
  id: "ogn-144-298",
  printings: ["ogn-144-298"],
  behavior: { ...spell([draw(2)], [], "reaction"), discount: "enemyDied" },
};
