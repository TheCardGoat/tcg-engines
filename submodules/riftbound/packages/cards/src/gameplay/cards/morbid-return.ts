import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, target, spell } from "../behaviors-helpers.ts";

/** Morbid Return */
export const card: CanonicalCardDefinition = {
  id: "ogn-170-298",
  printings: ["ogn-170-298"],
  behavior: spell([{ type: "return", to: target }], [{ ...friendly, zone: "trash" }], "action"),
};
