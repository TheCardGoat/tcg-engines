import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, target, trigger } from "../behaviors-helpers.ts";

/** Pit Rookie */
export const card: CanonicalCardDefinition = {
  id: "ogn-136-298",
  printings: ["ogn-136-298"],
  behavior: trigger("play", [{ type: "buff", to: target }], [{ ...friendly, other: true }]),
};
