import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, trigger } from "../behaviors-helpers.ts";

/** Whiteflame Protector */
export const card: CanonicalCardDefinition = {
  id: "ogn-082-298",
  printings: ["ogn-082-298"],
  behavior: trigger("play", [{ type: "modify", amount: 8, to: target }], [unit]),
};
