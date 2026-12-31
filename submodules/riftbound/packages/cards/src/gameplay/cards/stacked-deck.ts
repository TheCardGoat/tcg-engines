import type { CanonicalCardDefinition } from "../definition.ts";
import { spell } from "../behaviors-helpers.ts";

/** Stacked Deck */
export const card: CanonicalCardDefinition = {
  id: "ogn-183-298",
  printings: ["ogn-183-298"],
  behavior: spell(
    [
      {
        type: "inspectDeck",
        amount: 3,
        remainder: "rest",
        select: { key: "selected", destination: "hand" },
      },
      { type: "recycleCards", to: { selected: "rest" } },
    ],
    [],
    "action",
  ),
};
