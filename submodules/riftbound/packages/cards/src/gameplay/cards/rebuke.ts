import type { CanonicalCardDefinition } from "../definition.ts";
import { battlefield, target, spell } from "../behaviors-helpers.ts";

/** Rebuke */
export const card: CanonicalCardDefinition = {
  id: "ogn-172-298",
  printings: ["ogn-172-298"],
  behavior: spell([{ type: "return", to: target }], [battlefield], "action"),
};
