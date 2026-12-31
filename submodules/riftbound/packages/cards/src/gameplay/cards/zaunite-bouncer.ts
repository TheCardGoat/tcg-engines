import type { CanonicalCardDefinition } from "../definition.ts";
import { battlefield, target, trigger } from "../behaviors-helpers.ts";

/** Zaunite Bouncer */
export const card: CanonicalCardDefinition = {
  id: "ogn-188-298",
  printings: ["ogn-188-298"],
  behavior: trigger("play", [{ type: "return", to: target }], [{ ...battlefield, other: true }]),
};
