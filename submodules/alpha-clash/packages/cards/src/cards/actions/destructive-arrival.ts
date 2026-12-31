import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/destructive-arrival.generated.ts";

export const DestructiveArrival = defineCard(acPrintedCard, {
  effects: [
    {
      type: "sendToOblivion",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        attacking: true,
        chosen: true,
        attackAtMost: 2,
      },
    },
  ],
});
