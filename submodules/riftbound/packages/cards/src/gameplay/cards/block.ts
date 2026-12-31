import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, spell, keywords } from "../behaviors-helpers.ts";

/** Block */
export const card: CanonicalCardDefinition = {
  id: "ogn-057-298",
  printings: ["ogn-057-298"],
  behavior: {
    ...spell(
      [
        { type: "keyword", keyword: "shield", amount: 3, to: target },
        { type: "keyword", keyword: "tank", amount: 1, to: target },
      ],
      [unit],
      "action",
    ),
    keywords: { hidden: 1 },
  },
};
