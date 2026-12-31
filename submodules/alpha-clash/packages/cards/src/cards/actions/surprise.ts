import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/surprise.generated.ts";

export const Surprise = defineCard(acPrintedCard, {
  effects: [
    {
      type: "sendAfterClash",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        attacking: true,
        chosen: true,
      },
    },
  ],
});
