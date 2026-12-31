import type { CanonicalCardDefinition } from "../definition.ts";

/** Wild Claw */
export const card: CanonicalCardDefinition = {
  id: "ven-089-166",
  printings: ["ven-089-166"],
  behavior: {
    effects: [
      {
        type: "inspectDeck",
        amount: 5,
        remainder: "wild-rest",
        select: {
          key: "wild-card",
          kinds: ["unit", "gear"],
          optional: true,
          destination: "banished",
        },
      },
      {
        type: "playCard",
        to: { selected: "wild-card" },
        energyDiscount: 5,
        afterPlay: { optional: true, effects: [{ type: "empower", to: "subject" }] },
      },
      { type: "recycleCards", to: { selected: "wild-rest" } },
    ],
  },
};
