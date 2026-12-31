import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/replicate.generated.ts";

export const Replicate = defineCard(acPrintedCard, {
  responseCondition: { type: "answeredPlayCardType", cardType: "action", opponentOnly: true },
  effects: [
    {
      type: "conditional",
      condition: { type: "portal", open: true },
      then: [
        {
          type: "copyAction",
          target: { type: "card", cardTypes: ["action"], zones: ["standby"], chosen: true },
          chooseNewTargets: true,
        },
      ],
    },
  ],
});
