import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, spell } from "../behaviors-helpers.ts";

/** Reinforce */
export const card: CanonicalCardDefinition = {
  id: "ogn-062-298",
  printings: ["ogn-062-298"],
  behavior: spell([
    {
      type: "inspectDeck",
      amount: 5,
      remainder: "rest",
      select: { key: "selected", kind: "unit", optional: true, destination: "banished" },
    },
    { type: "playCard", to: { selected: "selected" }, energyDiscount: 5 },
    { type: "recycleCards", to: { selected: "rest" } },
  ]),
};
