import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/infiltration.generated.ts";

export const Infiltration = defineCard(acPrintedCard, {
  effects: [
    {
      type: "sendToOblivion",
      target: {
        type: "card",
        zones: ["clash"],
        attacking: true,
        cardTypes: ["clash"],
        initialAttackAtMostFriendlyAccessories: true,
        chosen: true,
      },
    },
  ],
});
