import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/plaguebearer-s-embrace.generated.ts";

export const PlaguebearerSEmbrace = defineCard(acPrintedCard, {
  responseCondition: { type: "answeredPlayCardType", cardType: "clash" },
  effects: [
    {
      type: "sendIncomingInsteadOfEntering",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["standby"],
        controller: "any",
        chosen: true,
      },
      unlessDiscard: 2,
    },
  ],
});
