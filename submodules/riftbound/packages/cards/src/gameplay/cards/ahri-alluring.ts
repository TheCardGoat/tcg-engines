import type { CanonicalCardDefinition } from "../definition.ts";
import { trigger } from "../behaviors-helpers.ts";

/** Ahri, Alluring */
export const card: CanonicalCardDefinition = {
  id: "ogn-066-298",
  printings: ["ogn-066-298", "ogn-066a-298"],
  behavior: trigger("hold", [{ type: "points", amount: 1 }]),
};
