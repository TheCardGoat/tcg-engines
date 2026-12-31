import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/give-and-take.generated.ts";
export const GiveAndTake = defineCard(acPrintedCard, {
  effects: [
    // A failed mandatory draw ends the match, so this continuation runs only
    // after both cards were drawn (104.3c).
    { type: "draw", controller: "friendly", amount: 2 },
    { type: "discard", controller: "friendly", amount: 2 },
    { type: "discard", controller: "opponent", amount: 1 },
    {
      type: "conditional",
      condition: { type: "discardedCountAtLeast", value: 1 },
      then: [{ type: "draw", controller: "opponent", amount: 1 }],
    },
  ],
});
