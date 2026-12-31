import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/awestruck.generated.ts";
export const Awestruck = defineCard(acPrintedCard, {
  responseCondition: { type: "answeredPlayCardType", cardType: "clash", opponentOnly: true },
  effects: [
    {
      type: "conditional",
      condition: { type: "portal", open: true },
      then: [{ type: "engageIncomingClash" }],
      otherwise: [
        {
          type: "onIncomingClashEnter",
          effects: [
            {
              type: "preventAttacking",
              target: { type: "eventCard" },
              againstController: "friendly",
              duration: "endOfTurn",
            },
          ],
        },
      ],
    },
  ],
});
