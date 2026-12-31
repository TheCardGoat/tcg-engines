import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, target, spell, keywords } from "../behaviors-helpers.ts";

/** Stand United */
export const card: CanonicalCardDefinition = {
  id: "ogn-053-298",
  printings: ["ogn-053-298"],
  behavior: {
    ...spell(
      [
        { type: "buff", to: target },
        { type: "buffBonus", amount: 1 },
      ],
      [friendly],
      "action",
    ),
    keywords: { hidden: 1 },
  },
};
