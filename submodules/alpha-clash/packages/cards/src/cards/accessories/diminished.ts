import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/diminished.generated.ts";

export const Diminished = defineCard(acPrintedCard, {
  responseCondition: { type: "answeredPlayCardType", cardType: "clash", opponentOnly: true },
  effects: [
    {
      type: "diminish",
      controller: "any",
      target: { type: "player", controller: "any", chosen: true },
      amount: { type: "answeredPlayInitialCost" },
    },
  ],
});
