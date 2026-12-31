import type { CanonicalCardDefinition } from "../definition.ts";
import { spell } from "../behaviors-helpers.ts";

/** Time Warp */
export const card: CanonicalCardDefinition = {
  id: "ogn-122-298",
  printings: ["ogn-122-298"],
  behavior: spell([{ type: "additionalTurn" }, { type: "banish", to: "spell" }]),
};
