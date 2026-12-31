import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/incoming-support.generated.ts";

export const IncomingSupport = defineCard(acPrintedCard, {
  playCondition: {
    text: "You may only play this card if your Contender is black.",
    condition: {
      type: "cardCount",
      target: { type: "card", controller: "friendly", cardTypes: ["contender"], colors: ["black"] },
      comparison: { operator: "gte", value: 1 },
    },
  },
  effects: [
    {
      type: "modifyStats",
      target: { type: "contenderOrClash", controller: "friendly", chosen: true },
      attack: 2,
      defense: 2,
      duration: "endOfTurn",
    },
    {
      type: "optional",
      prompt: "Draw one card?",
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
});
