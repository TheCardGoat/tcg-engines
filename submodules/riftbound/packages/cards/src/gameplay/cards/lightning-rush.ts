import type { CanonicalCardDefinition } from "../definition.ts";
import { flow } from "../vendetta-helpers.ts";

/** Lightning Rush */
export const card: CanonicalCardDefinition = {
  id: "ven-156-166",
  printings: ["ven-156-166"],
  behavior: {
    ...flow({ energy: 2, power: 1, domains: [] }),
    effects: [
      {
        type: "inspectDeck",
        amount: 3,
        remainder: "rush-rest",
        select: { optional: true, destination: "draw" },
      },
      { type: "trashCards", to: { selected: "rush-rest" } },
    ],
  },
};
