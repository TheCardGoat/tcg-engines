import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/i-prefer-the-old-ways.generated.ts";

export const IPreferTheOldWays = defineCard(acPrintedCard, {
  effects: [
    {
      type: "sendToOblivion",
      target: {
        type: "card",
        cardTypes: ["accessory"],
        subtypes: ["weapon"],
        zones: ["accessory", "clash"],
        attached: true,
        chosen: true,
      },
    },
  ],
});
