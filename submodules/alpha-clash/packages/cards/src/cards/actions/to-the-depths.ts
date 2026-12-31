import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/to-the-depths.generated.ts";
export const ToTheDepths = defineCard(acPrintedCard, {
  effects: [
    {
      type: "sendToOblivion",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        chosen: true,
        defenseAtMost: 3,
      },
    },
  ],
});
