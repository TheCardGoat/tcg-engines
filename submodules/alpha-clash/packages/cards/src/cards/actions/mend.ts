import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/mend.generated.ts";
export const Mend = defineCard(acPrintedCard, {
  effects: [
    {
      type: "gainHealth",
      controller: "any",
      target: { type: "card", cardTypes: ["contender"], chosen: true },
      amount: 3,
    },
  ],
});
