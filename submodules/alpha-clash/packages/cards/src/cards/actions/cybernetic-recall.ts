import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/cybernetic-recall.generated.ts";

export const CyberneticRecall = defineCard(acPrintedCard, {
  effects: [
    {
      type: "returnToHand",
      target: {
        type: "card",
        controller: "any",
        zones: ["clash"],
        cardTypes: ["clash"],
        costAtMost: 1,
      },
    },
  ],
});
