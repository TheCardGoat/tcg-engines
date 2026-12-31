import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, trigger } from "../behaviors-helpers.ts";

/** Navori Fighting Pit */
export const card: CanonicalCardDefinition = {
  id: "ogn-283-298",
  printings: ["ogn-283-298"],
  behavior: trigger("hold", [{ type: "buff", to: target }], [{ ...unit, here: true }]),
};
