import type { CanonicalCardDefinition } from "../definition.ts";

/** Clairvoyance */
export const card: CanonicalCardDefinition = {
  id: "ven-056-166",
  printings: ["ven-056-166"],
  behavior: {
    timing: "reaction",
    effects: [
      {
        type: "inspectDeck",
        amount: 5,
        remainder: "prediction",
        orderRemainder: true,
        select: { optional: true, max: 5, destination: "recycle" },
      },
      { type: "draw", amount: 2 },
    ],
  },
};
