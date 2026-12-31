import type { CanonicalCardDefinition } from "../definition.ts";

/** Void Rush */
export const card: CanonicalCardDefinition = {
  id: "sfd-188-221",
  printings: ["sfd-188-221"],
  // Errata: banish the selected card before its pending play; draw only the rest.
  behavior: {
    effects: [
      {
        type: "inspectDeck",
        amount: 2,
        reveal: true,
        remainder: "rest",
        select: { key: "selected", optional: true, destination: "banished" },
      },
      { type: "playCard", to: { selected: "selected" }, energyDiscount: 2 },
      { type: "drawCards", to: { selected: "rest" } },
    ],
  },
};
