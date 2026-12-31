import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/defiling-interference.generated.ts";

export const DefilingInterference = defineCard(acPrintedCard, {
  responseCondition: { type: "answeredPlayCardType", cardType: "clash", opponentOnly: true },
  effects: [
    {
      type: "onIncomingClashEnter",
      effects: [
        {
          type: "modifyStats",
          target: { type: "eventCard", zones: ["clash"] },
          attack: { type: "targetPrintedCost" },
          defense: 0,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
