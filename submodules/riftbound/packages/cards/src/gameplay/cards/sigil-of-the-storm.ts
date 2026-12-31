import type { CanonicalCardDefinition } from "../definition.ts";
import { trigger } from "../behaviors-helpers.ts";

/** Sigil of the Storm */
export const card: CanonicalCardDefinition = {
  id: "ogn-287-298",
  printings: ["ogn-287-298"],
  behavior: trigger("conquer", [{ type: "recycle", from: "runes", amount: 1 }]),
};
