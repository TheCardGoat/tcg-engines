import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, target, trigger } from "../behaviors-helpers.ts";

/** Spirit's Refuge */
export const card: CanonicalCardDefinition = {
  id: "ogn-063-298",
  printings: ["ogn-063-298"],
  behavior: {
    ...trigger("play", [{ type: "buff", to: target }], [friendly]),
    passive: "buffDeflect",
  },
};
