import type { CanonicalCardDefinition } from "../definition.ts";
import { battlefield, target, spell, keywords } from "../behaviors-helpers.ts";

/** Fight or Flight */
export const card: CanonicalCardDefinition = {
  id: "ogn-168-298",
  printings: ["ogn-168-298"],
  behavior: {
    ...spell([{ type: "moveToBase", to: target }], [battlefield], "action"),
    keywords: { hidden: 1 },
  },
};
