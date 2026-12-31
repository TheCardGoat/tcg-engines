import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/abysmal-doom.generated.ts";

export const AbysmalDoom = defineCard(acPrintedCard, {
  responseCondition: { type: "answeredPlayCardType", cardType: "clash", opponentOnly: true },
  effects: [
    {
      type: "onIncomingClashEnter",
      effects: [
        {
          type: "modifyStats",
          target: { type: "eventCard", zones: ["clash"] },
          attack: { type: "declaredX", times: -1 },
          defense: { type: "declaredX", times: -1 },
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
