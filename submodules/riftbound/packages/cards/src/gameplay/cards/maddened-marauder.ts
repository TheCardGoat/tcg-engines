import type { CanonicalCardDefinition } from "../definition.ts";
import { battlefield, target, trigger, keywords } from "../behaviors-helpers.ts";

/** Maddened Marauder */
export const card: CanonicalCardDefinition = {
  id: "ogn-191-298",
  printings: ["ogn-191-298"],
  behavior: {
    ...trigger("play", [{ type: "moveToBase", to: target }], [battlefield]),
    keywords: { tank: 1 },
  },
};
