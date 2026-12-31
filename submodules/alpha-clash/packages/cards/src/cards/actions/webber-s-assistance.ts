import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/webber-s-assistance.generated.ts";

export const WebberSAssistance = defineCard(acPrintedCard, {
  effects: [
    {
      type: "returnToHand",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["accessory"],
        subtypes: ["weapon"],
        zones: ["oblivion"],
        chosen: true,
      },
    },
  ],
});
