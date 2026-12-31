import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/is-this-who-you-are.generated.ts";

export const IsThisWhoYouAre = defineCard(acPrintedCard, {
  effects: [
    {
      type: "modifyStats",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        attacking: true,
        chosen: true,
        costAtLeast: 3,
      },
      attack: -4,
      defense: 0,
      duration: "endOfTurn",
    },
    {
      type: "optional",
      prompt: "Draw one card?",
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
});
