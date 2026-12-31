import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/fight-another-day.generated.ts";
export const FightAnotherDay = defineCard(acPrintedCard, {
  effects: [
    {
      type: "returnToHand",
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
