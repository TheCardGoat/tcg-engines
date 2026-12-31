import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/rebound.generated.ts";
export const Rebound = defineCard(acPrintedCard, {
  effects: [
    {
      type: "returnToHand",
      target: {
        type: "card",
        zones: ["clash"],
        cardTypes: ["clash"],
        status: "engaged",
        chosen: true,
      },
    },
  ],
});
