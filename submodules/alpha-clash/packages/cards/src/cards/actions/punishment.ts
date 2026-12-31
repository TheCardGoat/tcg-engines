import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/punishment.generated.ts";
export const Punishment = defineCard(acPrintedCard, {
  responseCondition: {
    type: "answeredPlayCardType",
    cardType: "action",
    subtypes: ["clash-buff"],
    opponentOnly: true,
    onControllersTurn: true,
  },
  effects: [
    {
      type: "modifyStats",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        attacking: false,
        chosen: true,
      },
      attack: -3,
      defense: -3,
      duration: "endOfTurn",
    },
  ],
});
