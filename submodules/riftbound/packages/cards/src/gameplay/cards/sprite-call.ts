import type { CanonicalCardDefinition } from "../definition.ts";
import { spell, keywords } from "../behaviors-helpers.ts";

/** Sprite Call */
export const card: CanonicalCardDefinition = {
  id: "ogn-094-298",
  printings: ["ogn-094-298"],
  behavior: {
    ...spell(
      [{ type: "token", cardId: "ogn-274-298", amount: 1, location: "choose", ready: true }],
      [],
      "action",
    ),
    keywords: { hidden: 1 },
  },
};
