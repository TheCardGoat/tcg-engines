import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, target, trigger } from "../behaviors-helpers.ts";

/** Cemetery Attendant */
export const card: CanonicalCardDefinition = {
  id: "ogn-165-298",
  printings: ["ogn-165-298"],
  behavior: trigger("play", [{ type: "return", to: target }], [{ ...friendly, zone: "trash" }]),
};
