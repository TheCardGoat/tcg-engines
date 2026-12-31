import type { CanonicalCardDefinition } from "../definition.ts";
import { trigger } from "../behaviors-helpers.ts";

/** Dr. Mundo, Expert */
export const card: CanonicalCardDefinition = {
  id: "ogn-109-298",
  printings: ["ogn-109-298"],
  behavior: {
    ...trigger("begin", [{ type: "recycle", from: "trash", amount: 3 }]),
    passive: "trashMight",
  },
};
