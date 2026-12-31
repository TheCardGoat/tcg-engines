import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/better-luck-next-time.generated.ts";

export const BetterLuckNextTime = defineCard(acPrintedCard, {
  effects: [
    {
      type: "modifyStats",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        attacking: true,
        chosen: true,
      },
      attack: -3,
      defense: -3,
      duration: "endOfTurn",
    },
  ],
});
